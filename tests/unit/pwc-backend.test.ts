import assert from 'assert';
import * as bitcoin from 'bitcoinjs-lib';
import bitcoinMessage from 'bitcoinjs-message';
import { ECPairFactory } from 'ecpair';

import * as BlueElectrum from '../../blue_modules/BlueElectrum';
import ecc from '../../blue_modules/noble_ecc';
import { signBip322Simple } from '../../class/bip322';
import { PwcWalletBackend } from '../../class/pwc-backend';
import { HDLegacyBreadwalletWallet } from '../../class/wallets/hd-legacy-breadwallet-wallet';
import { HDLegacyP2PKHWallet } from '../../class/wallets/hd-legacy-p2pkh-wallet';
import { HDSegwitBech32Wallet } from '../../class/wallets/hd-segwit-bech32-wallet';
import { HDSegwitP2SHWallet } from '../../class/wallets/hd-segwit-p2sh-wallet';
import { HDTaprootWallet } from '../../class/wallets/hd-taproot-wallet';
import { MultisigHDWallet } from '../../class/wallets/multisig-hd-wallet';
import { TWallet, Transaction } from '../../class/wallets/types';
import { WatchOnlyWallet } from '../../class/wallets/watch-only-wallet';

const ECPair = ECPairFactory(ecc);
const MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const FOREIGN = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const METHODS = [
  'account.getBalance',
  'address.getReceiveAddress',
  'address.list',
  'utxo.list',
  'transaction.list',
  'transaction.get',
  'psbt.create',
  'psbt.sign',
  'message.sign',
  'transaction.broadcast',
];

const script = (address: string) => bitcoin.address.toOutputScript(address);

function tx(txid: string, inputs: { address: string; value?: number }[], outputs: { address: string; value: number }[], confirmations = 0) {
  return {
    txid,
    inputs: inputs.map((input, n) => ({ txid: 'ab'.repeat(32), vout: n, address: input.address, value: input.value })),
    outputs: outputs.map((output, n) => ({ n, value: output.value, scriptPubKey: { addresses: [output.address] } })),
    confirmations,
    blocktime: confirmations ? 1699000000 : undefined,
  } as unknown as Transaction;
}

function makeSegwit() {
  const hd = new HDSegwitBech32Wallet();
  hd.setSecret(MNEMONIC);
  hd.setLabel('Savings');
  hd.next_free_address_index = 2;
  hd.next_free_change_address_index = 1;
  hd._lastTxFetch = 1700000000000;
  const ext0 = hd._getExternalAddressByIndex(0);
  const ext1 = hd._getExternalAddressByIndex(1);
  const int0 = hd._getInternalAddressByIndex(0);
  hd._utxo = [
    { txid: 'aa'.repeat(32), vout: 0, value: 100000, height: 900, confirmations: 101, address: ext0, isCoinbase: false },
    { txid: 'cc'.repeat(32), vout: 0, value: 5000000, height: 950, confirmations: 51, address: ext1, isCoinbase: true },
    { txid: 'ff'.repeat(32), vout: 1, value: 20000, height: 990, confirmations: 11, address: ext0, isCoinbase: false },
    { txid: '11'.repeat(32), vout: 1, value: 99000, height: 0, confirmations: 0, address: int0, isCoinbase: false },
    { txid: '22'.repeat(32), vout: 0, value: 50000, height: 0, confirmations: 0, address: ext0, isCoinbase: false },
  ];
  hd.setUTXOMetadata('ff'.repeat(32), 1, { frozen: true });
  hd._txs_by_external_index = {
    0: [
      // A pending payment of 300000 from a confirmed 400000 output, with 99000 change.
      tx(
        '11'.repeat(32),
        [{ address: ext1, value: 0.004 }],
        [
          { address: FOREIGN, value: 0.003 },
          { address: int0, value: 0.00099 },
        ],
      ),
      // A pending payment of 50000 from someone else; its input value is unknown.
      tx(
        '22'.repeat(32),
        [{ address: FOREIGN }],
        [
          { address: ext0, value: 0.0005 },
          { address: FOREIGN, value: 0.00049 },
        ],
      ),
      tx('aa'.repeat(32), [{ address: FOREIGN, value: 0.00101 }], [{ address: ext0, value: 0.001 }], 101),
      tx('bb'.repeat(32), [{ address: FOREIGN, value: 0.00401 }], [{ address: ext1, value: 0.004 }], 120),
    ],
  };
  return { hd, ext0, ext1, int0 };
}

function makeLegacy() {
  const legacy = new HDLegacyP2PKHWallet();
  legacy.setSecret(MNEMONIC);
  legacy.setLabel('Legacy');
  return legacy;
}

describe('PwcWalletBackend', () => {
  let hd: HDSegwitBech32Wallet;
  let ext0: string;
  let ext1: string;
  let int0: string;
  let legacy: HDLegacyP2PKHWallet;
  let wallets: TWallet[];
  let backend: PwcWalletBackend;
  let accountId: string;

  beforeEach(async () => {
    ({ hd, ext0, ext1, int0 } = makeSegwit());
    legacy = makeLegacy();
    const taproot = new HDTaprootWallet();
    taproot.setSecret(MNEMONIC);
    const nested = new HDSegwitP2SHWallet();
    nested.setSecret(MNEMONIC);
    const bread = new HDLegacyBreadwalletWallet();
    bread.setSecret(MNEMONIC);
    const watchOnly = new WatchOnlyWallet();
    watchOnly.setSecret(hd.getXpub());
    wallets = [hd, legacy, taproot, nested, bread, watchOnly, new MultisigHDWallet()];
    backend = new PwcWalletBackend(() => wallets);
    accountId = (await backend.wallets())[0].accountIds[0];

    jest.spyOn(BlueElectrum, 'getSpendabilityTip').mockReturnValue(1000);
    jest.spyOn(BlueElectrum, 'getSpendabilityHeight').mockImplementation(txid => hd._utxo.find(u => u.txid === txid)?.height);
    jest.spyOn(BlueElectrum, 'isConnected').mockReturnValue(true);
    jest.spyOn(BlueElectrum, 'getTransactionsByAddress').mockResolvedValue([]);
  });
  afterEach(() => jest.restoreAllMocks());

  it('lists single-signature P2WPKH and P2PKH HD wallets with opaque identifiers', async () => {
    const list = await backend.wallets();
    assert.deepStrictEqual(
      list.map(w => [w.displayName, w.network, w.kind, w.state]),
      [
        ['Savings', 'mainnet', 'software', 'ready'],
        ['Legacy', 'mainnet', 'software', 'ready'],
      ],
    );
    for (const w of list) {
      assert.match(w.walletId, /^w[0-9a-f]{32}$/);
      assert.deepStrictEqual(w.accountIds, [`${w.walletId}:0`]);
      assert.ok(!w.walletId.includes(hd.getID().slice(0, 32)));
    }
    assert.notStrictEqual(list[0].walletId, list[1].walletId);
    assert.deepStrictEqual(await backend.wallets(), list);
  });

  it('describes each account', async () => {
    const [segwit, p2pkh] = await backend.wallets();
    assert.deepStrictEqual(await backend.account(segwit.accountIds[0]), {
      accountId: segwit.accountIds[0],
      walletId: segwit.walletId,
      displayName: 'Savings',
      network: 'mainnet',
      canSign: true,
      scriptType: 'p2wpkh',
      methods: METHODS,
    });
    const described = (await backend.account(p2pkh.accountIds[0]))!;
    assert.strictEqual(described.scriptType, 'p2pkh');
    assert.deepStrictEqual(
      described.methods,
      METHODS.filter(m => m !== 'psbt.create' && m !== 'psbt.sign'),
    );
    assert.strictEqual(await backend.account('w00:0'), undefined);
  });

  it('reports the Core balance snapshot with reservations, frozen and immature outputs', async () => {
    const balance = await backend.balance(accountId, [{ txid: 'aa'.repeat(32), vout: 0 }]);
    assert.deepStrictEqual(balance, {
      accountId,
      network: 'mainnet',
      components: {
        confirmedSats: 5520000,
        pendingSelfSats: 99000,
        pendingExternalSats: 50000,
        pendingOutgoingSats: 400000,
        unconfirmedDeltaSats: -251000,
        spendableSats: 149000,
        lockedSats: 120000,
        immatureSats: 5000000,
      },
      updatedAt: new Date(1700000000000),
      sync: { state: 'synced', tipHeight: 1000 },
    });
  });

  it('marks the snapshot offline without Electrum', async () => {
    jest.mocked(BlueElectrum.isConnected).mockReturnValue(false);
    jest.mocked(BlueElectrum.getSpendabilityTip).mockReturnValue(null);
    const balance = await backend.balance(accountId, []);
    assert.deepStrictEqual(balance.sync, { state: 'offline' });
    // Without a verified tip the Coinbase output is neither spendable nor immature.
    assert.strictEqual(balance.components.immatureSats, 0);
    assert.strictEqual(balance.components.spendableSats, 249000);
  });

  it('refuses a balance before the first synchronization', async () => {
    hd._lastTxFetch = 0;
    await assert.rejects(backend.balance(accountId, []), { name: 'PwcError', code: 'SYNC_INCOMPLETE' });
  });

  it('refuses a balance when a spent owned input has no value', async () => {
    (hd._txs_by_external_index[0][0].inputs[0] as { value?: number }).value = undefined;
    await assert.rejects(backend.balance(accountId, []), { name: 'PwcError', code: 'STATE_UNAVAILABLE' });
  });

  it('fails for an unknown account', async () => {
    await assert.rejects(backend.balance('w00:0', []), { name: 'PwcError', code: 'ACCOUNT_NOT_FOUND' });
  });

  it('lists UTXOs with their restrictions', async () => {
    const utxos = await backend.utxos(accountId, [{ txid: 'aa'.repeat(32), vout: 0 }]);
    const byTxid = Object.fromEntries(utxos.map(u => [u.txid, u]));
    assert.deepStrictEqual(byTxid['aa'.repeat(32)], {
      txid: 'aa'.repeat(32),
      vout: 0,
      accountId,
      network: 'mainnet',
      valueSats: 100000,
      confirmations: 101,
      blockHeight: 900,
      address: ext0,
      scriptPubKey: script(ext0),
      spendable: false,
      restrictions: ['locked'],
      isChange: false,
    });
    assert.deepStrictEqual(byTxid['cc'.repeat(32)].restrictions, ['immature']);
    assert.deepStrictEqual(byTxid['ff'.repeat(32)].restrictions, ['frozen']);
    const change = byTxid['11'.repeat(32)];
    assert.deepStrictEqual(
      [change.spendable, change.restrictions, change.confirmations, change.blockHeight, change.isChange],
      [true, [], 0, undefined, true],
    );
  });

  it('lists transactions with their account-relative change', async () => {
    const records = await backend.transactions(accountId);
    const byTxid = Object.fromEntries(records.map(r => [r.txid, r]));
    assert.deepStrictEqual(byTxid['11'.repeat(32)], {
      accountId,
      network: 'mainnet',
      txid: '11'.repeat(32),
      status: 'unconfirmed',
      confirmations: 0,
      netChangeSats: -301000,
      feeSats: 1000,
    });
    assert.deepStrictEqual(byTxid['aa'.repeat(32)], {
      accountId,
      network: 'mainnet',
      txid: 'aa'.repeat(32),
      status: 'confirmed',
      confirmations: 101,
      blockHeight: 900,
      confirmedAt: new Date(1699000000 * 1000),
      netChangeSats: 100000,
      feeSats: 1000,
    });
    assert.strictEqual(byTxid['22'.repeat(32)].feeSats, undefined);
    assert.strictEqual(byTxid['22'.repeat(32)].netChangeSats, 50000);
  });

  it('lists receive and change addresses up to the next free index', async () => {
    const addresses = await backend.addresses(accountId);
    assert.deepStrictEqual(
      addresses.map(a => [a.address, a.role, a.state]),
      [
        [ext0, 'receive', 'used'],
        [ext1, 'receive', 'used'],
        [hd._getExternalAddressByIndex(2), 'receive', 'unused'],
        [int0, 'change', 'used'],
        [hd._getInternalAddressByIndex(1), 'change', 'unused'],
      ],
    );
    assert.ok(addresses.every(a => a.accountId === accountId && a.network === 'mainnet'));
  });

  it('returns the current receive address', async () => {
    assert.deepStrictEqual(await backend.receiveAddress(accountId), {
      accountId,
      network: 'mainnet',
      address: hd._getExternalAddressByIndex(2),
      role: 'receive',
      state: 'unused',
    });
  });

  it('does not create addresses', async () => {
    await assert.rejects(backend.createAddress(accountId, 'label'), { name: 'PwcError', code: 'UNSUPPORTED_OPERATION' });
  });

  it('answers ownership and output lookups', async () => {
    assert.strictEqual(await backend.ownsScript(accountId, script(ext1)), true);
    assert.strictEqual(await backend.ownsScript(accountId, script(FOREIGN)), false);
    assert.strictEqual(await backend.ownsScript(accountId, new Uint8Array([bitcoin.opcodes.OP_RETURN])), false);
    assert.strictEqual(await backend.isUnspent(accountId, { txid: 'aa'.repeat(32), vout: 0 }), true);
    assert.strictEqual(await backend.isUnspent(accountId, { txid: 'bb'.repeat(32), vout: 0 }), false);
    assert.deepStrictEqual(await backend.ownedOutput(accountId, { txid: '11'.repeat(32), vout: 1 }), {
      valueSats: 99000,
      scriptPubKey: script(int0),
    });
    // Spent, but owned: found in the transaction history.
    assert.deepStrictEqual(await backend.ownedOutput(accountId, { txid: 'bb'.repeat(32), vout: 0 }), {
      valueSats: 400000,
      scriptPubKey: script(ext1),
    });
    assert.strictEqual(await backend.ownedOutput(accountId, { txid: '11'.repeat(32), vout: 0 }), undefined);
  });

  it('converts the wallet fee estimate to sat/kvB', async () => {
    jest.spyOn(BlueElectrum, 'estimateFee').mockResolvedValue(12);
    assert.strictEqual(await backend.feeEstimate('mainnet', 3), 12000);
    expect(BlueElectrum.estimateFee).toHaveBeenCalledWith(3);
    jest.mocked(BlueElectrum.estimateFee).mockRejectedValue(new Error('Electrum client is not connected'));
    assert.strictEqual(await backend.feeEstimate('mainnet', 3), undefined);
  });

  describe('PSBTs', () => {
    beforeEach(() => {
      jest.spyOn(hd, 'fetchUtxo').mockResolvedValue();
    });

    it('creates a PSBT from spendable outputs, without the excluded ones', async () => {
      const created = await backend.createPsbt(
        accountId,
        { outputs: [{ valueSats: 30000, scriptPubKey: script(FOREIGN) }], feeRate: 2500, replaceable: true },
        [{ txid: '22'.repeat(32), vout: 0 }],
      );
      expect(hd.fetchUtxo).toHaveBeenCalled();
      const psbt = bitcoin.Psbt.fromBuffer(created.psbt);
      const inputs = psbt.txInputs.map(i => ({ txid: Buffer.from(i.hash).reverse().toString('hex'), vout: i.index }));
      assert.deepStrictEqual(created.inputs, inputs);
      for (const input of inputs) assert.ok(['aa'.repeat(32), '11'.repeat(32)].includes(input.txid));
      assert.ok(psbt.txInputs.every(i => i.sequence === HDSegwitBech32Wallet.defaultRBFSequence));
      const outputs = psbt.txOutputs.map(o => [o.address, Number(o.value)]);
      assert.ok(outputs.some(([address, value]) => address === FOREIGN && value === 30000));
      assert.deepStrictEqual(created.changeOutputIndexes, [outputs.findIndex(([address]) => address === hd._getInternalAddressByIndex(1))]);
      const inputValue = psbt.data.inputs.reduce((sum, i) => sum + Number(i.witnessUtxo!.value), 0);
      const outputValue = outputs.reduce((sum, [, value]) => sum + Number(value), 0);
      assert.strictEqual(created.fee, inputValue - outputValue);
      assert.ok(created.vsize > 0);
      assert.ok(created.fee >= Math.ceil((2500 * created.vsize) / 1000));
    });

    it('uses exactly the selected outputs and refuses unavailable ones', async () => {
      const request = { outputs: [{ valueSats: 30000, scriptPubKey: script(FOREIGN) }], feeRate: 1000, replaceable: false };
      const created = await backend.createPsbt(accountId, { ...request, selected: [{ txid: 'aa'.repeat(32), vout: 0 }] }, []);
      assert.deepStrictEqual(created.inputs, [{ txid: 'aa'.repeat(32), vout: 0 }]);
      assert.ok(bitcoin.Psbt.fromBuffer(created.psbt).txInputs.every(i => i.sequence === HDSegwitBech32Wallet.finalRBFSequence));
      await assert.rejects(backend.createPsbt(accountId, { ...request, selected: [{ txid: 'ff'.repeat(32), vout: 1 }] }, []), {
        name: 'PwcError',
        code: 'INVALID_ARGUMENT',
      });
      await assert.rejects(
        backend.createPsbt(accountId, { ...request, selected: [{ txid: 'aa'.repeat(32), vout: 0 }] }, [{ txid: 'aa'.repeat(32), vout: 0 }]),
        {
          name: 'PwcError',
          code: 'INVALID_ARGUMENT',
        },
      );
    });

    it('refuses an amount above the spendable value', async () => {
      await assert.rejects(
        backend.createPsbt(
          accountId,
          { outputs: [{ valueSats: 10000000, scriptPubKey: script(FOREIGN) }], feeRate: 1000, replaceable: true },
          [],
        ),
        { name: 'PwcError', code: 'INSUFFICIENT_FUNDS' },
      );
    });

    it('signs only the requested inputs', async () => {
      const created = await backend.createPsbt(
        accountId,
        {
          outputs: [{ valueSats: 120000, scriptPubKey: script(FOREIGN) }],
          feeRate: 1000,
          replaceable: true,
          selected: [
            { txid: 'aa'.repeat(32), vout: 0 },
            { txid: '11'.repeat(32), vout: 1 },
          ],
        },
        [],
      );
      const signed = await backend.signPsbt(accountId, created.psbt, [1]);
      assert.deepStrictEqual(signed.signedInputs, [1]);
      const psbt = bitcoin.Psbt.fromBuffer(signed.psbt);
      assert.strictEqual(psbt.data.inputs[0].partialSig, undefined);
      assert.strictEqual(psbt.data.inputs[1].partialSig!.length, 1);
      assert.ok(psbt.validateSignaturesOfInput(1, (pubkey, msghash, signature) => ECPair.fromPublicKey(pubkey).verify(msghash, signature)));
    });
  });

  it('signs messages with BIP-322 simple for P2WPKH and the legacy format for P2PKH', async () => {
    const signature = await backend.signMessage(accountId, script(ext0), 'Hello World', 'bip322-simple');
    assert.deepStrictEqual(signature, signBip322Simple(hd._getWIFbyAddress(ext0) as string, 'Hello World'));

    const legacyAccount = (await backend.wallets())[1].accountIds[0];
    const address = legacy._getExternalAddressByIndex(0);
    const legacySignature = await backend.signMessage(legacyAccount, script(address), 'Hello World', 'legacy');
    assert.ok(bitcoinMessage.verify('Hello World', address, Buffer.from(legacySignature)));

    await assert.rejects(backend.signMessage(accountId, script(ext0), 'Hello World', 'bip322-full'), {
      name: 'PwcError',
      code: 'UNSUPPORTED_OPERATION',
    });
  });

  it('broadcasts through Electrum', async () => {
    jest.spyOn(BlueElectrum, 'broadcastV2').mockResolvedValue('ee'.repeat(32));
    assert.strictEqual(await backend.broadcast('mainnet', new Uint8Array([1, 2])), 'ee'.repeat(32));
    expect(BlueElectrum.broadcastV2).toHaveBeenCalledWith('0102');

    jest.mocked(BlueElectrum.broadcastV2).mockRejectedValue(new Error('bad-txns-inputs-missingorspent'));
    await assert.rejects(backend.broadcast('mainnet', new Uint8Array([1, 2])), { name: 'PwcError', code: 'TRANSACTION_REJECTED' });

    jest.mocked(BlueElectrum.isConnected).mockReturnValue(false);
    await assert.rejects(backend.broadcast('mainnet', new Uint8Array([1, 2])), { name: 'PwcError', code: 'NETWORK_UNAVAILABLE' });
  });
});
