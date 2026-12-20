// src/utils/serializers.js
// Prisma Decimal alanları JSON'da string döner; istemciye sayı olarak ver.
const { toNumber } = require("./helpers");

const wallet = (w) => (w ? { ...w, balance: Number(w.balance) } : w);

const payment = (p) => ({
  ...p,
  amount: Number(p.amount),
  interestPart: toNumber(p.interestPart),
  principalPart: toNumber(p.principalPart),
});

const debt = (d) => ({
  ...d,
  principal: Number(d.principal),
  interestRate: Number(d.interestRate),
  minPaymentRate: toNumber(d.minPaymentRate),
  currentBalance: Number(d.currentBalance),
  ...(d.payments ? { payments: d.payments.map(payment) } : {}),
});

module.exports = { wallet, debt, payment };
