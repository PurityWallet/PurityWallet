import { PwcError } from '@bitcoinpurity/pwc-provider-rn';
import type {
  AccountInfo,
  AddressRecord,
  AddressRole,
  Balance,
  CreatedPsbt,
  CreateRequest,
  MessageFormat,
  OutPoint,
  ScriptType,
  SignedPsbt,
  TransactionRecord,
  TxOut,
  Utxo as PwcUtxo,
  UtxoRestriction,
  WalletBackend,
  WalletInfo,
} from '@bitcoinpurity/pwc-provider-rn';
import { sha256 } from '@noble/hashes/sha256';
import BigNumber from 'bignumber.js';
import * as bitcoin from 'bitcoinjs-lib';
import bitcoinMessage from 'bitcoinjs-message';
import { transactionBytes } from 'coinselect/utils';
import { ECPairFactory } from 'ecpair';

import * as BlueElectrum from '../blue_modules/BlueElectrum';
import ecc from '../blue_modules/noble_ecc';
import { uint8ArrayToHex } from '../blue_modules/uint8array-extras';
import { signBip322Simple } from './bip322';
import { getCoinbaseStatus, getUtxoSpendabilityReason } from './utxo-spendability';
import { AbstractHDElectrumWallet } from './wallets/abstract-hd-electrum-wallet';
import { HDAezeedWallet } from './wallets/hd-aezeed-wallet';
import { HDLegacyBreadwalletWallet } from './wallets/hd-legacy-breadwallet-wallet';
import { HDLegacyP2PKHWallet } from './wallets/hd-legacy-p2pkh-wallet';
import { HDSegwitBech32Wallet } from './wallets/hd-segwit-bech32-wallet';
import { HDSegwitElectrumSeedP2WPKHWallet } from './wallets/hd-segwit-electrum-seed-p2wpkh-wallet';
import { SLIP39SegwitBech32Wallet } from './wallets/slip39-wallets';
import { CreateTransactionUtxo, Transaction, TWallet, Utxo } from './wallets/types';

const ECPair = ECPairFactory(ecc);
const NETWORK = 'mainnet';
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
// The SDK signs P2WPKH inputs only, so P2PKH accounts do not offer PSBTs.
const P2PKH_METHODS = METHODS.filter(m => !m.startsWith('psbt.'));

type EligibleWallet =
  | HDSegwitBech32Wallet
  | HDSegwitElectrumSeedP2WPKHWallet
  | SLIP39SegwitBech32Wallet
  | HDAezeedWallet
  | HDLegacyP2PKHWallet;
type Account = { wallet: EligibleWallet; walletId: string; accountId: string; scriptType: ScriptType };
type Category = 'spendable' | 'locked' | 'immature' | 'none';
type TransactionInput = Transaction['inputs'][number];

const sats = (btc: number) => new BigNumber(btc).multipliedBy(100000000).toNumber();
const sameOutPoint = (a: OutPoint) => (b: OutPoint) => a.txid === b.txid && a.vout === b.vout;
const inputAddress = (input: TransactionInput) => input.address ?? input.addresses?.[0];

/** The SDK's `WalletBackend` over the single-signature P2WPKH and P2PKH HD wallets of the app, one account each. */
export class PwcWalletBackend implements WalletBackend {
  private readonly getWallets: () => TWallet[];

  constructor(getWallets: () => TWallet[]) {
    this.getWallets = getWallets;
  }

  private accounts(): Account[] {
    const accounts: Account[] = [];
    for (const wallet of this.getWallets()) {
      let type: ScriptType;
      if (wallet instanceof HDSegwitBech32Wallet || wallet instanceof HDAezeedWallet) type = 'p2wpkh';
      else if (wallet instanceof HDLegacyP2PKHWallet && !(wallet instanceof HDLegacyBreadwalletWallet)) type = 'p2pkh';
      else continue;
      const walletId = 'w' + uint8ArrayToHex(sha256('pwc-wallet:' + wallet.getID())).slice(0, 32);
      accounts.push({ wallet, walletId, accountId: `${walletId}:0`, scriptType: type });
    }
    return accounts;
  }

  private find(accountId: string): Account {
    const account = this.accounts().find(a => a.accountId === accountId);
    if (!account) throw new PwcError('ACCOUNT_NOT_FOUND', 'Unknown account');
    return account;
  }

  private classify(wallet: EligibleWallet, utxo: Utxo, reserved: OutPoint[]) {
    const isCoinbase = getCoinbaseStatus(utxo);
    const height = isCoinbase ? BlueElectrum.getSpendabilityHeight(utxo.txid) : utxo.height;
    const reason = getUtxoSpendabilityReason({ isCoinbase, height }, BlueElectrum.getSpendabilityTip());
    const frozen = !!wallet.getUTXOMetadata(utxo.txid, utxo.vout).frozen;
    const isReserved = reserved.some(sameOutPoint(utxo));
    const restrictions: UtxoRestriction[] = [];
    if (frozen) restrictions.push('frozen');
    if (isReserved) restrictions.push('locked');
    if (reason === 'immature_coinbase') restrictions.push('immature');
    if (reason === 'unknown_coinbase_status' || reason === 'unknown_chain_height') restrictions.push('unknown');
    let category: Category = 'none';
    if (reason === 'immature_coinbase') category = 'immature';
    else if (reason === 'spendable') category = frozen || isReserved ? 'locked' : 'spendable';
    return { category, restrictions };
  }

  private transactionList(wallet: EligibleWallet) {
    return [...new Map(wallet.getTransactions().map(tx => [tx.txid, tx])).values()];
  }

  async wallets(): Promise<WalletInfo[]> {
    return this.accounts().map(({ wallet, walletId, accountId }) => ({
      walletId,
      displayName: wallet.getLabel(),
      network: NETWORK,
      kind: 'software',
      state: 'ready',
      accountIds: [accountId],
    }));
  }

  async account(accountId: string): Promise<AccountInfo | undefined> {
    const account = this.accounts().find(a => a.accountId === accountId);
    if (!account) return undefined;
    return {
      accountId,
      walletId: account.walletId,
      displayName: account.wallet.getLabel(),
      network: NETWORK,
      canSign: true,
      scriptType: account.scriptType,
      methods: account.scriptType === 'p2wpkh' ? METHODS : P2PKH_METHODS,
    };
  }

  async balance(accountId: string, reserved: OutPoint[]): Promise<Balance> {
    const { wallet } = this.find(accountId);
    if (wallet.getLastTxFetch() === 0) throw new PwcError('SYNC_INCOMPLETE', 'The wallet has not synchronized yet');
    const owned = (input: TransactionInput): input is TransactionInput & { txid: string } =>
      !!input.txid && wallet.weOwnAddress(inputAddress(input) ?? '');
    const unconfirmed = new Map(
      this.transactionList(wallet)
        .filter(tx => !tx.confirmations)
        .map(tx => [tx.txid, tx]),
    );

    let consumed = 0;
    for (const tx of unconfirmed.values()) {
      for (const input of tx.inputs) {
        if (!owned(input) || unconfirmed.has(input.txid)) continue;
        if (input.value === undefined) throw new PwcError('STATE_UNAVAILABLE', 'The value of a spent output is unknown');
        consumed += sats(input.value);
      }
    }

    const selfFunded = new Map<string, boolean>();
    const isSelfFunded = (txid: string): boolean => {
      if (!selfFunded.has(txid)) {
        const tx = unconfirmed.get(txid);
        selfFunded.set(txid, !!tx && tx.inputs.every(i => owned(i) && (!unconfirmed.has(i.txid) || isSelfFunded(i.txid))));
      }
      return selfFunded.get(txid)!;
    };

    const components = {
      confirmedSats: consumed,
      pendingSelfSats: 0,
      pendingExternalSats: 0,
      pendingOutgoingSats: consumed,
      unconfirmedDeltaSats: -consumed,
      spendableSats: 0,
      lockedSats: 0,
      immatureSats: 0,
    };
    for (const utxo of wallet.getUtxo(true)) {
      if (utxo.confirmations) components.confirmedSats += utxo.value;
      else {
        if (isSelfFunded(utxo.txid)) components.pendingSelfSats += utxo.value;
        else components.pendingExternalSats += utxo.value;
        components.unconfirmedDeltaSats += utxo.value;
      }
      const { category } = this.classify(wallet, utxo, reserved);
      if (category === 'spendable') components.spendableSats += utxo.value;
      if (category === 'locked') components.lockedSats += utxo.value;
      if (category === 'immature') components.immatureSats += utxo.value;
    }

    const tip = BlueElectrum.getSpendabilityTip();
    return {
      accountId,
      network: NETWORK,
      components,
      updatedAt: new Date(wallet.getLastTxFetch()),
      sync: { state: BlueElectrum.isConnected() ? 'synced' : 'offline', ...(tip === null ? {} : { tipHeight: tip }) },
    };
  }

  async receiveAddress(accountId: string): Promise<AddressRecord> {
    const { wallet } = this.find(accountId);
    return { accountId, network: NETWORK, address: await wallet.getAddressAsync(), role: 'receive', state: 'unused' };
  }

  async createAddress(accountId: string, label?: string): Promise<AddressRecord> {
    throw new PwcError('UNSUPPORTED_OPERATION', 'The wallet does not create labeled addresses');
  }

  async addresses(accountId: string): Promise<AddressRecord[]> {
    const { wallet } = this.find(accountId);
    const records: AddressRecord[] = [];
    const add = (role: AddressRole, nextFree: number, derive: (index: number) => string) => {
      for (let c = 0; c <= nextFree; c++) {
        records.push({ accountId, network: NETWORK, address: derive(c), role, state: c < nextFree ? 'used' : 'unused' });
      }
    };
    add('receive', wallet.next_free_address_index, c => wallet._getExternalAddressByIndex(c));
    add('change', wallet.next_free_change_address_index, c => wallet._getInternalAddressByIndex(c));
    return records;
  }

  async utxos(accountId: string, reserved: OutPoint[]): Promise<PwcUtxo[]> {
    const { wallet } = this.find(accountId);
    return wallet.getUtxo(true).map(utxo => {
      const { category, restrictions } = this.classify(wallet, utxo, reserved);
      return {
        txid: utxo.txid,
        vout: utxo.vout,
        accountId,
        network: NETWORK,
        valueSats: utxo.value,
        confirmations: utxo.confirmations ?? 0,
        ...(utxo.confirmations ? { blockHeight: utxo.height } : {}),
        address: utxo.address,
        scriptPubKey: bitcoin.address.toOutputScript(utxo.address),
        spendable: category === 'spendable',
        restrictions,
        isChange: wallet.addressIsChange(utxo.address),
      };
    });
  }

  async transactions(accountId: string): Promise<TransactionRecord[]> {
    const { wallet } = this.find(accountId);
    const tip = BlueElectrum.getSpendabilityTip();
    return this.transactionList(wallet).map(tx => {
      const confirmations = tx.confirmations ?? 0;
      const fee = tx.inputs.every(i => i.value !== undefined)
        ? tx.inputs.reduce((sum, i) => sum + sats(i.value!), 0) - tx.outputs.reduce((sum, o) => sum + sats(o.value), 0)
        : undefined;
      return {
        accountId,
        network: NETWORK,
        txid: tx.txid,
        status: confirmations > 0 ? 'confirmed' : 'unconfirmed',
        confirmations,
        ...(confirmations > 0 && tip !== null ? { blockHeight: tip - confirmations + 1 } : {}),
        ...(confirmations > 0 && tx.blocktime ? { confirmedAt: new Date(tx.blocktime * 1000) } : {}),
        netChangeSats: tx.value ?? 0,
        ...(fee === undefined ? {} : { feeSats: fee }),
      };
    });
  }

  async ownsScript(accountId: string, scriptPubKey: Uint8Array): Promise<boolean> {
    const { wallet } = this.find(accountId);
    try {
      return wallet.weOwnAddress(bitcoin.address.fromOutputScript(scriptPubKey));
    } catch {
      return false;
    }
  }

  async isUnspent(accountId: string, outpoint: OutPoint): Promise<boolean> {
    return this.find(accountId).wallet.getUtxo(true).some(sameOutPoint(outpoint));
  }

  async ownedOutput(accountId: string, outpoint: OutPoint): Promise<TxOut | undefined> {
    const { wallet } = this.find(accountId);
    const utxo = wallet.getUtxo(true).find(sameOutPoint(outpoint));
    if (utxo) return { valueSats: utxo.value, scriptPubKey: bitcoin.address.toOutputScript(utxo.address) };
    const output = this.transactionList(wallet)
      .find(tx => tx.txid === outpoint.txid)
      ?.outputs.find(o => o.n === outpoint.vout);
    const address = output?.scriptPubKey.addresses?.[0];
    if (!output || !address || !wallet.weOwnAddress(address)) return undefined;
    return { valueSats: sats(output.value), scriptPubKey: bitcoin.address.toOutputScript(address) };
  }

  async feeEstimate(_network: string, targetBlocks: number): Promise<number | undefined> {
    try {
      return (await BlueElectrum.estimateFee(targetBlocks)) * 1000;
    } catch {
      return undefined;
    }
  }

  async createPsbt(accountId: string, request: CreateRequest, excluded: OutPoint[]): Promise<CreatedPsbt> {
    const { wallet } = this.find(accountId);
    try {
      await wallet.fetchUtxo();
    } catch (e) {
      throw new PwcError('NETWORK_UNAVAILABLE', (e as Error).message);
    }
    const candidates = wallet.getUtxo().filter(u => !excluded.some(sameOutPoint(u)));
    let utxos = candidates;
    if (request.selected) {
      utxos = request.selected.map(o => candidates.find(sameOutPoint(o))).filter((u): u is Utxo => !!u);
      if (utxos.length !== request.selected.length) throw new PwcError('INVALID_ARGUMENT', 'A selected UTXO is not available');
    }
    const targets = request.outputs.map(({ valueSats, scriptPubKey }) => {
      try {
        return { address: bitcoin.address.fromOutputScript(scriptPubKey), value: valueSats };
      } catch {
        return { script: { hex: uint8ArrayToHex(scriptPubKey) }, value: valueSats };
      }
    });
    const change = await wallet.getChangeAddressAsync();
    const sequence = request.replaceable ? AbstractHDElectrumWallet.defaultRBFSequence : AbstractHDElectrumWallet.finalRBFSequence;
    let result;
    try {
      result = wallet.createTransaction(
        utxos as CreateTransactionUtxo[],
        targets,
        Math.ceil(request.feeRate / 1000),
        change,
        sequence,
        true,
        0,
      );
    } catch (e) {
      throw new PwcError('INSUFFICIENT_FUNDS', (e as Error).message);
    }
    const { inputs, outputs, fee, psbt } = result;
    return {
      psbt: psbt.toBuffer(),
      fee,
      vsize: transactionBytes(inputs, outputs),
      changeOutputIndexes: outputs.flatMap((o, i) => (o.address === change ? [i] : [])),
      inputs: inputs.map(({ txid, vout }) => ({ txid, vout })),
    };
  }

  async signPsbt(accountId: string, bytes: Uint8Array, inputs: number[]): Promise<SignedPsbt> {
    const { wallet } = this.find(accountId);
    const psbt = bitcoin.Psbt.fromBuffer(bytes);
    for (const index of inputs) {
      const input = psbt.data.inputs[index];
      const script =
        input.witnessUtxo?.script ?? bitcoin.Transaction.fromBuffer(input.nonWitnessUtxo!).outs[psbt.txInputs[index].index].script;
      psbt.signInput(index, ECPair.fromWIF(wallet._getWIFbyAddress(bitcoin.address.fromOutputScript(script)) as string));
    }
    return { psbt: psbt.toBuffer(), signedInputs: inputs };
  }

  async signMessage(accountId: string, scriptPubKey: Uint8Array, message: string, format: MessageFormat): Promise<Uint8Array> {
    const account = this.find(accountId);
    const wif = account.wallet._getWIFbyAddress(bitcoin.address.fromOutputScript(scriptPubKey)) as string;
    if (format === 'bip322-simple' && account.scriptType === 'p2wpkh') return signBip322Simple(wif, message);
    if (format === 'legacy' && account.scriptType === 'p2pkh') {
      const keyPair = ECPair.fromWIF(wif);
      return new Uint8Array(bitcoinMessage.sign(message, Buffer.from(keyPair.privateKey!), keyPair.compressed));
    }
    throw new PwcError('UNSUPPORTED_OPERATION', `The ${format} format is not supported for this account`);
  }

  async broadcast(_network: string, transaction: Uint8Array): Promise<string> {
    if (!BlueElectrum.isConnected()) throw new PwcError('NETWORK_UNAVAILABLE', 'Electrum is not connected');
    try {
      return await BlueElectrum.broadcastV2(uint8ArrayToHex(transaction));
    } catch (e) {
      throw new PwcError('TRANSACTION_REJECTED', (e as Error).message);
    }
  }
}
