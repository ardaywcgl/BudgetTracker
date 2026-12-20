// src/utils/helpers.js

/** Auth middleware'in koyduğu kullanıcı ID'si */
function getUserId(req) {
  const id = req.user && (req.user.userId ?? req.user.id);
  return id ? Number(id) : null;
}

/** Para birimi için 2 ondalığa yuvarlama (float hatalarına karşı) */
function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

const toNumber = (v) => (v === null || v === undefined ? null : Number(v));

module.exports = { getUserId, round2, toNumber };
