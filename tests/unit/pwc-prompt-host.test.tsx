import assert from 'assert';
import React from 'react';
import { Modal } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as bitcoin from 'bitcoinjs-lib';

import { isPwcAvailable, startPwc } from '../../blue_modules/pwc-provider';
import PwcPromptHost from '../../components/PwcPromptHost';
import { confirmLegacyReplayRisk } from '../../screen/send/confirmLegacyReplayRisk';

const ADDRESS = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const WALLETS = [
  { walletId: 'w1', displayName: 'Savings', network: 'mainnet', kind: 'software', state: 'ready', accountIds: ['w1:0'] },
  { walletId: 'w2', displayName: 'Legacy', network: 'mainnet', kind: 'software', state: 'ready', accountIds: ['w2:0'] },
];
const mockStorage = { wallets: [], walletsInitialized: true };

jest.mock('../../blue_modules/pwc-provider', () => ({
  isPwcAvailable: jest.fn(() => true),
  startPwc: jest.fn(async () => {}),
  pwcWallets: jest.fn(async () => WALLETS),
}));
jest.mock('../../hooks/context/useStorage', () => ({ useStorage: () => mockStorage }));
jest.mock('../../screen/send/confirmLegacyReplayRisk', () => ({ confirmLegacyReplayRisk: jest.fn() }));
jest.mock('@react-navigation/native', () => ({ useLocale: () => ({ direction: 'ltr' }) }));
jest.mock('../../components/themes', () => {
  const colors = {};
  return { useTheme: () => ({ colors }) };
});
jest.mock('../../components/Icon', () => () => null);

const DELEGATOR_WARNING =
  'This application acts on behalf of websites. The wallet trusts the website identities it reports. Each website still needs its own permission.';
const requester = { clientId: 'c1', claimedName: 'Shop' };
const answers = () => ({ approve: jest.fn(), reject: jest.fn(), grant: jest.fn(), isWithdrawn: jest.fn(() => false) });

async function show(prompt: object) {
  const screen = render(<PwcPromptHost />);
  const handler = jest.mocked(startPwc).mock.calls[0][1];
  let answered = false;
  await act(async () => {
    handler(prompt as never).then(() => {
      answered = true;
    });
  });
  return { ...screen, answered: () => answered };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockStorage.walletsInitialized = true;
});

it('starts PWC once the wallets are loaded, where it is available', () => {
  mockStorage.walletsInitialized = false;
  const { rerender } = render(<PwcPromptHost />);
  expect(startPwc).not.toHaveBeenCalled();
  mockStorage.walletsInitialized = true;
  rerender(<PwcPromptHost />);
  expect(startPwc).toHaveBeenCalledTimes(1);

  jest.clearAllMocks();
  jest.mocked(isPwcAvailable).mockReturnValueOnce(false);
  render(<PwcPromptHost />);
  expect(startPwc).not.toHaveBeenCalled();
});

it('shows the pairing code and approves the pairing', async () => {
  const prompt = {
    kind: 'remotePairing',
    claimedName: 'Shop',
    relays: ['wss://relay.example'],
    sas: '123456',
    isDelegator: false,
    ...answers(),
  };
  const { getByText, getByTestId, queryByTestId, queryByText, answered } = await show(prompt);
  getByText('123456');
  getByText('Pair with Shop?');
  assert.strictEqual(queryByText(DELEGATOR_WARNING), null);
  fireEvent.press(getByTestId('PwcApprove'));
  expect(prompt.approve).toHaveBeenCalled();
  await waitFor(() => assert.ok(answered()));
  assert.strictEqual(queryByTestId('PwcApprove'), null);
});

it('states what a delegator pairing allows', async () => {
  const prompt = { kind: 'remotePairing', claimedName: 'Bridge', relays: [], sas: '123456', isDelegator: true, ...answers() };
  const { getByText } = await show(prompt);
  getByText(DELEGATOR_WARNING);
  getByText('123456');
});

it('shows the website as the requester and the delegator as the path', async () => {
  const delegated = (isPrivate: boolean) => ({
    clientId: 'd1',
    claimedName: 'https://app.example',
    delegation: { origin: 'https://app.example', isPrivate, viaClientId: 'c1', viaName: 'Bridge' },
  });
  const message = {
    kind: 'messageSign',
    accountId: 'w1:0',
    network: 'mainnet',
    address: ADDRESS,
    message: 'Sign in',
    format: 'bip322-simple',
  };
  const VIA = 'The website is reported by Bridge. That name is not verified, and the wallet cannot check the website.';

  const shown = await show({ ...message, requester: delegated(false), ...answers() });
  shown.getByText('https://app.example asks to sign a message');
  shown.getByText(VIA);
  assert.strictEqual(shown.queryByText('Private browsing'), null);
  assert.strictEqual(shown.queryByText('The name is given by the application and is not verified.'), null);
  shown.unmount();

  jest.clearAllMocks();
  const { getByText } = await show({ ...message, requester: delegated(true), ...answers() });
  getByText(VIA);
  getByText('Private browsing');
});

it('grants the requested scopes on the accounts the User chooses among those requested', async () => {
  const prompt = {
    kind: 'permission',
    requester,
    scopes: ['balances:read', 'psbt:create'],
    network: 'mainnet',
    walletIds: [],
    accountIds: ['w1:0'],
    ...answers(),
  };
  const { getByText, getByTestId, queryByTestId } = await show(prompt);
  getByText('Transactions it creates disclose the coins they spend and their key-origin data.');
  getByText('balances:read');
  await waitFor(() => getByTestId('PwcAccount-w1'));
  assert.strictEqual(queryByTestId('PwcAccount-w2'), null);

  expect(getByTestId('PwcApprove')).toBeDisabled();
  fireEvent.press(getByTestId('PwcApprove'));
  expect(prompt.grant).not.toHaveBeenCalled();
  fireEvent.press(getByTestId('PwcAccount-w1'));
  expect(getByTestId('PwcApprove')).toBeEnabled();
  fireEvent.press(getByTestId('PwcApprove'));
  expect(prompt.grant).toHaveBeenCalledWith({
    network: 'mainnet',
    scopes: ['balances:read', 'psbt:create'],
    walletIds: ['w1'],
    accountIds: ['w1:0'],
    expiresAt: undefined,
    constraints: undefined,
  });
});

describe('PSBT signing', () => {
  const psbt = new bitcoin.Psbt();
  psbt.addInput({ hash: 'aa'.repeat(32), index: 1, witnessUtxo: { script: bitcoin.address.toOutputScript(ADDRESS), value: 50000n } });
  psbt.addOutput({ address: ADDRESS, value: 40000n });
  const prompt = () => ({
    kind: 'psbtSign',
    requester,
    accountId: 'w1:0',
    network: 'mainnet',
    inputsToSign: [0],
    inputCount: 1,
    outputs: [{ address: ADDRESS, scriptPubKey: '', amountSats: 40000, toThisAccount: false }],
    feeSats: 10000,
    feeRateSatPerKvb: 90000,
    psbt: psbt.toBuffer(),
    ...answers(),
  });

  it('shows the transaction and approves it after the replay check', async () => {
    jest.mocked(confirmLegacyReplayRisk).mockResolvedValue(true);
    const p = prompt();
    const { getByText, getByTestId } = await show(p);
    await waitFor(() => getByText('Savings'));
    getByText(ADDRESS);
    getByText('0.0004 BTC');
    getByText('90 sat/vB');
    getByText('Signs 1 of 1 inputs');
    await act(async () => fireEvent.press(getByTestId('PwcApprove')));
    expect(confirmLegacyReplayRisk).toHaveBeenCalledWith(
      [{ txid: 'aa'.repeat(32), vout: 1, value: 50000, address: ADDRESS }],
      expect.any(Function),
    );
    expect(p.approve).toHaveBeenCalled();
  });

  it('does not approve when the User declines the replay warning', async () => {
    jest.mocked(confirmLegacyReplayRisk).mockResolvedValue(false);
    const p = prompt();
    const { getByTestId } = await show(p);
    await act(async () => fireEvent.press(getByTestId('PwcApprove')));
    expect(p.approve).not.toHaveBeenCalled();
    getByTestId('PwcApprove');
  });
});

it('shows the exact message and refuses it', async () => {
  const prompt = {
    kind: 'messageSign',
    requester,
    accountId: 'w1:0',
    network: 'mainnet',
    address: ADDRESS,
    message: 'Sign in',
    format: 'bip322-simple',
    ...answers(),
  };
  const { getByText, getByTestId, answered } = await show(prompt);
  getByText('Sign in');
  getByText(ADDRESS);
  fireEvent.press(getByTestId('PwcReject'));
  expect(prompt.reject).toHaveBeenCalled();
  await waitFor(() => assert.ok(answered()));
});

it('refuses a dismissed prompt', async () => {
  const prompt = { kind: 'remotePairing', claimedName: 'Shop', relays: [], sas: '123456', isDelegator: false, ...answers() };
  const { UNSAFE_getByType } = await show(prompt);
  act(() => UNSAFE_getByType(Modal).props.onRequestClose());
  expect(prompt.reject).toHaveBeenCalled();
});

it('closes a prompt the Provider withdrew', async () => {
  jest.useFakeTimers();
  try {
    const prompt = { kind: 'remotePairing', claimedName: 'Shop', relays: [], sas: '123456', isDelegator: false, ...answers() };
    const { queryByTestId, answered } = await show(prompt);
    prompt.isWithdrawn.mockReturnValue(true);
    await act(async () => jest.advanceTimersByTime(1000));
    assert.ok(answered());
    assert.strictEqual(queryByTestId('PwcApprove'), null);
    expect(prompt.reject).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});
