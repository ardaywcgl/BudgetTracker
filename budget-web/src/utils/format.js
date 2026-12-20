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
