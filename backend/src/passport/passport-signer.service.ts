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
