// src/utils/date.js
// Tüm tarihler UTC olarak saklanır; ay/yıl aralıkları da UTC hesaplanır
// (sunucu saat diliminden bağımsız tutarlılık).
function monthRange(year, month) {
  return {
    gte: new Date(Date.UTC(year, month - 1, 1)),
    lt: new Date(Date.UTC(year, month, 1)),
  };
}

function yearRange(year) {
  return {
    gte: new Date(Date.UTC(year, 0, 1)),
    lt: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

module.exports = { monthRange, yearRange };
