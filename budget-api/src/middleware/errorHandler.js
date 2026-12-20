// src/middleware/errorHandler.js
const { AppError } = require("../utils/errors");
const { NODE_ENV } = require("../config");

function notFound(req, res, next) {
  next(new AppError(404, `Endpoint bulunamadı: ${req.method} ${req.originalUrl}`));
}

// Merkezi hata yönetimi: tüm hatalar { error, details? } formatında döner.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;

  if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Geçersiz JSON gövdesi";
  } else if (err.code === "P2025") {
    status = 404;
    message = "Kayıt bulunamadı";
  } else if (err.code === "P2002") {
    status = 409;
    message = "Bu kayıt zaten mevcut";
  } else if (err.code === "P2003") {
    status = 400;
    message = "İlişkili kayıt bulunamadı veya kayıt başka verilerle ilişkili";
  }

  if (status >= 500) {
    console.error(err);
    message = "Beklenmeyen bir sunucu hatası oluştu";
  }

  const body = { error: message };
  if (err.details) body.details = err.details;
  if (NODE_ENV !== "production" && status >= 500) body.debug = err.message;

  res.status(status).json(body);
}

module.exports = { notFound, errorHandler };
