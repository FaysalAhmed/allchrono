/**
 * Trade projection formatter and role-based data masking.
 *
 * Why two projections instead of one flat trade record:
 *
 * - **Payment isolation is a hard invariant.** The spec requires that neither
 *   the buyer nor the seller sees the other party's payment details. The
 *   seller projection exposes `commission` and `netPayout` (needed for the
 *   payout breakdown) but hides `buyerFundedAmount`. The buyer projection
 *   exposes `buyerFundedAmount` and `disputeDeadline` but hides
 *   `commission` and `netPayout`.
 * - **Defense in depth.** Even if a client were to cache or log the full
 *   record, the API contract guarantees that sensitive financial fields are
 *   never transmitted to the wrong role. The masking happens at the
 *   application boundary (this formatter), not in the UI.
 * - **Auditability.** The `projection` field ('SELLER' | 'BUYER' | undefined
 *   for anonymous) makes it explicit in logs and tests which view was served.
 *
 * @see {@link formatTradeProjection} — call this on every trade read to
 * enforce the invariant.
 */
import { Prisma } from '@prisma/client';

export const TRADE_INCLUDE = {
  watch: {
    select: {
      id: true,
      referenceNumber: true,
      brand: true,
      model: true,
      serialNumber: true,
      condition: true,
      photos: true,
    },
  },
  seller: { select: { id: true, firstName: true, lastName: true } },
  buyer: { select: { id: true, firstName: true, lastName: true } },
  authReport: {
    select: { verdict: true, notes: true, createdAt: true },
  },
} as const;

export type TradeWithRelations = Prisma.TradeGetPayload<{
  include: typeof TRADE_INCLUDE;
}>;

export function formatTradeProjection(
  trade: TradeWithRelations,
  callerId?: string,
  asAdmin = false,
) {
  const base = {
    id: trade.id,
    state: trade.state,
    watch: trade.watch,
    seller: trade.seller,
    buyer: trade.buyer,
    grossPrice: Number(trade.grossPrice),
    trackingNumber: trade.trackingNumber,
    disputeReason: trade.disputeReason,
    shippedAt: trade.shippedAt,
    deliveredAt: trade.deliveredAt,
    releasedAt: trade.releasedAt,
    createdAt: trade.createdAt,
    updatedAt: trade.updatedAt,
    authReport: trade.authReport,
  };

  if (asAdmin) {
    return {
      ...base,
      projection: 'ADMIN',
      commission: Number(trade.commission),
      netPayout: Number(trade.netPayout),
      buyerFundedAmount:
        trade.buyerFundedAmount != null
          ? Number(trade.buyerFundedAmount)
          : null,
      shipmentSlaDeadline: trade.shipmentSlaDeadline,
      disputeDeadline: trade.disputeDeadline,
    };
  }

  if (callerId && callerId === trade.sellerId) {
    return {
      ...base,
      projection: 'SELLER',
      commission: Number(trade.commission),
      netPayout: Number(trade.netPayout),
      shipmentSlaDeadline: trade.shipmentSlaDeadline,
    };
  }

  if (callerId && callerId === trade.buyerId) {
    return {
      ...base,
      projection: 'BUYER',
      buyerFundedAmount:
        trade.buyerFundedAmount != null
          ? Number(trade.buyerFundedAmount)
          : null,
      disputeDeadline: trade.disputeDeadline,
    };
  }

  return base;
}
