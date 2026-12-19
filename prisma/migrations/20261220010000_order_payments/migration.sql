-- Adds the payment method and payment state recorded with each order.
-- Existing rows keep the defaults: cash on delivery, not yet paid.
ALTER TABLE "Order" ADD COLUMN "paymentMethod" TEXT NOT NULL DEFAULT 'COD';
ALTER TABLE "Order" ADD COLUMN "paymentStatus" TEXT NOT NULL DEFAULT 'Unpaid';
CREATE INDEX "Order_paymentStatus_idx" ON "Order"("paymentStatus");
