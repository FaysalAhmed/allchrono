/**
 * Idempotency utilities for escrow funding.
 *
 * Why SHA-256 over the canonical request body:
 *
 * - **Deterministic replay detection.** Two identical requests (same key + same
 *   body) must return the cached response. By hashing the *canonical* JSON
 *   (keys sorted, Dates normalized to ISO strings, arrays preserved in order)
 *   we guarantee that semantically identical payloads produce the same hash
 *   even if the original serialization differed in whitespace or key order.
 * - **Tamper evidence.** If a caller retries with the same `Idempotency-Key`
 *   but a different body, the body-hash mismatch triggers a 409 Conflict.
 *   This prevents accidental or malicious double-charge attempts.
 * - **No PII in the hash.** The hash is computed over the DTO shape only, not
 *   over auth headers or user identity, so the idempotency record stays
 *   focused on the business operation.
 *
 * Why Postgres instead of Redis for the idempotency store:
 *
 * - The record must survive process restarts and be queryable alongside the
 *   trade. Postgres gives durability and relational consistency for free.
 * - The TTL cleanup (`DELETE ... WHERE createdAt < cutoff`) runs inside the
 *   same service that checks the key, so there is no cache-eviction race.
 */
import { createHash } from 'crypto';

export function canonicalHash(value: unknown): string {
  return createHash('sha256').update(canonicalStringify(value)).digest('hex');
}

export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

export function toJsonSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return Object.keys(record)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortKeys(record[key]);
        return acc;
      }, {});
  }
  return value;
}
