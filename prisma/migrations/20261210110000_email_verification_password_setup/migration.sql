-- The mailbox owner must choose the account password after opening the verification link.
-- Discard any password hash collected before mailbox ownership was proven.
ALTER TABLE "PendingRegistration" DROP COLUMN "passwordHash";
