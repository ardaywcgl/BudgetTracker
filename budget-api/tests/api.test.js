// tests/api.test.js — uçtan uca akış (ayrı bir SQLite test veritabanı kullanır)
const path = require("node:path");
const { execSync } = require("node:child_process");
const fs = require("node:fs");

process.env.JWT_SECRET = "test_secret_value_1234567890";
process.env.DATABASE_URL = "file:./test.db";
const dbFile = path.join(__dirname, "..", "prisma", "test.db");
if (fs.existsSync(dbFile)) fs.rmSync(dbFile);
execSync("npx prisma migrate deploy", { cwd: path.join(__dirname, ".."), stdio: "pipe", env: process.env });

const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("../src/app");
const prisma = require("../src/prismaClient");

let server, base, token, catId;

async function api(method, url, body, auth = true) {
  const res = await fetch(base + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(auth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

// GET /api/wallets listesinden tek cüzdanın bakiyesi
const bal = async (id) => (await api("GET", "/api/wallets")).body.find((w) => w.id === id).balance;

test.before(async () => {
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(async () => {
  server.close();
  await prisma.$disconnect();
});

test("auth + yetkisiz erişim + doğrulama", async () => {
  assert.equal((await api("GET", "/api/wallets", null, false)).status, 401);
  assert.equal((await api("POST", "/auth/register", { email: "a@b.co", password: "short" }, false)).status, 400);
  assert.equal((await api("POST", "/auth/register", { email: "gecersiz", password: "password123" }, false)).status, 400);
  const reg = await api("POST", "/auth/register", { email: "a@b.co", password: "password123" }, false);
  assert.equal(reg.status, 201);
  assert.equal(reg.body.password, undefined); // şifre hash'i asla dönmez
  assert.equal((await api("POST", "/auth/register", { email: "a@b.co", password: "password123" }, false)).status, 409);
  assert.equal((await api("POST", "/auth/login", { email: "a@b.co", password: "wrongpass1" }, false)).status, 401);
  const login = await api("POST", "/auth/login", { email: "a@b.co", password: "password123" }, false);
  assert.equal(login.status, 200);
  assert.equal(login.body.user.email, "a@b.co");
  token = login.body.token;

  const bogus = await fetch(base + "/api/wallets", { headers: { Authorization: "Bearer x.y.z" } });
  assert.equal(bogus.status, 401);

  const cat = await api("POST", "/api/categories", { name: "Market" });
  assert.equal(cat.status, 201);
  catId = cat.body.id;
  assert.equal((await api("POST", "/api/categories", { name: "market" })).status, 409); // büyük/küçük harf duyarsız
});

test("kayıt <-> cüzdan bakiyesi senkronizasyonu", async () => {
  const w1 = (await api("POST", "/api/wallets", { name: "Nakit", type: "cash", balance: 1000 })).body;
  await api("POST", "/api/wallets", { name: "Banka", type: "bank_account" });

  // doğrulama
  const add = (b) => api("POST", "/api/records", { type: "expense", amount: 10, date: "2026-03-10", categoryId: catId, ...b });
  assert.equal((await add({ amount: 0 })).status, 400);
  assert.equal((await add({ amount: -5 })).status, 400);
  assert.equal((await add({ type: "foo" })).status, 400);
  assert.equal((await add({ date: "2026-02-30" })).status, 400);
  assert.equal((await add({ date: "yarin" })).status, 400);
  assert.equal((await add({ categoryId: 99999 })).status, 400);
  assert.equal((await api("GET", "/api/records/abc")).status, 400);
  assert.equal((await api("GET", "/api/records/99999")).status, 404);
  assert.equal(await bal(w1.id), 1000);

  // ekle
  const rec = (await add({ amount: 250.5, walletId: w1.id })).body;
  assert.equal(await bal(w1.id), 749.5);
  await add({ type: "income", amount: 100, walletId: w1.id });
  assert.equal(await bal(w1.id), 849.5);

  // tutar güncelle
  await api("PUT", `/api/records/${rec.id}`, { amount: 100 });
  assert.equal(await bal(w1.id), 1000); // 1000 - 100 + 100
});

test("kayıt güncelleme: cüzdan/tip değişimi ve silme bakiyeyi tutarlı tutar", async () => {
  const [w1, w2] = (await api("GET", "/api/wallets")).body;
  const start1 = await bal(w1.id);

  const r = (await api("POST", "/api/records", { type: "expense", amount: 40, date: "2026-03-11", categoryId: catId, walletId: w1.id })).body;
  assert.equal(await bal(w1.id), start1 - 40);

  // cüzdan taşı
  await api("PUT", `/api/records/${r.id}`, { walletId: w2.id });
  assert.equal(await bal(w1.id), start1);
  assert.equal(await bal(w2.id), -40);

  // tipi gelire çevir: -40 geri alınır, +40 uygulanır
  await api("PUT", `/api/records/${r.id}`, { type: "income" });
  assert.equal(await bal(w2.id), 40);

  // cüzdansız yap
  await api("PUT", `/api/records/${r.id}`, { walletId: null });
  assert.equal(await bal(w2.id), 0);

  // tekrar bağla ve sil
  await api("PUT", `/api/records/${r.id}`, { walletId: w2.id });
  assert.equal(await bal(w2.id), 40);
  assert.equal((await api("DELETE", `/api/records/${r.id}`)).status, 200);
  assert.equal(await bal(w2.id), 0);
  assert.equal((await api("DELETE", `/api/records/${r.id}`)).status, 404);

  // başarısız güncelleme (olmayan cüzdan) hiçbir şeyi değiştirmez
  const r2 = (await api("POST", "/api/records", { type: "expense", amount: 5, date: "2026-03-12", categoryId: catId, walletId: w1.id })).body;
  const before = await bal(w1.id);
  assert.equal((await api("PUT", `/api/records/${r2.id}`, { walletId: 99999, amount: 500 })).status, 400);
  assert.equal(await bal(w1.id), before);
  assert.equal((await api("GET", `/api/records/${r2.id}`)).body.amount, 5);

  // filtreler
  const march = (await api("GET", "/api/records?year=2026&month=3&type=expense")).body;
  assert.ok(march.length > 0 && march.every((x) => x.type === "expense"));
  assert.ok((await api("GET", `/api/records?walletId=${w1.id}`)).body.every((x) => x.walletId === w1.id));
  assert.equal((await api("GET", "/api/records?limit=1")).body.length, 1);
});

test("borç ödemesi: sınırlar, atomiklik ve cüzdan ilişkisi", async () => {
  const w = (await api("POST", "/api/wallets", { name: "Maaş hesabı", type: "bank_account", balance: 500 })).body;
  assert.equal((await api("POST", "/api/debts", { name: "x", type: "loan", principal: 1000, interestRate: 0.02 })).status, 400); // vade yok
  const d = (await api("POST", "/api/debts", { name: "İhtiyaç", type: "loan", principal: 1000, interestRate: 0, termMonths: 10, walletId: w.id })).body;
  assert.equal(d.currentBalance, 1000);

  assert.equal((await api("POST", `/api/debts/${d.id}/payments`, { amount: 0 })).status, 400);
  assert.equal((await api("POST", `/api/debts/${d.id}/payments`, { amount: -1 })).status, 400);

  const p = await api("POST", `/api/debts/${d.id}/payments`, { amount: 300 });
  assert.equal(p.status, 201);
  assert.equal(p.body.debt.currentBalance, 700);
  assert.equal(await bal(w.id), 200); // ödeme bağlı cüzdandan düşer

  const sim = await api("POST", `/api/debts/${d.id}/simulate`, {});
  assert.equal(sim.status, 200);
  assert.equal(sim.body.payoffPossible, true);

  // fazla ödeme kalan borçla sınırlanır
  const last = await api("POST", `/api/debts/${d.id}/payments`, { amount: 900 });
  assert.equal(last.status, 201);
  assert.equal(last.body.capped, true);
  assert.equal(last.body.newBalance, 0);
  assert.equal(await bal(w.id), -500);

  const closed = (await api("GET", `/api/debts/${d.id}`)).body;
  assert.equal(closed.currentBalance, 0);
  assert.equal(closed.payments.length, 2);
  assert.equal((await api("POST", `/api/debts/${d.id}/payments`, { amount: 1 })).status, 409);

  assert.equal((await api("DELETE", `/api/debts/${d.id}`)).status, 200);
  assert.equal((await api("GET", `/api/debts/${d.id}`)).status, 404);
});

test("aylık özet ve kullanıcı izolasyonu", async () => {
  await api("POST", "/api/records", { type: "income", amount: 5000, date: "2026-07-01", categoryId: catId });
  await api("POST", "/api/records", { type: "expense", amount: 1250.75, date: "2026-07-31", categoryId: catId });
  await api("POST", "/api/records", { type: "expense", amount: 99, date: "2026-08-01", categoryId: catId });

  const s = (await api("GET", "/api/summary/monthly?year=2026&month=7")).body;
  assert.equal(s.totalIncome, 5000);
  assert.equal(s.totalExpense, 1250.75);
  assert.equal(s.balance, 3749.25);
  assert.equal(s.recordCount, 2);
  assert.equal(s.byCategory.length, 1);
  assert.equal((await api("GET", "/api/summary/monthly?month=13")).status, 400);

  // başka kullanıcı verileri göremez ve değiştiremez
  await api("POST", "/auth/register", { email: "other@b.co", password: "password123" }, false);
  const t2 = (await api("POST", "/auth/login", { email: "other@b.co", password: "password123" }, false)).body.token;
  const mine = token;
  const myWallet = (await api("GET", "/api/wallets")).body[0];
  const myRecord = (await api("GET", "/api/records?limit=1")).body[0];
  token = t2;
  assert.equal((await api("GET", "/api/records")).body.length, 0);
  assert.equal((await api("GET", "/api/wallets")).body.length, 0);
  assert.equal((await api("GET", "/api/summary/monthly?year=2026&month=7")).body.totalIncome, 0);
  assert.equal((await api("GET", `/api/records/${myRecord.id}`)).status, 404);
  assert.equal((await api("DELETE", `/api/wallets/${myWallet.id}`)).status, 404);
  assert.equal((await api("PUT", `/api/records/${myRecord.id}`, { amount: 1 })).status, 404);
  token = mine;
});
