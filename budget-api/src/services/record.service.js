// src/services/record.service.js
// Record <-> Wallet.balance senkronizasyonu. Tüm yazma işlemleri tek bir
// prisma.$transaction içinde yapılır: ya hem kayıt hem bakiye değişir, ya da hiçbiri.
const prisma = require("../prismaClient");
const { AppError } = require("../utils/errors");
const { applyWalletDelta } = require("./wallet.service");

const INCLUDE = {
  category: { select: { id: true, name: true } },
  wallet: { select: { id: true, name: true, type: true } },
};

/** income -> +tutar, expense -> -tutar */
function balanceEffect(type, amount) {
  return type === "income" ? amount : -amount;
}

async function assertCategory(tx, userId, categoryId) {
  const c = await tx.category.findFirst({ where: { id: categoryId, userId } });
  if (!c) throw new AppError(404, "Kategori bulunamadı");
}

async function createRecord(userId, data) {
  return prisma.$transaction(async (tx) => {
    await assertCategory(tx, userId, data.categoryId);
    if (data.walletId) {
      await applyWalletDelta(tx, userId, data.walletId, balanceEffect(data.type, data.amount));
    }
    return tx.record.create({ data: { ...data, userId }, include: INCLUDE });
  });
}

async function updateRecord(userId, recordId, patch) {
  return prisma.$transaction(async (tx) => {
    const old = await tx.record.findFirst({ where: { id: recordId, userId } });
    if (!old) throw new AppError(404, "Kayıt bulunamadı");

    const next = { ...old, ...patch };
    if (patch.categoryId !== undefined) await assertCategory(tx, userId, next.categoryId);

    // Cüzdan başına net delta: eski etkiyi geri al, yeni etkiyi uygula.
    const deltas = new Map();
    const add = (walletId, d) => deltas.set(walletId, (deltas.get(walletId) || 0) + d);
    if (old.walletId) add(old.walletId, -balanceEffect(old.type, old.amount));
    if (next.walletId) add(next.walletId, balanceEffect(next.type, next.amount));
    for (const [walletId, delta] of deltas) {
      await applyWalletDelta(tx, userId, walletId, Math.round(delta * 100) / 100);
    }

    return tx.record.update({ where: { id: recordId }, data: patch, include: INCLUDE });
  });
}

async function deleteRecord(userId, recordId) {
  return prisma.$transaction(async (tx) => {
    const old = await tx.record.findFirst({ where: { id: recordId, userId } });
    if (!old) throw new AppError(404, "Kayıt bulunamadı");
    if (old.walletId) {
      await applyWalletDelta(tx, userId, old.walletId, -balanceEffect(old.type, old.amount));
    }
    await tx.record.delete({ where: { id: recordId } });
    return old;
  });
}

module.exports = { createRecord, updateRecord, deleteRecord, balanceEffect, INCLUDE };
