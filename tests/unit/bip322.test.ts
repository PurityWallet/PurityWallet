import assert from 'assert';

import { bip322MessageHash, signBip322Simple } from '../../class/bip322';
import { uint8ArrayToHex } from '../../blue_modules/uint8array-extras';

// Test vectors of BIP-322.
const WIF = 'L3VFeEujGtevx9w18HD1fhRbCH67Az2dpCymeRE1SoPK6XQtaN2k';

describe('BIP-322 simple signatures', () => {
  it('hashes messages with the BIP-322 tag', () => {
    assert.strictEqual(uint8ArrayToHex(bip322MessageHash('')), 'c90c269c4f8fcbe6880f72a721ddfbf1914268a794cbb21cfafee13770ae19f1');
    assert.strictEqual(
      uint8ArrayToHex(bip322MessageHash('Hello World')),
      'f0eb03b1a75ac6d9847f55c624a99169b5dccba2a31f5b23bea77ba270de0a7a',
    );
  });

  it('signs with a P2WPKH key as the BIP-322 vectors', () => {
    assert.strictEqual(
      Buffer.from(signBip322Simple(WIF, '')).toString('base64'),
      'AkcwRAIgM2gBAQqvZX15ZiysmKmQpDrG83avLIT492QBzLnQIxYCIBaTpOaD20qRlEylyxFSeEA2ba9YOixpX8z46TSDtS40ASECx/EgAxlkQpQ9hYjgGu6EBCPMVPwVIVJqO4XCsMvViHI=',
    );
    assert.strictEqual(
      Buffer.from(signBip322Simple(WIF, 'Hello World')).toString('base64'),
      'AkcwRAIgZRfIY3p7/DoVTty6YZbWS71bc5Vct9p9Fia83eRmw2QCICK/ENGfwLtptFluMGs2KsqoNSk89pO7F29zJLUx9a/sASECx/EgAxlkQpQ9hYjgGu6EBCPMVPwVIVJqO4XCsMvViHI=',
    );
  });
});
