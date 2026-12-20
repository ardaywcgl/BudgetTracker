// src/config/index.js
require("dotenv").config();

const JWT_SECRET = process.env.JWT_SECRET;

// Güvensiz fallback YOK: secret tanımlı değilse uygulama başlamaz.
if (!JWT_SECRET || JWT_SECRET.length < 16) {
  throw new Error(
    "JWT_SECRET tanımlı değil veya çok kısa (en az 16 karakter). budget-api/.env dosyasını .env.example'a göre oluşturun."
  );
}

module.exports = {
  JWT_SECRET,
  PORT: Number(process.env.PORT) || 5000,
  NODE_ENV: process.env.NODE_ENV || "development",
  // Virgülle ayrılmış izinli origin listesi. Boşsa geliştirme için http://localhost:3000 kabul edilir.
  CORS_ORIGINS: (process.env.CORS_ORIGIN || "http://localhost:3000,http://127.0.0.1:3000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
};
