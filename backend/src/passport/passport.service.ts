/**
 * Passport ledger service — append-only hash chain with read-time verification.
 *
 * Why verify the chain on read instead of at write time:
 *
 * 1. **Simplicity.** Write path stays fast: append the entry, compute its hash,
 *    link it to the previous tail. No need to traverse the entire chain or
 *    maintain a running Merkle root on every insert.
 * 2. **Tamper detection without immutability.** The database trigger blocks
 *    UPDATE/DELETE at the SQL level, but a superuser or a corrupted backup
 *    could still modify rows. Re-verifying the full chain on every read means
 *    tampering is detected at the application layer without requiring
 *    write-time consensus.
 * 3. **Known tradeoff accepted.** Verification is O(n) in the number of
 *    entries. For the exercise scope this is acceptable. In production we
 *    would add a materialized path or cached chain hash to short-circuit
 *    verification for long-lived passports.
 *
 * The public `GET /passport/by-serial/:serial` endpoint returns `verified:
 * false` for any tampered or forked chain without throwing, so clients can
 * render a warning rather than a 500.
 *
 * @see {@link PassportSigner} for the SHA-256 canonicalization logic.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { LedgerEntry, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  GENESIS_PREV_HASH,
  LedgerEntryContent,
  PassportSigner,
} from './passport-signer.service';

const ENTRY_ORDER: Prisma.LedgerEntryOrderByWithRelationInput[] = [
  { createdAt: 'asc' },
  { id: 'asc' },
];

export const PASSPORT_ENTRY_TYPES = [
  'AUTHENTICATED',
  'SERVICED',
  'TRANSFERRED',
  'RE_AUTHENTICATED',
  'REJECTED',
] as const;

export type PassportEntryType = (typeof PASSPORT_ENTRY_TYPES)[number];

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === 'P2002'
  );
}

@Injectable()
export class PassportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signer: PassportSigner,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async appendEntry(
    passportId: string,
    type: PassportEntryType,
    payload: Record<string, unknown>,
    eventId: string,
  ) {
    if (!PASSPORT_ENTRY_TYPES.includes(type)) {
      throw new BadRequestException(`Unsupported passport entry type: ${type}`);
    }

    return this.prisma.$transaction(async (tx) => {
      if (eventId) {
        const existing = await tx.ledgerEntry.findUnique({
          where: { eventId },
        });
        if (existing) {
          return this.replayOrConflict(existing, type, payload);
        }
      }

      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "passports" WHERE id = ${passportId} FOR UPDATE
      `;
      if (locked.length === 0) {
        throw new NotFoundException('Passport not found');
      }

      const lastEntry = await tx.ledgerEntry.findFirst({
        where: { passportId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { thisHash: true },
      });

      const createdAt = new Date();
      const signer = this.signer.getSignerId();
      const content: LedgerEntryContent = { type, payload, signer, createdAt };
      const prevHash = lastEntry?.thisHash ?? GENESIS_PREV_HASH;
      const thisHash = this.signer.hashEntry(content);

      try {
        return await tx.ledgerEntry.create({
          data: {
            passportId,
            type,
            payload: payload as Prisma.InputJsonValue,
            signer,
            prevHash,
            thisHash,
            createdAt,
            eventId,
          },
        });
      } catch (error) {
        if (isUniqueViolation(error) && eventId) {
          const raced = await tx.ledgerEntry.findUnique({
            where: { eventId },
          });
          if (raced) {
            return this.replayOrConflict(raced, type, payload);
          }
        }
        throw error;
      }
    });
  }

  private replayOrConflict(
    existing: LedgerEntry,
    type: PassportEntryType,
    payload: Record<string, unknown>,
  ) {
    const sameBody =
      existing.type === type &&
      this.signer.canonicalize(existing.payload) ===
        this.signer.canonicalize(payload);
    if (!sameBody) {
      throw new ConflictException(
        'Idempotency key already used for a different ledger entry',
      );
    }
    return existing;
  }

  async getBySerial(
    serial: string,
    options?: { offset?: number; limit?: number },
  ) {
    const passport = await this.prisma.passport.findUnique({
      where: { serialNumber: serial },
      include: { entries: { orderBy: ENTRY_ORDER } },
    });

    if (!passport) {
      throw new NotFoundException('Passport not found');
    }

    const { ordered, verified } = this.walkChain(passport.entries);
    this.eventEmitter.emit('passport.verification', {
      result: verified ? 'verified' : 'tampered',
    });
    const display =
      verified || ordered.length === passport.entries.length
        ? ordered
        : passport.entries;

    const offset = Math.max(options?.offset ?? 0, 0);
    const limit = Math.min(Math.max(options?.limit ?? 50, 1), 50);

    return {
      serial: passport.serialNumber,
      verified,
      currentOwnerId: this.findCurrentOwner(ordered),
      entries: this.formatEntries(display).slice(offset, offset + limit),
      pagination: {
        total: display.length,
        offset,
        limit,
      },
    };
  }

  async getCurrentOwner(passportId: string) {
    const entries = await this.prisma.ledgerEntry.findMany({
      where: { passportId },
      orderBy: ENTRY_ORDER,
    });

    return this.findCurrentOwner(this.walkChain(entries).ordered);
  }

  private findCurrentOwner(ordered: LedgerEntry[]) {
    for (let i = ordered.length - 1; i >= 0; i--) {
      if (ordered[i].type === 'TRANSFERRED') {
        const to = (ordered[i].payload as { to?: string } | null)?.to;
        return to ?? null;
      }
    }
    return null;
  }

  verifyChain(entries: LedgerEntry[]) {
    const { ordered, verified } = this.walkChain(entries);
    const display =
      verified || ordered.length === entries.length ? ordered : entries;
    return { verified, entries: this.formatEntries(display) };
  }

  private walkChain(entries: LedgerEntry[]) {
    const byPrevHash = new Map<string, LedgerEntry>();
    for (const entry of entries) {
      if (byPrevHash.has(entry.prevHash)) {
        return { ordered: [], verified: false };
      }
      byPrevHash.set(entry.prevHash, entry);
    }

    const ordered: LedgerEntry[] = [];
    let current = byPrevHash.get(GENESIS_PREV_HASH);

    while (current) {
      ordered.push(current);
      if (ordered.length > entries.length) {
        // A cycle (or repeated hash) would otherwise loop forever.
        return { ordered: [], verified: false };
      }
      current = byPrevHash.get(current.thisHash);
    }

    const verified =
      ordered.length === entries.length &&
      ordered.every((entry) => {
        const recomputedHash = this.signer.hashEntry({
          type: entry.type,
          payload: entry.payload as Record<string, unknown>,
          signer: entry.signer,
          createdAt: entry.createdAt,
        });
        return entry.thisHash === recomputedHash;
      });

    return { ordered, verified };
  }

  private formatEntries(entries: LedgerEntry[]) {
    return entries.map((entry) => ({
      id: entry.id,
      type: entry.type,
      payload: entry.payload,
      prevHash: entry.prevHash,
      thisHash: entry.thisHash,
      signer: entry.signer,
      createdAt: entry.createdAt,
    }));
  }
}
