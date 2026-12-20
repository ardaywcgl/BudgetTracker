// src/controllers/auth.controller.js
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../prismaClient");
const { JWT_SECRET } = require("../config");
const { AppError } = require("../utils/errors");
const v = require("../utils/validators");

const register = async (req, res) => {
  const email = v.email(req.body?.email);
  const password = v.str(req.body?.password, "Şifre", { min: 8, max: 72 });

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError(409, "Bu email zaten kayıtlı");

  const user = await prisma.user.create({
    data: { email, password: await bcrypt.hash(password, 10) },
  });
  res.status(201).json({ id: user.id, email: user.email });
};

const login = async (req, res) => {
  const email = v.email(req.body?.email);
  const password = v.str(req.body?.password, "Şifre", { max: 72 });

  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user && (await bcrypt.compare(password, user.password));
  if (!ok) throw new AppError(401, "Email veya şifre hatalı");

  const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: { id: user.id, email: user.email } });
};

module.exports = { register, login };
