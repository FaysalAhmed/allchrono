import { Injectable, NotFoundException } from '@nestjs/common';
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

@Injectable()
export class PassportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signer: PassportSigner,
  ) {}

  async appendEntry(
    passportId: string,
    type: string,
    payload: Record<string, unknown>,
  ) {
    const signer = this.signer.getSignerId();
    const lastEntry = await this.prisma.ledgerEntry.findFirst({
      where: { passportId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { thisHash: true },
    });

    const createdAt = new Date();
    const content: LedgerEntryContent = { type, payload, signer, createdAt };
    const prevHash = lastEntry?.thisHash ?? GENESIS_PREV_HASH;
    const thisHash = this.signer.hashEntry(content);

    return this.prisma.ledgerEntry.create({
      data: {
        passportId,
        type,
        payload: payload as Prisma.InputJsonValue,
        signer,
        prevHash,
        thisHash,
        createdAt,
      },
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
