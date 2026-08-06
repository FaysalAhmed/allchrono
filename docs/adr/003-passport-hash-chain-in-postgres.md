# ADR 003: Passport Hash Chain in PostgreSQL

## Status

Accepted

## Context

The AllChrono Passport module requires an append-only, tamper-evident ledger for each watch. The team must decide where and how to store this ledger: in PostgreSQL with a hash chain, in Redis with an append-only data structure, or by integrating a real blockchain (e.g., Ethereum testnet).

## Decision

We will implement the Passport hash chain as an **append-only PostgreSQL table** with SHA-256 hash chaining and a static keypair loaded from environment variables.

## Rationale

1. **Simplicity**: PostgreSQL provides ACID guarantees, making it straightforward to implement an append-only table with proper constraints. The hash chain verification is computed on read, not at write time.
2. **No external dependencies**: Using Postgres avoids the operational complexity of running Redis or a blockchain node. This aligns with the project's constraint of using Docker Compose as the infrastructure.
3. **Tamper evidence without immutability**: The hash chain provides cryptographic verification that entries have not been altered. While the database itself could be modified (by a superuser), the hash chain detects tampering at the application level, which is sufficient for the exercise scope.
4. **Static keypair**: A static keypair loaded from environment variables is sufficient for signing entries. This avoids the complexity of key rotation, key management services, or wallet integration.
5. **Not a blockchain exercise**: The spec explicitly states that the Passport module exists to show clean integration of a quirky subsystem, not to demonstrate blockchain expertise. Pulling in ethers.js, deploying to a testnet, or writing Solidity would be over-engineering.

## Alternatives Considered

- **Redis**: Provides fast append-only operations but lacks the relational query capabilities needed for the passport lookup endpoint (e.g., joining with watch data). Redis persistence is also less reliable than Postgres for this use case.
- **Real blockchain (e.g., Ethereum testnet)**: Would provide true decentralization and immutability but adds enormous complexity (gas costs, wallet management, network latency) that is disproportionate to the exercise scope. The spec explicitly says not to do this.
- **No hash chain**: Storing the ledger without integrity verification would fail to demonstrate the tamper-evidence requirement and would not satisfy the `verified=true|false` flag on the public endpoint.

## Consequences

- The `passport` module uses a Prisma model for `LedgerEntry` with `prevHash` and `thisHash` fields.
- On write, each new entry computes `prevHash` from the last entry's canonical JSON and `thisHash` from its own canonical JSON.
- On read (`GET /passport/by-serial/:serial`), the entire chain is re-verified by recomputing each hash. If any mismatch is found, `verified=false` is returned without throwing.
- The static keypair is loaded from `PASSPORT_SIGNER_PRIVATE_KEY` in the environment.