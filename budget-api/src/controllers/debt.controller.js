// src/controllers/debt.controller.js
const prisma = require("../prismaClient");
const { AppError } = require("../utils/errors");
const { getUserId, round2 } = require("../utils/helpers");
const serialize = require("../utils/serializers");
const v = require("../utils/validators");
const debtService = require("../services/debt.service");

const TYPES = ["loan", "credit_card"];
const include = { wallet: { select: { id: true, name: true, type: true } } };

async function findOwnedDebt(client, id, userId, extra = {}) {
  const debt = await client.debt.findFirst({ where: { id, userId }, ...extra });
  if (!debt) throw new AppError(404, "Borç bulunamadı");
  return debt;
}

async function assertWallet(client, userId, walletId) {
  const w = await client.wallet.findFirst({ where: { id: walletId, userId } });
  if (!w) throw new AppError(400, "Cüzdan bulunamadı");
}

const getDebts = async (req, res) => {
  const debts = await prisma.debt.findMany({
    where: { userId: getUserId(req) },
    include,
    orderBy: { createdAt: "desc" },
  });
  res.json(debts.map(serialize.debt));
};

const getDebt = async (req, res) => {
  const debt = await findOwnedDebt(prisma, v.id(req.params.id), getUserId(req), {
    include: { ...include, payments: { orderBy: [{ paidAt: "desc" }, { id: "desc" }] } },
  });
  res.json(serialize.debt(debt));
};

const createDebt = async (req, res) => {
  const userId = getUserId(req);
  const b = req.body || {};

  const type = v.oneOf(b.type, "Borç türü", TYPES);
  const principal = round2(v.num(b.principal, "Anapara", { gt: 0, max: 1e12 }));
  // interestRate AYLIK oran, kesir olarak: 0.03 = %3
  const interestRate = v.num(b.interestRate, "Aylık faiz oranı", { min: 0, max: 1, optional: true }) ?? 0;
  const termMonths =
    type === "loan"
      ? v.num(b.termMonths, "Vade (ay)", { integer: true, min: 1, max: 600 })
      : v.num(b.termMonths, "Vade (ay)", { integer: true, min: 1, max: 600, optional: true }) ?? null;
  const minPaymentRate =
    type === "credit_card"
      ? v.num(b.minPaymentRate, "Asgari ödeme oranı", { min: 0, max: 1, optional: true }) ?? null
      : null;
  const currentBalance = round2(v.num(b.currentBalance, "Kalan borç", { min: 0, max: 1e12, optional: true }) ?? principal);
  const walletId = v.isEmpty(b.walletId) ? null : v.id(b.walletId, "Cüzdan");

  if (walletId) await assertWallet(prisma, userId, walletId);

  const debt = await prisma.debt.create({
    data: {
      userId,
      name: v.str(b.name, "Borç adı", { max: 80 }),
      type,
      principal,
      interestRate,
      termMonths,
      minPaymentRate,
      currentBalance,
      walletId,
    },
    include,
  });
  res.status(201).json(serialize.debt(debt));
};

const addDebtPayment = async (req, res) => {
  const userId = getUserId(req);
  const id = v.id(req.params.id);
  const amount = round2(v.num(req.body?.amount, "Ödeme tutarı", { gt: 0, max: 1e12 }));
  const bodyWalletId = v.isEmpty(req.body?.walletId) ? undefined : v.id(req.body.walletId, "Cüzdan");

  const result = await prisma.$transaction(async (tx) => {
    const debt = await findOwnedDebt(tx, id, userId);
    const balance = round2(Number(debt.currentBalance));
    if (balance <= 0) throw new AppError(409, "Bu borç zaten kapanmış");

    const walletId = bodyWalletId ?? debt.walletId;
    if (bodyWalletId) await assertWallet(tx, userId, bodyWalletId);

    const calc = debtService.applyPayment({
      type: debt.type,
      balance,
      monthlyRate: Number(debt.interestRate),
      amount,
    });
    if (calc.paid <= 0) throw new AppError(400, "Ödeme tutarı geçersiz");

    const payment = await tx.debtPayment.create({
      data: {
        debtId: debt.id,
        amount: calc.paid,
        interestPart: calc.interestPart,
        principalPart: calc.principalPart,
      },
    });

    const updated = await tx.debt.update({
      where: { id: debt.id },
      data: { currentBalance: calc.newBalance },
      include,
    });

    // Ödeme, bağlı cüzdandan düşülür (atomik)
    if (walletId) {
      await tx.wallet.update({
        where: { id: walletId },
        data: { balance: { decrement: calc.paid } },
      });
    }

    return { payment, debt: updated, requested: amount, applied: calc.paid };
  });

  res.status(201).json({
    payment: serialize.payment(result.payment),
    debt: serialize.debt(result.debt),
    newBalance: Number(result.debt.currentBalance),
    capped: result.applied < result.requested,
  });
};

const simulateDebt = async (req, res) => {
  const debt = await findOwnedDebt(prisma, v.id(req.params.id), getUserId(req), {
    include: { payments: { select: { id: true } } },
  });
  const monthlyPayment = v.num(req.body?.monthlyPayment, "Aylık ödeme", { gt: 0, max: 1e12, optional: true });
  const balance = Number(debt.currentBalance);
  const rate = Number(debt.interestRate);

  if (debt.type === "loan") {
    // Kalan vade = toplam vade - yapılmış ödeme sayısı (en az 1)
    const remaining = Math.max(1, (debt.termMonths || 12) - debt.payments.length);
    return res.json({
      type: "loan",
      remainingTerm: remaining,
      ...debtService.simulateLoan({
        principal: balance,
        interestRate: rate,
        termMonths: remaining,
        monthlyPayment,
      }),
    });
  }

  res.json({
    type: "credit_card",
    ...debtService.simulateCreditCard({
      balance,
      monthlyInterestRate: rate,
      monthlyPayment,
      minPaymentRate: debt.minPaymentRate !== null ? Number(debt.minPaymentRate) : undefined,
    }),
  });
};

const deleteDebt = async (req, res) => {
  const userId = getUserId(req);
  const id = v.id(req.params.id);

  await prisma.$transaction(async (tx) => {
    await findOwnedDebt(tx, id, userId); // sahiplik kontrolü
    await tx.debtPayment.deleteMany({ where: { debtId: id } });
    await tx.debt.delete({ where: { id } });
  });

  res.json({ message: "Borç ve ödemeleri silindi" });
};

module.exports = { getDebts, getDebt, createDebt, addDebtPayment, simulateDebt, deleteDebt };
