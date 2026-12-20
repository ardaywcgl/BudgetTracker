const test = require("node:test");
const assert = require("node:assert/strict");
const s = require("../src/services/debt.service");

test("loan: sıfır faizde taksit eşit bölünür", () => {
  const r = s.simulateLoan({ principal: 1200, interestRate: 0, termMonths: 12 });
  assert.equal(r.monthlyPayment, 100);
  assert.equal(r.months, 12);
  assert.equal(r.totalInterest, 0);
  assert.equal(r.remainingBalance, 0);
});

test("loan: faizli kredi vade içinde kapanır, kalan 0", () => {
  const r = s.simulateLoan({ principal: 10000, interestRate: 0.03, termMonths: 12 });
  assert.ok(r.payoffPossible);
  assert.ok(r.months <= 12);
  assert.equal(r.remainingBalance, 0);
  assert.ok(Math.abs(r.monthlyPayment - 1004.62) < 0.02);
});

test("kredi kartı: ödeme faizi karşılamıyorsa kapanmaz", () => {
  const r = s.simulateCreditCard({ balance: 10000, monthlyInterestRate: 0.05, monthlyPayment: 400 });
  assert.equal(r.payoffPossible, false);
  assert.ok(r.minimumRequiredPayment > 500);
});

test("kredi kartı: kuruş hassasiyeti ve son ay kısmi ödeme", () => {
  const r = s.simulateCreditCard({ balance: 1000.55, monthlyInterestRate: 0.02, monthlyPayment: 600 });
  assert.equal(r.months, 2);
  assert.equal(r.remainingBalance, 0);
  assert.ok(r.history[1].payment < 600);
});

test("applyPayment: kredi ödemesi önce faizi karşılar", () => {
  const r = s.applyPayment({ type: "loan", balance: 1000, monthlyRate: 0.03, amount: 100 });
  assert.deepEqual(r, { paid: 100, interestPart: 30, principalPart: 70, newBalance: 930 });
});

test("applyPayment: fazla ödeme bakiyeyle sınırlanır", () => {
  const card = s.applyPayment({ type: "credit_card", balance: 50, monthlyRate: 0.05, amount: 80 });
  assert.equal(card.paid, 50);
  assert.equal(card.newBalance, 0);
  const loan = s.applyPayment({ type: "loan", balance: 100, monthlyRate: 0.1, amount: 500 });
  assert.equal(loan.paid, 110);
  assert.equal(loan.newBalance, 0);
});
