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

## Read-only checks

These commands inspect the current checkout or migration metadata; they do not
apply migrations or modify the database. Set `DATABASE_URL` in a protected shell
without printing it, and confirm the operator has authorization to inspect that
database before running the migration-status command.

```bash
git status --short
git rev-parse HEAD
pnpm --dir apps/api exec prisma migrate status --schema ../../prisma/schema.prisma
```

`migrate status` does not compare the full live schema with the baseline and does
not replace a schema review. CI's fresh-database schema parity check is not proof
that an existing production database matches the baseline.

## Backup and restore evidence

A backup is sensitive production data. Follow the private, encrypted destination
and `pg_dump` instructions in [production-readiness.md](production-readiness.md).
`pg_restore --list` checks that an archive can be read, not that it can be
restored. A real restore rehearsal must target a separately provisioned,
disposable database and be approved and verified by the database owner. Do not
run a restore against production as a test.

## Fresh database

The following is a schema-changing operation, **not** a read-only readiness
check. Only for a confirmed, empty, new database, after an explicit approved
deployment procedure:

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

Both `migrate resolve` and `migrate deploy` change migration metadata or schema.
They are approval-only rollout operations, not safe preflight commands. No
migration, database, or VPS operation was performed to prepare this checklist.

## Checkout and fulfillment remain disabled

Keep both `PALLY_CHECKOUT_ENABLED=false` and
`NEXT_PUBLIC_CHECKOUT_ENABLED=false` until Pally moderation, callback
configuration, supplier order/payment reconciliation, encryption-key handling,
and the operational worker schedule have been separately reviewed and approved.
Never invoke the internal fulfillment endpoint as part of a migration or
deployment check: it can debit the FoxReload account balance.
