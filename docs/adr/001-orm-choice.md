# ADR 001: ORM Choice

## Status

Accepted

## Context

The AllChrono backend requires a PostgreSQL ORM for data access. The options under consideration are TypeORM, Prisma, MikroORM, and raw SQL with a query builder (e.g., Knex.js).

## Decision

We will use **Prisma** as the ORM.

## Rationale

1. **Type safety**: Prisma generates TypeScript types from the schema, ensuring compile-time safety for all database queries. This aligns with the project's use of TypeScript across the full stack.
2. **Developer experience**: Prisma's schema-first approach and auto-generated client reduce boilerplate and make the data model explicit and version-controlled in a single file.
3. **Migrations**: Prisma Migrate provides a straightforward migration workflow that integrates with Docker Compose, which is the chosen deployment method.
4. **Query building**: Prisma's query builder is expressive enough for the required operations (CRUD, joins, transactions) without the complexity of raw SQL.
5. **Community and maintenance**: Prisma is actively maintained with a large community, reducing the risk of abandonment.

## Alternatives Considered

- **TypeORM**: Mature but has known issues with TypeScript decorator metadata and complex relation handling. The decorator-based approach can lead to subtle bugs.
- **MikroORM**: Strong TypeScript support but smaller community and less documentation for NestJS integration.
- **Raw SQL (Knex.js)**: Maximum control but no type safety, more boilerplate, and higher maintenance burden for schema changes.

## Consequences

- The `prisma/schema.prisma` file becomes the single source of truth for the database schema.
- All database access goes through the Prisma Client, which is generated at build time.
- Schema changes require Prisma Migrate, which must be documented in the README.