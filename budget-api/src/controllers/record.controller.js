// src/controllers/record.controller.js
// Record oluştur/güncelle/sil işlemleri ve ilgili Wallet.balance güncellemesi
// TEK bir veritabanı transaction'ı içinde yapılır (ya hepsi ya hiçbiri).
const prisma = require("../prismaClient");
const { AppError } = require("../utils/errors");
const { getUserId, round2 } = require("../utils/helpers");
const { monthRange, yearRange } = require("../utils/date");
const serialize = require("../utils/serializers");
const v = require("../utils/validators");

const TYPES = ["income", "expense"];
const include = {
  category: true,
  wallet: { select: { id: true, name: true, type: true } },
};

const effect = (type, amount) => (type === "income" ? amount : -amount);

async function assertWallet(tx, userId, walletId) {
  const w = await tx.wallet.findFirst({ where: { id: walletId, userId } });
  if (!w) throw new AppError(400, "Cüzdan bulunamadı");
}

async function assertCategory(tx, categoryId) {
  const c = await tx.category.findUnique({ where: { id: categoryId } });
  if (!c) throw new AppError(400, "Kategori bulunamadı");
}

async function applyToWallet(tx, walletId, delta) {
  if (!walletId || !delta) return;
  await tx.wallet.update({
    where: { id: walletId },
    data: { balance: { increment: round2(delta) } }, // atomik artır/azalt
  });
}

const out = (r) => (r.wallet ? { ...r } : r);

const getAll = async (req, res) => {
  const userId = getUserId(req);
  const q = req.query;
  const where = { userId };

  const year = v.num(q.year, "year", { integer: true, min: 1970, max: 2200, optional: true });
  const month = v.num(q.month, "month", { integer: true, min: 1, max: 12, optional: true });
  if (month !== undefined) {
    where.date = monthRange(year ?? new Date().getUTCFullYear(), month);
  } else if (year !== undefined) {
    where.date = yearRange(year);
  }

  if (q.type) where.type = v.oneOf(q.type, "type", TYPES);
  if (q.categoryId) where.categoryId = v.id(q.categoryId, "categoryId");
  if (q.walletId) where.walletId = v.id(q.walletId, "walletId");
  if (q.q) where.note = { contains: String(q.q).slice(0, 100) };

  const limit = v.num(q.limit, "limit", { integer: true, min: 1, max: 1000, optional: true });

  const records = await prisma.record.findMany({
    where,
    include,
    orderBy: [{ date: "desc" }, { id: "desc" }],
    ...(limit ? { take: limit } : {}),
  });
  res.json(records.map(out));
};

const getOne = async (req, res) => {
  const record = await prisma.record.findFirst({
    where: { id: v.id(req.params.id), userId: getUserId(req) },
    include,
  });
  if (!record) throw new AppError(404, "Kayıt bulunamadı");
  res.json(record);
};

const create = async (req, res) => {
  const userId = getUserId(req);
  const b = req.body || {};
  const amount = round2(v.num(b.amount, "Tutar", { gt: 0, max: 1e12 }));
  const type = v.oneOf(b.type, "Tür", TYPES);
  const date = v.date(b.date, "Tarih");
  const categoryId = v.id(b.categoryId, "Kategori");
  const walletId = v.isEmpty(b.walletId) ? null : v.id(b.walletId, "Cüzdan");
  const note = v.str(b.note, "Not", { max: 255, optional: true }) ?? null;

  const record = await prisma.$transaction(async (tx) => {
    await assertCategory(tx, categoryId);
    if (walletId) await assertWallet(tx, userId, walletId);

    const created = await tx.record.create({
      data: { amount, type, note, date, categoryId, userId, walletId },
      include,
    });
    await applyToWallet(tx, walletId, effect(type, amount));
    return created;
  });

  res.status(201).json(record);
};

const update = async (req, res) => {
  const userId = getUserId(req);
  const id = v.id(req.params.id);
  const b = req.body || {};

  const record = await prisma.$transaction(async (tx) => {
    const existing = await tx.record.findFirst({ where: { id, userId } });
    if (!existing) throw new AppError(404, "Kayıt bulunamadı");

    const amount =
      b.amount !== undefined
        ? round2(v.num(b.amount, "Tutar", { gt: 0, max: 1e12 }))
        : existing.amount;
    const type = b.type !== undefined ? v.oneOf(b.type, "Tür", TYPES) : existing.type;
    const date = b.date !== undefined ? v.date(b.date, "Tarih") : existing.date;
    const categoryId =
      b.categoryId !== undefined ? v.id(b.categoryId, "Kategori") : existing.categoryId;
    const walletId =
      b.walletId === undefined
        ? existing.walletId
        : v.isEmpty(b.walletId)
        ? null
        : v.id(b.walletId, "Cüzdan");
    const note =
      b.note === undefined ? existing.note : v.str(b.note, "Not", { max: 255, optional: true }) ?? null;

    if (categoryId !== existing.categoryId) await assertCategory(tx, categoryId);
    if (walletId && walletId !== existing.walletId) await assertWallet(tx, userId, walletId);

    // Eski etkiyi geri al, yeni etkiyi uygula
    await applyToWallet(tx, existing.walletId, -effect(existing.type, existing.amount));
    await applyToWallet(tx, walletId, effect(type, amount));

    return tx.record.update({
      where: { id },
      data: { amount, type, note, date, categoryId, walletId },
      include,
    });
  });

  res.json(record);
};

const remove = async (req, res) => {
  const userId = getUserId(req);
  const id = v.id(req.params.id);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.record.findFirst({ where: { id, userId } });
    if (!existing) throw new AppError(404, "Kayıt bulunamadı");
    await applyToWallet(tx, existing.walletId, -effect(existing.type, existing.amount));
    await tx.record.delete({ where: { id } });
  });

  res.json({ message: "Kayıt silindi" });
};

module.exports = { getAll, getOne, create, update, remove };
