// src/services/wallet.service.js
const { AppError } = require("../utils/errors");
const { round2 } = require("../utils/helpers");

/**
 * Cüzdan bakiyesini (aktif transaction içinde) delta kadar değiştirir.
 * Cüzdan kullanıcıya ait değilse / yoksa 404 fırlatır.
 * `tx`: prisma.$transaction callback'indeki client.
 */
async function applyWalletDelta(tx, userId, walletId, delta) {
  const wallet = await tx.wallet.findFirst({ where: { id: walletId, userId } });
  if (!wallet) throw new AppError(404, "Cüzdan bulunamadı");
  if (!delta) return wallet;
  return tx.wallet.update({
    where: { id: wallet.id },
    data: { balance: round2(wallet.balance + delta) },
  });
}

module.exports = { applyWalletDelta };
