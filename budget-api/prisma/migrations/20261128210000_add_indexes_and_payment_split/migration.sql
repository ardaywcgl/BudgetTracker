-- AlterTable
ALTER TABLE "DebtPayment" ADD COLUMN "interestPart" DECIMAL;
ALTER TABLE "DebtPayment" ADD COLUMN "principalPart" DECIMAL;

-- CreateIndex
CREATE INDEX "Record_userId_date_idx" ON "Record"("userId", "date");
CREATE INDEX "Record_walletId_idx" ON "Record"("walletId");
CREATE INDEX "Record_categoryId_idx" ON "Record"("categoryId");
CREATE INDEX "Wallet_userId_idx" ON "Wallet"("userId");
CREATE INDEX "Debt_userId_idx" ON "Debt"("userId");
CREATE INDEX "DebtPayment_debtId_idx" ON "DebtPayment"("debtId");
