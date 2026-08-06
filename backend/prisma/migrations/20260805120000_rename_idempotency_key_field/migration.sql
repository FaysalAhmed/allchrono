-- Rename the idempotency key column to match the escrow module's `key` field.
-- develop's issue9_schema created idempotency_keys with an "idempotencyKey"
-- column; the escrow module (this branch) reads and writes "key".
ALTER TABLE "idempotency_keys" RENAME COLUMN "idempotencyKey" TO "key";
ALTER INDEX "idempotency_keys_idempotencyKey_key" RENAME TO "idempotency_keys_key_key";
