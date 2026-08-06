import { generateKeyPairSync } from 'crypto';
import {
  loadSignerIdFromPrivateKey,
  PassportSigner,
} from './passport-signer.service';

describe('PassportSigner', () => {
  const signer = new PassportSigner('signer-id');

  describe('canonicalize', () => {
    it('is deterministic regardless of object key order', () => {
      const a = signer.canonicalize({
        b: 1,
        a: { d: 'x', c: true },
        list: [3, 1],
      });
      const b = signer.canonicalize({
        list: [3, 1],
        a: { c: true, d: 'x' },
        b: 1,
      });

      expect(a).toBe(b);
      expect(a).toBe('{"a":{"c":true,"d":"x"},"b":1,"list":[3,1]}');
    });

    it('serializes dates as ISO strings', () => {
      const iso = signer.canonicalize({
        at: new Date('2026-01-01T00:00:00.000Z'),
      });
      expect(iso).toBe('{"at":"2026-01-01T00:00:00.000Z"}');
    });
  });

  describe('hash', () => {
    it('returns a stable 64-char hex digest for the same content', () => {
      const content = { type: 'AUTHENTICATED', payload: { verdict: 'PASS' } };

      const first = signer.hash(content);
      const second = signer.hash(content);

      expect(first).toMatch(/^[0-9a-f]{64}$/);
      expect(first).toBe(second);
    });
  });

  describe('loadSignerIdFromPrivateKey', () => {
    it('derives a stable signer id from the same private key', () => {
      const { privateKey } = generateKeyPairSync('ec', {
        namedCurve: 'prime256v1',
      });
      const pem = privateKey
        .export({ type: 'pkcs8', format: 'pem' })
        .toString();

      const first = loadSignerIdFromPrivateKey(pem);
      const second = loadSignerIdFromPrivateKey(pem);

      expect(first).toMatch(/^[0-9a-f]{64}$/);
      expect(first).toBe(second);
    });

    it('derives different signer ids from different private keys', () => {
      const { privateKey: firstKey } = generateKeyPairSync('ec', {
        namedCurve: 'prime256v1',
      });
      const { privateKey: secondKey } = generateKeyPairSync('ec', {
        namedCurve: 'prime256v1',
      });

      const first = loadSignerIdFromPrivateKey(
        firstKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      );
      const second = loadSignerIdFromPrivateKey(
        secondKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      );

      expect(first).not.toBe(second);
    });
  });
});
