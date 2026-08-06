-- DB-level invariant guards. These are raw-SQL constraints because Prisma's
-- schema DSL cannot express CHECK constraints or partial indexes (see also
-- 20260804110222_issue9_schema for the partial unique index on active trades
-- and 20260806120000_passport_ledger_integrity for the append-only trigger).
-- NOTE: `prisma db push` will drop these; always use `prisma migrate`.

-- Trade state is restricted to the 14 domain states.
ALTER TABLE "trades"
    ADD CONSTRAINT "trades_state_check"
    CHECK ("state" IN (
        'DRAFT', 'PENDING_AUTH', 'AUTH_PASSED', 'AUTH_FAILED',
        'ESCROW_FUNDED', 'SHIPPED', 'DELIVERED', 'DISPUTED',
        'RELEASED', 'REFUNDED_PRE_SHIP', 'REFUNDED_POST_DELIVERY',
        'EXPIRED', 'CANCELLED', 'LOST_IN_TRANSIT'
    ));

-- Money invariants: positive gross, non-negative commission, net exactly
-- equals gross minus commission, and the funded amount is positive when set.
ALTER TABLE "trades"
    ADD CONSTRAINT "trades_gross_price_check" CHECK ("grossPrice" > 0),
    ADD CONSTRAINT "trades_commission_check" CHECK ("commission" >= 0),
    ADD CONSTRAINT "trades_net_payout_check"
    CHECK ("netPayout" = "grossPrice" - "commission"),
    ADD CONSTRAINT "trades_buyer_funded_amount_check"
    CHECK ("buyerFundedAmount" IS NULL OR "buyerFundedAmount" > 0);

-- Authentication verdict is restricted to the domain verdicts.
ALTER TABLE "authentication_reports"
    ADD CONSTRAINT "authentication_reports_verdict_check"
    CHECK ("verdict" IN ('PASS', 'FAIL', 'INCONCLUSIVE'));

-- A user always carries at least a roles array (JSONB must be an array).
ALTER TABLE "users"
    ADD CONSTRAINT "users_roles_array_check"
    CHECK (jsonb_typeof("roles") = 'array');

-- A listing asking price must be positive.
ALTER TABLE "watches"
    ADD CONSTRAINT "watches_asking_price_check"
    CHECK ("askingPrice" > 0);
