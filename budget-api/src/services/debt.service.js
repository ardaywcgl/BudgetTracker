// src/services/debt.service.js  (CommonJS)
// Tüm hesaplamalar kuruş (2 ondalık) hassasiyetinde yapılır.
const { round2 } = require("../utils/helpers");

/**
 * Genel geri ödeme simülasyonu: her ay sabit ödeme, aylık faiz bakiyeye işler.
 * Ödeme faizi karşılamıyorsa borç hiç kapanmaz → payoffPossible:false döner.
 */
function simulatePayoff({ balance, monthlyRate, monthlyPayment, maxMonths = 600 }) {
  let bal = round2(balance);
  const rate = Number(monthlyRate) || 0;
  const payment = round2(monthlyPayment);

  const empty = {
    payoffPossible: true,
    months: 0,
    monthlyPayment: payment,
    totalPaid: 0,
    totalInterest: 0,
    remainingBalance: bal,
    history: [],
  };
  if (bal <= 0) return { ...empty, remainingBalance: 0 };

  const firstInterest = round2(bal * rate);
  if (payment <= 0 || (rate > 0 && payment <= firstInterest)) {
    return {
      ...empty,
      payoffPossible: false,
      minimumRequiredPayment: round2(firstInterest + 0.01),
    };
  }

  let month = 0;
  let totalPaid = 0;
  let totalInterest = 0;
  const history = [];

  while (bal > 0 && month < maxMonths) {
    month++;
    const interest = round2(bal * rate);
    const owed = round2(bal + interest);
    const paid = Math.min(payment, owed);
    bal = round2(owed - paid);
    totalPaid = round2(totalPaid + paid);
    totalInterest = round2(totalInterest + interest);
    history.push({
      month,
      interest,
      principal: round2(paid - interest),
      payment: paid,
      remainingBalance: bal,
    });
  }

  return {
    payoffPossible: bal <= 0,
    months: month,
    monthlyPayment: payment,
    totalPaid,
    totalInterest,
    remainingBalance: bal,
    history,
  };
}

/** Annuity formülü ile taksit (kuruşa YUKARI yuvarlanır → vade içinde kapanır) */
function loanInstallment(principal, monthlyRate, months) {
  if (months <= 0) throw new Error("Vade 0'dan büyük olmalı");
  const raw =
    monthlyRate > 0
      ? (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months))
      : principal / months;
  return Math.ceil(raw * 100 - 1e-9) / 100;
}

/** Sabit taksitli kredi. monthlyPayment verilirse özel ödeme planı simüle edilir. */
function simulateLoan({ principal, interestRate, termMonths, monthlyPayment }) {
  const payment = monthlyPayment
    ? round2(monthlyPayment)
    : loanInstallment(round2(principal), Number(interestRate) || 0, termMonths);
  return simulatePayoff({
    balance: principal,
    monthlyRate: interestRate,
    monthlyPayment: payment,
  });
}

/** Kredi kartı: ödeme verilmezse asgari ödeme oranı kullanılır. */
function simulateCreditCard({ balance, monthlyInterestRate, monthlyPayment, minPaymentRate }) {
  const payment = monthlyPayment
    ? round2(monthlyPayment)
    : round2(round2(balance) * (Number(minPaymentRate) || 0.2));
  return simulatePayoff({ balance, monthlyRate: monthlyInterestRate, monthlyPayment: payment });
}

/**
 * Gerçek ödeme uygulaması.
 *  - loan: ödeme önce o ayın faizini karşılar, kalanı anaparayı düşer.
 *  - credit_card: ekstre bakiyesi doğrudan düşer (faiz ayrıca eklenmez).
 *  - Fazla ödeme borç tutarıyla sınırlanır (bakiye asla negatif olmaz).
 */
function applyPayment({ type, balance, monthlyRate, amount }) {
  const bal = round2(balance);
  const amt = round2(amount);

  if (type === "loan") {
    const interest = round2(bal * (Number(monthlyRate) || 0));
    const paid = Math.min(amt, round2(bal + interest));
    const principalPart = Math.min(round2(Math.max(0, paid - interest)), bal);
    return {
      paid,
      interestPart: round2(paid - principalPart),
      principalPart,
      newBalance: round2(bal - principalPart),
    };
  }

  const paid = Math.min(amt, bal);
  return { paid, interestPart: 0, principalPart: paid, newBalance: round2(bal - paid) };
}

module.exports = {
  simulatePayoff,
  simulateLoan,
  simulateCreditCard,
  loanInstallment,
  applyPayment,
};
