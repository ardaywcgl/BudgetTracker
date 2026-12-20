// src/middleware/auth.js
const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../config");
const { AppError } = require("../utils/errors");

module.exports = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header) return next(new AppError(401, "Oturum açmanız gerekiyor"));

  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    return next(new AppError(401, "Geçersiz Authorization formatı. 'Bearer <token>' olmalı"));
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { userId: payload.userId, id: payload.userId, email: payload.email };
    next();
  } catch {
    next(new AppError(401, "Oturum süresi dolmuş veya geçersiz. Lütfen tekrar giriş yapın"));
  }
};
