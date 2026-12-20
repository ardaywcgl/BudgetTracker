// prisma/seed.js — varsayılan kategoriler + gerçekçi verili demo hesabı.
// Çalıştır: npm run seed   (tekrar çalıştırılabilir: demo hesabı her seferinde sıfırdan kurulur)
//
// Demo hesabı: demo@budgettracker.app / demo12345
// - Bugünden geriye 6 aylık gelir/gider (gelecek tarihli kayıt üretilmez)
// - 3 cüzdan; bakiyeler = açılış bakiyesi + işlemlerin etkisi − borç ödemeleri (API kurallarıyla aynı)
// - 3 borç; ödemelerin faiz/anapara ayrımı gerçek ödeme servisiyle hesaplanır
require("dotenv").config({ quiet: true });
const bcrypt = require("bcryptjs");
const prisma = require("../src/prismaClient");
const { round2 } = require("../src/utils/helpers");
const debtService = require("../src/services/debt.service");

const DEMO_EMAIL = "demo@budgettracker.app";
const DEMO_PASSWORD = "demo12345";
const MONTHS = 6;

const CATEGORIES = ["Maaş", "Ek Gelir", "Market", "Kira", "Faturalar", "Ulaşım", "Sağlık", "Eğlence", "Eğitim", "Diğer"];

// Sabit tohumlu rastgele sayı üreteci: her kurulumda aynı demo verisi
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261221);
const between = (min, max) => round2(min + rand() * (max - min));
const pick = (list) => list[Math.floor(rand() * list.length)];
const utcDate = (y, m, d) => new Date(Date.UTC(y, m, d));

async function ensureCategories() {
  const existing = await prisma.category.findMany();
  const have = new Set(existing.map((c) => c.name.toLocaleLowerCase("tr")));
  const missing = CATEGORIES.filter((n) => !have.has(n.toLocaleLowerCase("tr")));
  if (missing.length) await prisma.category.createMany({ data: missing.map((name) => ({ name })) });
  const all = await prisma.category.findMany();
  return Object.fromEntries(all.map((c) => [c.name, c.id]));
}

async function removeDemoUser() {
  const user = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (!user) return;
  await prisma.$transaction([
    prisma.debtPayment.deleteMany({ where: { debt: { userId: user.id } } }),
    prisma.debt.deleteMany({ where: { userId: user.id } }),
    prisma.record.deleteMany({ where: { userId: user.id } }),
    prisma.wallet.deleteMany({ where: { userId: user.id } }),
    prisma.user.delete({ where: { id: user.id } }),
  ]);
}

/** Bugünden geriye MONTHS aylık işlem listesi (cüzdan anahtarı: bank | cash | card) */
function buildRecords(today, cashOpening) {
  const rows = [];
  let cash = cashOpening;
  const add = (date, type, category, amount, wallet, note) => {
    if (date > today) return; // gelecek tarihli kayıt yok
    const value = round2(amount);
    // nakit eksiye düşemez: yetmiyorsa harcama bankadan yapılır
    if (wallet === "cash" && type === "expense") {
      if (cash - value < 300) wallet = "bank";
      else cash -= value;
    }
    rows.push({ date, type, category, amount: value, wallet, note });
  };
  // kart son ~5 haftadır kullanılıyor (önceki ekstreler ödenmiş kabul edilir)
  const cardFrom = new Date(today.getTime() - 35 * 86400000);
  const spendWallet = (date) => (date >= cardFrom && rand() < 0.55 ? "card" : rand() < 0.2 ? "cash" : "bank");

  for (let i = MONTHS - 1; i >= 0; i--) {
    const base = utcDate(today.getUTCFullYear(), today.getUTCMonth() - i, 1);
    const y = base.getUTCFullYear();
    const m = base.getUTCMonth();
    const d = (day) => utcDate(y, m, day);
    const winter = [11, 0, 1, 2].includes(m);

    add(d(1), "income", "Maaş", 46500, "bank", "Maaş — Ekin Yazılım A.Ş.");
    if (rand() < 0.6) add(d(Math.floor(between(10, 25))), "income", "Ek Gelir", between(4500, 12500), "bank", pick(["Serbest proje ödemesi", "Web sitesi geliştirme işi", "Danışmanlık faturası"]));

    add(d(3), "expense", "Kira", 18500, "bank", "Ev kirası");
    add(d(1), "expense", "Kira", 1250, "bank", "Site aidatı");
    add(d(8), "expense", "Faturalar", between(520, 980), "bank", "Elektrik faturası — CK Boğaziçi");
    add(d(9), "expense", "Faturalar", winter ? between(1900, 3100) : between(280, 620), "bank", "Doğalgaz faturası — İGDAŞ");
    add(d(12), "expense", "Faturalar", 449.9, "bank", "Fiber internet");
    add(d(14), "expense", "Faturalar", 329, "bank", "Cep telefonu faturası");
    add(d(17), "expense", "Faturalar", between(210, 340), "bank", "Su faturası — İSKİ");

    const markets = ["Migros", "A101", "BİM", "Şok", "CarrefourSA", "Semt pazarı", "Macrocenter"];
    for (let k = 0; k < 7; k++) {
      const date = d(Math.min(28, 2 + k * 4 + Math.floor(rand() * 3)));
      const shop = pick(markets);
      add(date, "expense", "Market", shop === "Semt pazarı" ? between(260, 650) : between(380, 2100), spendWallet(date), shop === "Semt pazarı" ? "Semt pazarı" : `${shop} alışverişi`);
    }

    add(d(2), "expense", "Ulaşım", between(400, 600), "cash", "İstanbulkart dolum");
    add(d(16), "expense", "Ulaşım", between(400, 600), "cash", "İstanbulkart dolum");
    const fuel = d(Math.floor(between(5, 26)));
    add(fuel, "expense", "Ulaşım", between(1600, 2400), spendWallet(fuel), "Akaryakıt — Opet");

    add(d(5), "expense", "Eğlence", 229.99, "bank", "Netflix aboneliği");
    add(d(11), "expense", "Eğlence", 59.99, "bank", "Spotify aboneliği");
    for (let k = 0; k < 2; k++) {
      const date = d(Math.floor(between(6, 27)));
      add(date, "expense", "Eğlence", between(650, 2400), spendWallet(date), pick(["Akşam yemeği", "Sinema", "Konser bileti", "Kahvaltı — Kadıköy", "Arkadaşlarla yemek"]));
    }

    if (rand() < 0.5) {
      const date = d(Math.floor(between(4, 26)));
      add(date, "expense", "Sağlık", between(180, 950), spendWallet(date), pick(["Eczane", "Diş kontrolü", "Göz muayenesi"]));
    }
    if (rand() < 0.35) add(d(Math.floor(between(4, 26))), "expense", "Eğitim", between(299, 1450), "bank", pick(["Online kurs", "Kitap siparişi", "İngilizce kursu taksiti"]));
    if (rand() < 0.4) {
      const date = d(Math.floor(between(4, 26)));
      add(date, "expense", "Diğer", between(350, 1800), spendWallet(date), pick(["Doğum günü hediyesi", "Kuru temizleme", "Ev eşyası", "Bağış"]));
    }
  }
  return rows.sort((a, b) => a.date - b.date);
}

/** Borç ve ödemeleri; ödeme dağılımı gerçek applyPayment servisiyle hesaplanır */
function buildDebts(today) {
  const monthsAgo = (n, day) => utcDate(today.getUTCFullYear(), today.getUTCMonth() - n, day);
  const defs = [
    { name: "İhtiyaç kredisi", type: "loan", principal: 60000, interestRate: 0.0349, termMonths: 24, createdAt: monthsAgo(5, 10), payEvery: 15, months: 5, wallet: "bank" },
    { name: "Axess kart borcu", type: "credit_card", principal: 14250, interestRate: 0.0425, minPaymentRate: 0.4, createdAt: monthsAgo(2, 20), payEvery: 26, months: 2, fixed: 3000, wallet: "bank" },
    { name: "Telefon taksitleri", type: "loan", principal: 9000, interestRate: 0, termMonths: 6, createdAt: monthsAgo(6, 20), payEvery: 20, months: 6, wallet: "bank" },
  ];

  return defs.map((def) => {
    let balance = def.principal;
    const installment = def.type === "loan" ? debtService.loanInstallment(def.principal, def.interestRate, def.termMonths) : def.fixed;
    const payments = [];
    for (let k = def.months - 1; k >= 0 && balance > 0; k--) {
      const paidAt = monthsAgo(k, def.payEvery);
      if (paidAt > today) continue;
      const calc = debtService.applyPayment({ type: def.type, balance, monthlyRate: def.interestRate, amount: installment });
      payments.push({ amount: calc.paid, interestPart: calc.interestPart, principalPart: calc.principalPart, paidAt });
      balance = calc.newBalance;
    }
    return { ...def, currentBalance: balance, payments };
  });
}

async function seedDemo(categoryIds) {
  await removeDemoUser();
  const today = new Date();
  today.setUTCHours(23, 59, 59, 0);

  const user = await prisma.user.create({
    data: { email: DEMO_EMAIL, password: await bcrypt.hash(DEMO_PASSWORD, 10) },
  });

  // açılış bakiyeleri (6 ay önceki durum)
  const wallets = {
    bank: { name: "Ziraat Bankası Vadesiz", type: "bank_account", balance: 28000 },
    cash: { name: "Nakit", type: "cash", balance: 9500 },
    card: { name: "Bonus Kart", type: "credit_card", balance: 0 },
  };

  const records = buildRecords(today, wallets.cash.balance);
  const debts = buildDebts(today);

  for (const r of records) wallets[r.wallet].balance += r.type === "income" ? r.amount : -r.amount;
  for (const d of debts) for (const p of d.payments) wallets[d.wallet].balance -= p.amount;

  const walletIds = {};
  for (const [key, w] of Object.entries(wallets)) {
    const created = await prisma.wallet.create({ data: { userId: user.id, name: w.name, type: w.type, balance: round2(w.balance) } });
    walletIds[key] = created.id;
  }

  await prisma.record.createMany({
    data: records.map((r) => ({
      userId: user.id,
      type: r.type,
      amount: r.amount,
      date: r.date,
      note: r.note,
      categoryId: categoryIds[r.category],
      walletId: walletIds[r.wallet],
    })),
  });

  for (const d of debts) {
    await prisma.debt.create({
      data: {
        userId: user.id,
        name: d.name,
        type: d.type,
        principal: d.principal,
        interestRate: d.interestRate,
        termMonths: d.termMonths ?? null,
        minPaymentRate: d.minPaymentRate ?? null,
        currentBalance: d.currentBalance,
        walletId: walletIds[d.wallet],
        createdAt: d.createdAt,
        payments: { create: d.payments },
      },
    });
  }

  return { records: records.length, wallets: Object.values(wallets), debts };
}

(async () => {
  const categoryIds = await ensureCategories();
  const result = await seedDemo(categoryIds);
  console.log(`Kategoriler hazır (${Object.keys(categoryIds).length}).`);
  console.log(`Demo hesabı oluşturuldu: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  ${result.records} işlem, ${result.wallets.length} cüzdan, ${result.debts.length} borç`);
  for (const w of result.wallets) console.log(`  ${w.name.padEnd(24)} ${round2(w.balance).toFixed(2)}`);
})()
  .catch((err) => {
    console.error("Seed başarısız:", err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
