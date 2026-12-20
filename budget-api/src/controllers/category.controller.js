// src/controllers/category.controller.js
// Kategoriler tüm kullanıcılar için ortak listedir; yazma işlemleri oturum gerektirir.
const prisma = require("../prismaClient");
const { AppError } = require("../utils/errors");
const v = require("../utils/validators");

const getAll = async (req, res) => {
  res.json(await prisma.category.findMany({ orderBy: { name: "asc" } }));
};

async function assertUniqueName(name, exceptId) {
  const all = await prisma.category.findMany();
  const clash = all.find(
    (c) => c.id !== exceptId && c.name.toLocaleLowerCase("tr") === name.toLocaleLowerCase("tr")
  );
  if (clash) throw new AppError(409, "Bu isimde bir kategori zaten var");
}

const create = async (req, res) => {
  const name = v.str(req.body?.name, "Kategori adı", { max: 50 });
  await assertUniqueName(name);
  res.status(201).json(await prisma.category.create({ data: { name } }));
};

const update = async (req, res) => {
  const id = v.id(req.params.id);
  const name = v.str(req.body?.name, "Kategori adı", { max: 50 });
  await assertUniqueName(name, id);
  res.json(await prisma.category.update({ where: { id }, data: { name } }));
};

const remove = async (req, res) => {
  const id = v.id(req.params.id);
  const used = await prisma.record.count({ where: { categoryId: id } });
  if (used > 0) throw new AppError(409, "Bu kategoriye bağlı kayıtlar var, silinemez");
  await prisma.category.delete({ where: { id } });
  res.json({ message: "Kategori silindi" });
};

module.exports = { getAll, create, update, remove };
