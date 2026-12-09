CREATE TABLE "PaymentProviderSettings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "pallyEnabled" BOOLEAN NOT NULL DEFAULT false,
  "enotEnabled" BOOLEAN NOT NULL DEFAULT false,
  "updatedByEmail" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaymentProviderSettings_pkey" PRIMARY KEY ("id")
);
