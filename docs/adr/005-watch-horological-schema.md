# ADR 005: Extend Watch Schema with Horological Attributes

## Status

Accepted

## Context

The watch detail page needs a Chrono24-style specifications matrix (basic
info, caliber & movement, case & dial). The `Watch` model only carried
identity and pricing fields (reference, brand, model, price, condition,
photos, serial). Issue #65 requires richer horological metadata to render the
matrix honestly — data-driven rather than hard-coded UI text.

## Decision

Add optional columns to the `Watch` model:

| Column | Type | Example |
|---|---|---|
| `yearOfProduction` | `Int?` | `2020` |
| `caseMaterial` | `String?` | `Stainless steel` |
| `braceletMaterial` | `String?` | `Stainless steel` |
| `caseDiameter` | `String?` | `40 mm` |
| `boxAndPapers` | `Boolean?` (default `false`) | `true` |
| `movement` | `String?` | `Automatic` |
| `caliber` | `String?` | `26-330 S C` |
| `powerReserve` | `String?` | `45 hours` |
| `bezel` | `String?` | `Polished stainless steel` |
| `waterResistance` | `String?` | `120 m` |
| `dialColor` | `String?` | `Blue` |

All columns are **nullable**: existing rows migrate without defaults, and the
seller create-listing flow keeps working for listings without a full spec
sheet. The create DTO accepts them as optional; the public `GET /watches/:id`
response surfaces them (null when absent).

The seller reference already included the seller's KYC state via the relation;
the watch detail DTO now selects and exposes `kycStatus` so the dealer card can
show a data-driven "Verified dealer" badge instead of a hard-coded one.

## Alternatives Considered

- **Required columns with defaults**: rejected — would force fabricated values
  onto existing rows and make the create form mandatory for unknown details.
- **Separate `WatchSpecification` table**: over-normalised for 11 fixed
  one-to-one attributes; a flat column set is simpler to query and migrate.
- **Hard-coded matrix rows**: rejected — the whole point is honest,
  data-driven rendering (missing values display "—").

## Consequences

- One additive Prisma migration (`add_watch_horological_attributes`); the
  existing rows are untouched (new columns are null).
- `CreateWatchDto` gains optional validated fields (year bounded to
  `1600..2100`, booleans via `@Type(() => Boolean)`).
- Seed data now carries realistic spec sheets for all three demo watches.
- The frontend `Watch` type and detail page render the full matrix; missing
  values show "—".
- No change to the hard invariants: append-only ledger, single non-terminal
  trade rule, and 7% commission are untouched.

## Housekeeping (related drift fix)

The local database carried an applied-but-uncommitted migration
(`20260816120000_issue32_db_optimizations` — buyer/seller trade indexes and a
ledger-entry read index) from an earlier local session. It was reconstructed
verbatim from the live schema (verified against `pg_indexes`), the recorded
checksum was aligned, and `schema.prisma` was updated to declare those indexes.
This makes the migration history consistent without a destructive reset.
