// src/utils/validators.js
// Bağımlılıksız küçük doğrulama yardımcıları. Hata durumunda 400 AppError fırlatır.
const { AppError } = require("./errors");

const bad = (msg) => new AppError(400, msg);
const isEmpty = (v) => v === undefined || v === null || v === "";

function str(v, field, { min = 1, max = 100, optional = false } = {}) {
  if (isEmpty(v)) {
    if (optional) return undefined;
    throw bad(`${field} gerekli`);
  }
  if (typeof v !== "string") throw bad(`${field} metin olmalı`);
  const t = v.trim();
  if (t.length < min || t.length > max) {
    throw bad(`${field} ${min}-${max} karakter arasında olmalı`);
  }
  return t;
}

function num(v, field, { min, max, gt, integer = false, optional = false } = {}) {
  if (isEmpty(v)) {
    if (optional) return undefined;
    throw bad(`${field} gerekli`);
  }
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  if (!Number.isFinite(n)) throw bad(`${field} geçerli bir sayı olmalı`);
  if (integer && !Number.isInteger(n)) throw bad(`${field} tam sayı olmalı`);
  if (gt !== undefined && !(n > gt)) throw bad(`${field} ${gt} değerinden büyük olmalı`);
  if (min !== undefined && n < min) throw bad(`${field} en az ${min} olmalı`);
  if (max !== undefined && n > max) throw bad(`${field} en fazla ${max} olabilir`);
  return n;
}

function oneOf(v, field, list, { optional = false } = {}) {
  if (isEmpty(v)) {
    if (optional) return undefined;
    throw bad(`${field} gerekli`);
  }
  if (!list.includes(v)) throw bad(`${field} şunlardan biri olmalı: ${list.join(", ")}`);
  return v;
}

function id(v, field = "id", { optional = false } = {}) {
  if (isEmpty(v)) {
    if (optional) return undefined;
    throw bad(`${field} gerekli`);
  }
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw bad(`${field} geçersiz`);
  return n;
}

function date(v, field = "date", { optional = false } = {}) {
  if (isEmpty(v)) {
    if (optional) return undefined;
    throw bad(`${field} gerekli`);
  }
  // "YYYY-MM-DD" → UTC gece yarısı (ay filtreleriyle tutarlı)
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw bad(`${field} geçerli bir tarih olmalı`);
  // JS Date taşan günleri sessizce kaydırır (2026-02-30 → 2 Mart); takvimde olmayan günü reddet
  const m = typeof v === "string" && /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (m) {
    const [y, mo, day] = m.slice(1).map(Number);
    const cal = new Date(Date.UTC(y, mo - 1, day));
    if (cal.getUTCMonth() !== mo - 1 || cal.getUTCDate() !== day) {
      throw bad(`${field} geçerli bir tarih olmalı`);
    }
  }
  return d;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function email(v, field = "Email") {
  const e = str(v, field, { max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(e)) throw bad("Geçerli bir email adresi girin");
  return e;
}

module.exports = { str, num, oneOf, id, date, email, isEmpty };
