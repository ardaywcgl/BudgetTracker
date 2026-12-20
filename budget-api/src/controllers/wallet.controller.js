// src/controllers/wallet.controller.js
const prisma = require("../prismaClient");
const { AppError } = require("../utils/errors");
const { getUserId, round2 } = require("../utils/helpers");
const serialize = require("../utils/serializers");
const v = require("../utils/validators");

const TYPES = ["cash", "bank_account", "credit_card"];

const getWallets = async (req, res) => {
  const wallets = await prisma.wallet.findMany({
    where: { userId: getUserId(req) },
    orderBy: { id: "asc" },
  });
  res.json(wallets.map(serialize.wallet));
};

const createWallet = async (req, res) => {
  const b = req.body || {};
  const wallet = await prisma.wallet.create({
    data: {
      name: v.str(b.name, "Cüzdan adı", { max: 60 }),
      type: v.oneOf(b.type, "Cüzdan türü", TYPES),
      // Kredi kartı cüzdanı negatif bakiyeye sahip olabilir
      balance: round2(v.num(b.balance, "Bakiye", { optional: true, min: -1e12, max: 1e12 }) ?? 0),
      userId: getUserId(req),
    },
  });
  res.status(201).json(serialize.wallet(wallet));
};

const updateWallet = async (req, res) => {
  const userId = getUserId(req);
  const id = v.id(req.params.id);
  const b = req.body || {};

  const existing = await prisma.wallet.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError(404, "Cüzdan bulunamadı");

  const data = {};
  if (b.name !== undefined) data.name = v.str(b.name, "Cüzdan adı", { max: 60 });
  if (b.type !== undefined) data.type = v.oneOf(b.type, "Cüzdan türü", TYPES);
  if (b.balance !== undefined) data.balance = round2(v.num(b.balance, "Bakiye", { min: -1e12, max: 1e12 }));

  const wallet = await prisma.wallet.update({ where: { id }, data });
  res.json(serialize.wallet(wallet));
};

const deleteWallet = async (req, res) => {
  const userId = getUserId(req);
  const id = v.id(req.params.id);

  const existing = await prisma.wallet.findFirst({ where: { id, userId } });
  if (!existing) throw new AppError(404, "Cüzdan bulunamadı");

  // Kayıt/borçlardaki walletId FK'sı SET NULL olduğu için silme güvenlidir.
  await prisma.wallet.delete({ where: { id } });
  res.json({ message: "Cüzdan silindi" });
};

module.exports = { getWallets, createWallet, updateWallet, deleteWallet };
