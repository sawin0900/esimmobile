ALTER TABLE "Order"
ADD COLUMN "checkoutRequestId" TEXT,
ADD COLUMN "productId" TEXT,
ADD COLUMN "productName" TEXT,
ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1;

CREATE UNIQUE INDEX "Order_checkoutRequestId_key"
ON "Order"("checkoutRequestId");
