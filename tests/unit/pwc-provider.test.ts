import assert from 'assert';

type Pwc = typeof import('../../blue_modules/pwc-provider');

const CLIENT = { clientId: 'c1', claimedName: 'Shop', pairedAt: new Date(0), lastConnectedAt: new Date(0), isDelegator: false };
const WEBSITE = { clientId: 'd1', origin: 'https://app.example', isPrivate: false };

function fakeProvider(clients: (typeof CLIENT)[]) {
  return {
    saveState: jest.fn(() => 'STATE'),
    pairedClients: jest.fn(() => clients),
    grants: jest.fn(() => [{ grantId: 'g1' }]),
    revokeGrant: jest.fn(() => true),
    unpairClient: jest.fn(() => {
      clients.length = 0;
    }),
    delegatedPrincipals: jest.fn(() => [WEBSITE]),
    revokeDelegated: jest.fn(() => true),
  };
}

function load({ os = 'ios', catalyst = false, abi = 'arm64-v8a' } = {}) {
  jest.resetModules();
  const RN = require('react-native');
  jest.replaceProperty(RN.Platform, 'OS', os);
  jest.spyOn(RN.Platform, 'isMacCatalyst', 'get').mockReturnValue(catalyst);
  RN.AppState.currentState = 'active';
  require('react-native-device-info').supportedAbisSync.mockReturnValue([abi]);
  return {
    pwc: require('../../blue_modules/pwc-provider') as Pwc,
    sdk: require('@bitcoinpurity/pwc-provider-rn'),
    Keychain: require('react-native-keychain'),
    AppState: RN.AppState,
  };
}

afterEach(() => jest.restoreAllMocks());

describe('isPwcAvailable', () => {
  it('is available on iOS but not on Mac Catalyst', () => {
    assert.strictEqual(load().pwc.isPwcAvailable(), true);
    assert.strictEqual(load({ catalyst: true }).pwc.isPwcAvailable(), false);
  });

  it('is available on Android only for the ABIs of the native player', () => {
    for (const [abi, available] of [
      ['arm64-v8a', true],
      ['x86_64', true],
      ['armeabi-v7a', false],
      ['x86', false],
    ] as const) {
      assert.strictEqual(load({ os: 'android', abi }).pwc.isPwcAvailable(), available, abi);
    }
  });
});

describe('PWC Provider service', () => {
  it('creates one Provider with the wallet backend and the saved state, and serves its pairings', async () => {
    const { pwc, sdk, Keychain } = load();
    const { PwcWalletBackend } = require('../../class/pwc-backend');
    await Keychain.setGenericPassword('pwc_provider_state', 'SAVED', { service: 'pwc_provider_state' });
    const provider = fakeProvider([CLIENT]);
    sdk.Provider.create.mockReturnValue(provider);
    sdk.RemoteServer.start.mockReturnValue({ pair: jest.fn(), close: jest.fn() });

    await Promise.all([pwc.startPwc(() => [], jest.fn()), pwc.startPwc(() => [], jest.fn())]);

    expect(sdk.Provider.create).toHaveBeenCalledTimes(1);
    const options = sdk.Provider.create.mock.calls[0][0];
    assert.ok(options.backend instanceof PwcWalletBackend);
    assert.deepStrictEqual(options.config, { providerName: 'PurityWallet', delegation: true });
    assert.strictEqual(options.state, 'SAVED');
    expect(sdk.RemoteServer.start).toHaveBeenCalledWith(provider, {
      relays: ['wss://relay.bitcoinpurity.org'],
      providerId: 'puritywallet',
    });
    assert.deepStrictEqual(pwc.pwcClients(), [CLIENT]);
    assert.deepStrictEqual(pwc.pwcGrants(), [{ grantId: 'g1' }]);
    assert.deepStrictEqual(await pwc.pwcWallets(), await options.backend.wallets());
  });

  it('has no Clients, grants or wallets before it starts', async () => {
    const { pwc } = load();
    assert.deepStrictEqual([pwc.pwcClients(), pwc.pwcGrants(), await pwc.pwcWallets()], [[], [], []]);
  });

  it('does not serve without paired Clients', async () => {
    const { pwc, sdk } = load();
    sdk.Provider.create.mockReturnValue(fakeProvider([]));
    await pwc.startPwc(() => [], jest.fn());
    expect(sdk.RemoteServer.start).not.toHaveBeenCalled();
  });

  it('starts afresh when the saved state cannot be restored', async () => {
    const { pwc, sdk, Keychain } = load();
    await Keychain.setGenericPassword('pwc_provider_state', 'BROKEN', { service: 'pwc_provider_state' });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    sdk.Provider.create
      .mockImplementationOnce(() => {
        throw new sdk.StateError('CORRUPT', 'bad');
      })
      .mockReturnValue(fakeProvider([]));
    await pwc.startPwc(() => [], jest.fn());
    assert.strictEqual(sdk.Provider.create.mock.calls.length, 2);
    assert.strictEqual(sdk.Provider.create.mock.calls[1][0].state, undefined);
  });

  it('serves while pairing and saves the state after a pairing', async () => {
    const { pwc, sdk, Keychain } = load();
    const clients: (typeof CLIENT)[] = [];
    sdk.Provider.create.mockReturnValue(fakeProvider(clients));
    const server = {
      pair: jest.fn(async () => {
        clients.push(CLIENT);
        return CLIENT;
      }),
      close: jest.fn(),
    };
    sdk.RemoteServer.start.mockReturnValue(server);
    await pwc.startPwc(() => [], jest.fn());
    const listener = jest.fn();
    pwc.onPwcChange(listener);

    assert.deepStrictEqual(await pwc.pairPwc('pwc-remote://pair'), CLIENT);
    expect(server.pair).toHaveBeenCalledWith('pwc-remote://pair');
    expect(server.close).not.toHaveBeenCalled();
    assert.strictEqual((await Keychain.getGenericPassword({ service: 'pwc_provider_state' })).password, 'STATE');
    expect(listener).toHaveBeenCalled();
  });

  it('stops serving after a failed pairing when no Client is paired', async () => {
    const { pwc, sdk } = load();
    sdk.Provider.create.mockReturnValue(fakeProvider([]));
    const server = { pair: jest.fn().mockRejectedValue(new sdk.RemoteError('REFUSED', 'refused')), close: jest.fn() };
    sdk.RemoteServer.start.mockReturnValue(server);
    await pwc.startPwc(() => [], jest.fn());
    await assert.rejects(pwc.pairPwc('pwc-remote://pair'), { name: 'RemoteError', kind: 'REFUSED' });
    expect(server.close).toHaveBeenCalled();
  });

  it('serves only in the foreground and saves the state when leaving it', async () => {
    const { pwc, sdk, Keychain, AppState } = load();
    sdk.Provider.create.mockReturnValue(fakeProvider([CLIENT]));
    const server = { pair: jest.fn(), close: jest.fn() };
    sdk.RemoteServer.start.mockReturnValue(server);
    await pwc.startPwc(() => [], jest.fn());
    const onChange = AppState.addEventListener.mock.calls.find(([type]: [string]) => type === 'change')[1];

    await onChange('inactive');
    expect(server.close).not.toHaveBeenCalled();
    await onChange('background');
    expect(server.close).toHaveBeenCalled();
    assert.strictEqual((await Keychain.getGenericPassword({ service: 'pwc_provider_state' })).password, 'STATE');
    await onChange('active');
    expect(sdk.RemoteServer.start).toHaveBeenCalledTimes(2);
  });

  it('hands each prompt to the host and saves the state once it is answered', async () => {
    const { pwc, sdk, Keychain } = load();
    sdk.Provider.create.mockReturnValue(fakeProvider([]));
    const host = jest.fn().mockResolvedValue(undefined);
    await pwc.startPwc(() => [], host);
    const listener = jest.fn();
    pwc.onPwcChange(listener);
    const prompt = { kind: 'permission' };

    await sdk.Provider.create.mock.calls[0][0].onPrompt(prompt);
    expect(host).toHaveBeenCalledWith(prompt);
    assert.strictEqual((await Keychain.getGenericPassword({ service: 'pwc_provider_state' })).password, 'STATE');
    expect(listener).toHaveBeenCalled();
  });

  it('revokes grants and unpairs Clients from the wallet', async () => {
    const { pwc, sdk } = load();
    const provider = fakeProvider([CLIENT]);
    sdk.Provider.create.mockReturnValue(provider);
    const server = { pair: jest.fn(), close: jest.fn() };
    sdk.RemoteServer.start.mockReturnValue(server);
    await pwc.startPwc(() => [], jest.fn());

    await pwc.revokePwcGrant('g1');
    expect(provider.revokeGrant).toHaveBeenCalledWith('g1');
    expect(server.close).not.toHaveBeenCalled();
    await pwc.unpairPwcClient('c1');
    expect(provider.unpairClient).toHaveBeenCalledWith('c1');
    expect(server.close).toHaveBeenCalled();
  });

  it('lists the websites of a delegator and revokes one from the wallet', async () => {
    const { pwc, sdk, Keychain } = load();
    assert.deepStrictEqual(pwc.pwcWebsites('c1'), []);
    const provider = fakeProvider([{ ...CLIENT, isDelegator: true }]);
    sdk.Provider.create.mockReturnValue(provider);
    sdk.RemoteServer.start.mockReturnValue({ pair: jest.fn(), close: jest.fn() });
    await pwc.startPwc(() => [], jest.fn());
    const listener = jest.fn();
    pwc.onPwcChange(listener);

    assert.deepStrictEqual(pwc.pwcWebsites('c1'), [WEBSITE]);
    expect(provider.delegatedPrincipals).toHaveBeenCalledWith('c1');
    await pwc.revokePwcWebsite('d1');
    expect(provider.revokeDelegated).toHaveBeenCalledWith('d1');
    assert.strictEqual((await Keychain.getGenericPassword({ service: 'pwc_provider_state' })).password, 'STATE');
    expect(listener).toHaveBeenCalled();
  });
});
