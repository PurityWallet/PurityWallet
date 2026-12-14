import * as bitcoin from 'bitcoinjs-lib';
import { ECPairFactory } from 'ecpair';

import ecc from '../blue_modules/noble_ecc';
import { concatUint8Arrays } from '../blue_modules/uint8array-extras';

const ECPair = ECPairFactory(ecc);
bitcoin.initEccLib(ecc);

const TAG = bitcoin.crypto.sha256(new TextEncoder().encode('BIP0322-signed-message'));

export function bip322MessageHash(message: string): Uint8Array {
  return bitcoin.crypto.sha256(concatUint8Arrays([TAG, TAG, new TextEncoder().encode(message)]));
}

/** The BIP-322 "simple" signature of `message` by the P2WPKH key of `wif`: the serialized witness of `to_sign`. */
export function signBip322Simple(wif: string, message: string): Uint8Array {
  const keyPair = ECPair.fromWIF(wif);
  // Bitcoin Core grinds for low R; the BIP-322 test vectors were produced so.
  keyPair.lowR = true;
  const script = bitcoin.payments.p2wpkh({ pubkey: keyPair.publicKey }).output!;

  const toSpend = new bitcoin.Transaction();
  toSpend.version = 0;
  toSpend.addInput(
    new Uint8Array(32),
    0xffffffff,
    0,
    concatUint8Arrays([new Uint8Array([bitcoin.opcodes.OP_0, 32]), bip322MessageHash(message)]),
  );
  toSpend.addOutput(script, 0n);

  const toSign = new bitcoin.Psbt();
  toSign.setVersion(0);
  toSign.addInput({ hash: toSpend.getId(), index: 0, sequence: 0, witnessUtxo: { script, value: 0n } });
  toSign.addOutput({ script: new Uint8Array([bitcoin.opcodes.OP_RETURN]), value: 0n });
  toSign.signInput(0, keyPair);
  toSign.finalizeInput(0);
  return toSign.data.inputs[0].finalScriptWitness!;
}
