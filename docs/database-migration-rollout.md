# Database migration and rollout procedure

## What the migration history contains

The first migration, `20261208180000_baseline`, describes the pre-existing
application schema from the main branch (`User`, `Session`,
`PasswordResetToken`, `Order`, and `Esim`). The subsequent migrations add
FoxReload webhook tracking, payment records, checkout snapshots, fulfillment
state, encrypted eSIM delivery, and webhook processing leases.

GitHub Actions applies the complete migration chain to a brand-new disposable
PostgreSQL database and compares the resulting schema with
`prisma/schema.prisma`. This validates fresh-database provisioning only.

## Fresh database

For a new database, use the normal migration path:

```bash
pnpm --dir apps/api exec prisma migrate deploy --schema ../../prisma/schema.prisma
```

Set `DATABASE_URL` to the intended new database before running the command.

## Existing database that already contains the original application tables

Do not run the baseline migration against an existing populated database as
though it were a new database: it creates tables that already exist.

Before adopting this migration history on an existing database:

1. Take and verify a restorable database backup.
2. Compare the existing database schema with the baseline migration's expected
   schema. Confirm all original tables, columns, indexes, constraints, types,
   and defaults. Resolve any drift before continuing.
3. Test the exact procedure on a disposable restored copy, including existing
   rows and application reads/writes.
4. Only after explicit operational approval, mark the baseline migration as
   already applied on that database:
   
   ```bash
   pnpm --dir apps/api exec prisma migrate resolve --applied 20261208180000_baseline --schema ../../prisma/schema.prisma
   ```

5. Apply only the subsequent migrations:
   
   ```bash
   pnpm --dir apps/api exec prisma migrate deploy --schema ../../prisma/schema.prisma
   ```

The commands above are documentation, not authorization to run them against
production. Do not mark the baseline applied based only on matching table
names. Schema parity and a tested restore are required.

## Checkout and fulfillment remain disabled

Keep both `PALLY_CHECKOUT_ENABLED=false` and
`NEXT_PUBLIC_CHECKOUT_ENABLED=false` until Pally moderation, callback
configuration, supplier order/payment reconciliation, encryption-key handling,
and the operational worker schedule have been separately reviewed and approved.
Never invoke the internal fulfillment endpoint as part of a migration or
deployment check: it can debit the FoxReload account balance.
