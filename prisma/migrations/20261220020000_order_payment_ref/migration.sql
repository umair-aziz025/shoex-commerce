-- Customer-supplied transfer reference (slip or transaction id) used to confirm payments.
ALTER TABLE "Order" ADD COLUMN "paymentRef" TEXT NOT NULL DEFAULT '';
