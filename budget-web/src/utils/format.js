const moneyFmt = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

export const money = (n) => moneyFmt.format(Number(n) || 0);

// Tarihler UTC saklanır; gün kaymasını önlemek için UTC olarak göster
export const formatDate = (d) =>
  new Date(d).toLocaleDateString("tr-TR", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" });

export const toDateInput = (d) => new Date(d).toISOString().slice(0, 10);
export const todayInput = () => {
  const n = new Date();
  const p = (x) => String(x).padStart(2, "0");
  return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
};
export const currentMonthInput = () => todayInput().slice(0, 7);

export const percent = (fraction) =>
  `%${(Number(fraction) * 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;

export const WALLET_TYPES = { cash: "Nakit", bank_account: "Banka hesabı", credit_card: "Kredi kartı" };
export const DEBT_TYPES = { loan: "Kredi", credit_card: "Kredi kartı borcu" };

// Teknik hata yerine kullanıcı dostu mesaj
export function errorMessage(err, fallback = "Bir hata oluştu. Lütfen tekrar deneyin.") {
  if (err?.response?.data?.error) return err.response.data.error;
  if (err?.code === "ERR_NETWORK" || err?.message === "Network Error")
    return "Sunucuya ulaşılamıyor. API'nin çalıştığından emin olun.";
  if (err?.code === "ECONNABORTED") return "İstek zaman aşımına uğradı.";
  return fallback;
}

// ---- dönem (ay) yardımcıları: "YYYY-MM" anahtarları ----
const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const MONTHS_SHORT = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

export const parseMonth = (key) => key.split("-").map(Number); // [yıl, ay(1-12)]
export const monthKey = (y, m) => `${y}-${String(m).padStart(2, "0")}`;
export const monthLabel = (key) => {
  const [y, m] = parseMonth(key);
  return `${MONTHS[m - 1]} ${y}`;
};
export const monthShort = (key) => MONTHS_SHORT[parseMonth(key)[1] - 1];

/** key'den geriye doğru n ay (eskiden yeniye) */
export function lastMonths(key, n) {
  const [y, m] = parseMonth(key);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (n - 1 - i), 1));
    return monthKey(d.getUTCFullYear(), d.getUTCMonth() + 1);
  });
}

// Eksen etiketleri için kısa tutar: 48.500 → "48,5 B"
const compactFmt = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });
export const compactMoney = (n) => `₺${compactFmt.format(Number(n) || 0)}`;

// Liste içi kısa tarih: "05 Ara"
export const shortDate = (d) =>
  new Date(d).toLocaleDateString("tr-TR", { timeZone: "UTC", day: "2-digit", month: "short" });

export const share = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);

/** Borcun anaparaya göre ödenmiş yüzdesi (0-100) */
export function debtProgress(debt) {
  if (!debt.principal) return 0;
  const paid = Math.max(0, debt.principal - debt.currentBalance);
  return Math.min(100, Math.round((paid / debt.principal) * 100));
}

/** Bugünden n ay sonrası: "Eylül 2028" */
export function monthsFromNow(n) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return monthLabel(monthKey(d.getFullYear(), d.getMonth() + 1));
}

/** Ay sayısını okunur süreye çevirir: 27 → "2 yıl 3 ay" */
export function durationLabel(months) {
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y && `${y} yıl`, m && `${m} ay`].filter(Boolean).join(" ") || "0 ay";
}
