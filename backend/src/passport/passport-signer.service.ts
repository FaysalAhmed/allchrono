/**
 * Passport signer — SHA-256 hash chain for the append-only ledger.
 *
 * Why SHA-256 over canonical JSON:
 *
 * - **Deterministic hashing.** Object keys are sorted alphabetically before
 *   serialization, and `Date` values are normalized to ISO strings. This
 *   ensures that two entries with identical semantic content always produce
 *   the same hash regardless of insertion order or serialization quirks.
 * - **Tamper evidence.** Any change to a payload, signer identity, or
 *   timestamp changes the canonical JSON, which changes the hash. Because
 *   each entry stores the previous entry's hash (`prevHash`), modifying any
 *   row breaks the chain for every subsequent row.
 * - **No external signing required.** We hash the content but do not encrypt
 *   or sign with a private key per entry. The static keypair from the env
 *   (`PASSPORT_SIGNER_PRIVATE_KEY`) is used only to derive a stable signer
 *   ID, not to produce per-entry signatures. This keeps the ledger simple
 *   while still providing chain integrity.
 *
 * The genesis entry's `prevHash` is 64 zero characters, making the chain
 * origin unambiguous.
 */
import { Injectable } from '@nestjs/common';
import { createHash, createPrivateKey, createPublicKey } from 'crypto';

export const GENESIS_PREV_HASH = '0'.repeat(64);

export interface LedgerEntryContent {
  type: string;
  payload: Record<string, unknown>;
  signer: string;
  createdAt: Date;
}

@Injectable()
export class PassportSigner {
  constructor(private readonly signerId: string) {}

  getSignerId(): string {
    return this.signerId;
  }

  hashEntry(content: LedgerEntryContent): string {
    return this.hash(content);
  }

  hash(value: unknown): string {
    return createHash('sha256').update(this.canonicalize(value)).digest('hex');
  }

  canonicalize(value: unknown): string {
    return JSON.stringify(this.normalize(value));
  }

  private normalize(value: unknown): unknown {
    if (value === null) {
      return null;
    }

    if (Array.isArray(value)) {
      return value.map((item) => this.normalize(item));
    }

    if (value instanceof Date) {
      return value.toISOString();
    }

    if (typeof value === 'object') {
      const record = value as Record<string, unknown>;
      const normalized: Record<string, unknown> = {};
      for (const key of Object.keys(record).sort()) {
        normalized[key] = this.normalize(record[key]);
      }
      return normalized;
    }

    return value;
  }
}

export function loadSignerIdFromPrivateKey(pem: string): string {
  const privateKey = createPrivateKey(pem);
  const publicKey = createPublicKey(privateKey);
  const der = publicKey.export({ type: 'spki', format: 'der' }) as Buffer;
  return createHash('sha256').update(der).digest('hex');
}
