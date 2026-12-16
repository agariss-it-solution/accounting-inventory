CREATE TYPE "PlanPaymentStatus" AS ENUM ('CREATED', 'CAPTURED', 'FAILED');
CREATE TYPE "PlanRefundStatus" AS ENUM ('PENDING', 'PROCESSED', 'FAILED');

CREATE TABLE "PlanPayment" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "planId" TEXT NOT NULL,
  "payerId" TEXT NOT NULL,
  "razorpayOrderId" TEXT NOT NULL,
  "razorpayPaymentId" TEXT,
  "amountPaise" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "status" "PlanPaymentStatus" NOT NULL DEFAULT 'CREATED',
  "capturedAt" TIMESTAMP(3),
  "failureReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PlanPayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlanRefund" (
  "id" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "razorpayRefundId" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "amountPaise" INTEGER NOT NULL,
  "status" "PlanRefundStatus" NOT NULL DEFAULT 'PENDING',
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PlanRefund_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RazorpayWebhookEvent" (
  "id" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RazorpayWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PlanPayment_razorpayOrderId_key" ON "PlanPayment"("razorpayOrderId");
CREATE UNIQUE INDEX "PlanPayment_razorpayPaymentId_key" ON "PlanPayment"("razorpayPaymentId");
CREATE INDEX "PlanPayment_businessId_createdAt_idx" ON "PlanPayment"("businessId", "createdAt");
CREATE INDEX "PlanPayment_status_createdAt_idx" ON "PlanPayment"("status", "createdAt");
CREATE UNIQUE INDEX "PlanRefund_razorpayRefundId_key" ON "PlanRefund"("razorpayRefundId");
CREATE UNIQUE INDEX "PlanRefund_idempotencyKey_key" ON "PlanRefund"("idempotencyKey");
CREATE INDEX "PlanRefund_paymentId_createdAt_idx" ON "PlanRefund"("paymentId", "createdAt");
CREATE INDEX "PlanRefund_status_createdAt_idx" ON "PlanRefund"("status", "createdAt");
CREATE UNIQUE INDEX "RazorpayWebhookEvent_eventId_key" ON "RazorpayWebhookEvent"("eventId");

ALTER TABLE "PlanPayment" ADD CONSTRAINT "PlanPayment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlanPayment" ADD CONSTRAINT "PlanPayment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlanPayment" ADD CONSTRAINT "PlanPayment_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PlanRefund" ADD CONSTRAINT "PlanRefund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "PlanPayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
