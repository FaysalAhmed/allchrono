import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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
          return existing;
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
            return raced;
          }
        }
        throw error;
      }
    });
  }

  async getBySerial(serial: string) {
    const passport = await this.prisma.passport.findUnique({
      where: { serialNumber: serial },
      include: { entries: { orderBy: ENTRY_ORDER } },
    });

    if (!passport) {
      throw new NotFoundException('Passport not found');
    }

    const { verified, entries } = this.verifyChain(passport.entries);

    return {
      serial: passport.serialNumber,
      verified,
      entries,
    };
  }

  verifyChain(entries: LedgerEntry[]) {
    let expectedPrevHash = GENESIS_PREV_HASH;
    let verified = true;

    const formatted = entries.map((entry) => {
      const recomputedHash = this.signer.hashEntry({
        type: entry.type,
        payload: entry.payload as Record<string, unknown>,
        signer: entry.signer,
        createdAt: entry.createdAt,
      });

      if (
        entry.prevHash !== expectedPrevHash ||
        entry.thisHash !== recomputedHash
      ) {
        verified = false;
      }

      expectedPrevHash = entry.thisHash;

      return {
        id: entry.id,
        type: entry.type,
        payload: entry.payload,
        prevHash: entry.prevHash,
        thisHash: entry.thisHash,
        signer: entry.signer,
        createdAt: entry.createdAt,
      };
    });

    return { verified, entries: formatted };
  }
}
