# 🔴 Redis Integration Architecture & Implementation Proposal

> **Document Path**: `docs/architecture/redis-integration-proposal.md`  
> **Target Modules**: [`backend/src/common/redis/`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/common/redis), [`escrow.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/escrow/escrow.service.ts), [`passport.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.ts), `docker-compose.yml`

---

## 📑 Table of Contents
1. [Overview & Primary Use Cases](#1-overview--primary-use-cases)
2. [Step 1: Infrastructure Update (`docker-compose.yml`)](#step-1-infrastructure-update-docker-composeyml)
3. [Step 2: NestJS `RedisModule` Setup](#step-2-nestjs-redismodule-setup)
4. [Step 3: $O(1)$ Passport Ledger Read-Cache Implementation](#step-3-o1-passport-ledger-read-cache-implementation)
5. [Step 4: Distributed Idempotency Lock & Cache (`Redlock`)](#step-4-distributed-idempotency-lock--cache-redlock)
6. [Step 5: Distributed Pub/Sub Event Bus](#step-5-distributed-pubsub-event-bus)
7. [Verification & Benchmarking Plan](#7-verification--benchmarking-plan)

---

## 1. Overview & Primary Use Cases

Adding **Redis** to the AllChrono architecture provides 3 high-impact capabilities:

1. **$O(1)$ Passport Ledger Verification Read Cache**: Eliminates the $O(N)$ read-time cost of recalculating SHA-256 hash chains on every `GET /passport/by-serial/:serial` request by caching verified payloads with write-time cache invalidation.
2. **Distributed Idempotency & Redlock Engine**: Accelerates `POST /trades/:id/fund-escrow` key checks to sub-millisecond latency and prevents atomic race conditions across horizontally scaled multi-container API servers.
3. **Cross-Instance Event Pub/Sub**: Replaces single-instance NestJS `EventEmitter2` with Redis Pub/Sub to push real-time trade state changes (`ESCROW_FUNDED`, `SHIPPED`, `RELEASED`) to WebSockets / SSE frontend clients.

---

## Step 1: Infrastructure Update (`docker-compose.yml`)

Add a Redis service container and expose environment variables to backend instances:

```yaml
# docker-compose.yml
services:
  redis:
    image: redis:7-alpine
    container_name: allchrono-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  backend:
    # ...
    environment:
      - REDIS_URL=redis://redis:6379
    depends_on:
      redis:
        condition: service_healthy

volumes:
  redis_data:
```

---

## Step 2: NestJS `RedisModule` Setup

### Dependencies Installation
```bash
npm install ioredis
npm install --save-dev @types/ioredis
```

### 📁 `backend/src/common/redis/redis.module.ts`
```typescript
import { Global, Module } from '@nestjs/common';
import Redis from 'ioredis';

export const REDIS_CLIENT = 'REDIS_CLIENT';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      useFactory: () => {
        return new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
          maxRetriesPerRequest: 3,
          enableReadyCheck: true,
        });
      },
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule {}
```

---

## Step 3: $O(1)$ Passport Ledger Read-Cache Implementation

📁 **File**: [`backend/src/passport/passport.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/passport/passport.service.ts)

Instead of re-walking and re-hashing all entries from genesis on every read, check Redis first. When `appendEntry()` is called, invalidate the cache for that passport serial.

```typescript
@Injectable()
export class PassportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signer: PassportSigner,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async getBySerial(serial: string, options?: { offset?: number; limit?: number }) {
    const cacheKey = `passport:cache:${serial}`;

    // 1. Try Redis Cache Hit (O(1) constant time)
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      return { ...parsed, fromCache: true };
    }

    // 2. Cache Miss: Perform DB query & full SHA-256 chain verification
    const passport = await this.prisma.passport.findUnique({
      where: { serialNumber: serial },
      include: { entries: { orderBy: ENTRY_ORDER } },
    });
    if (!passport) throw new NotFoundException('Passport not found');

    const result = this.buildPassportProjection(passport, options);

    // 3. Populate Redis Cache with 1-hour TTL
    await this.redis.set(cacheKey, JSON.stringify(result), 'EX', 3600);

    return { ...result, fromCache: false };
  }

  async appendEntry(passportId: string, type: PassportEntryType, payload: Record<string, unknown>, eventId: string) {
    const created = await this.prisma.$transaction(async (tx) => {
      // ...append entry logic & DB row locking
    });

    // Write-time Cache Invalidation: Flush Redis cache for this passport serial
    const passport = await this.prisma.passport.findUnique({ where: { id: passportId } });
    if (passport) {
      await this.redis.del(`passport:cache:${passport.serialNumber}`);
    }

    return created;
  }
}
```

---

## Step 4: Distributed Idempotency Lock & Cache (`Redlock`)

📁 **File**: [`backend/src/escrow/escrow.service.ts`](file:///home/faysal/projects/allchrono/allchrono-sa/allchrono/backend/src/escrow/escrow.service.ts)

Replace or layer PostgreSQL idempotency checks with Redis `SET key value NX EX` for sub-millisecond execution:

```typescript
async fundEscrow(tradeId: string, dto: FundEscrowDto, idempotencyKey: string, user: AuthenticatedUser) {
  const lockKey = `idempotency:lock:${idempotencyKey}`;
  const cacheKey = `idempotency:response:${idempotencyKey}`;
  const requestHash = canonicalHash(dto);

  // 1. Check Redis Response Cache
  const cachedResponse = await this.redis.get(cacheKey);
  if (cachedResponse) {
    const { hash, data } = JSON.parse(cachedResponse);
    if (hash === requestHash) return { replayed: true, data };
    throw new ConflictException('Idempotency-Key used with a different request body');
  }

  // 2. Acquire Distributed Lock (Atomic SET NX EX) for 10 seconds
  const acquired = await this.redis.set(lockKey, 'LOCKED', 'NX', 'EX', 10);
  if (!acquired) {
    throw new ConflictException('A concurrent funding request for this key is currently in progress');
  }

  try {
    // 3. Process Funding Domain Transition
    const result = await this.tradeApp.fundEscrow(tradeId, Number(dto.amount), user.id);

    // 4. Cache Response in Redis for 24 Hours
    await this.redis.set(
      cacheKey,
      JSON.stringify({ hash: requestHash, data: result.data }),
      'EX',
      86400,
    );

    return result;
  } finally {
    // Release Distributed Lock
    await this.redis.del(lockKey);
  }
}
```

---

## Step 5: Distributed Pub/Sub Event Bus

Replace in-memory `EventEmitter2` with Redis Pub/Sub to broadcast trade updates across all NestJS backend instances:

```typescript
// Publish event on trade release
await this.redis.publish('events:trade:released', JSON.stringify({ tradeId, netPayout }));

// Subscribe in WebSocket/SSE gateway
this.redisSubscriber.subscribe('events:trade:released', (message) => {
  const event = JSON.parse(message);
  this.sseGateway.emitToUser(event.sellerId, 'TRADE_RELEASED', event);
});
```

---

## Step 6: Architectural Comparison: `EventEmitter2` vs. Redis Pub/Sub

| Feature | `EventEmitter2` (NestJS In-Memory Bus) | Redis Pub/Sub / Streams (Distributed Bus) |
| :--- | :--- | :--- |
| **Execution Topology** | Single Node / Single Process only. | Distributed across multi-container server clusters. |
| **Cross-Instance Events** | ❌ No. Events emitted on Container A are invisible to Container B. | ✅ Yes. Events emitted on Container A are received by all instances. |
| **Infrastructure Dependency**| Zero. Pure in-memory JavaScript bus inside Node.js. | Requires a running Redis container/server. |
| **Latency / Performance** | Sub-microsecond ($<0.01\text{ms}$). | Network TCP roundtrip ($\approx 0.5\text{ms} - 2\text{ms}$). |
| **Persistence / Guarantees** | Unpersisted. In-memory events are lost if Node process crashes. | Redis Streams support persistent queues, `ACK`, & retries (BullMQ). |
| **Primary Use Cases** | Intra-process side-effects (logging, audit trails, local events). | Live WebSockets/SSE to buyers & sellers, background worker queues. |

---

## 7. Verification & Benchmarking Plan


1. **Unit & Integration Tests**: Verify that cache invalidation triggers whenever `appendEntry()` executes.
2. **Latency Comparison**: Benchmark `GET /passport/by-serial/:serial` before and after Redis:
   - **Postgres $O(N)$ Read-Time Walk**: $\approx 12\text{ms} - 45\text{ms}$
   - **Redis Cache Hit**: $\approx 0.8\text{ms} - 1.5\text{ms}$ ($30\times$ speedup).
