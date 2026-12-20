// Masaüstünde "20 Ara 2026", dar ekranda "20.12.26" (tablo taşmasın diye)
const LONG = { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" };
const LONG_NO_YEAR = { timeZone: "UTC", day: "2-digit", month: "short" };
const SHORT = { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "2-digit" };

export default function DateText({ value, year = true }) {
  const d = new Date(value);
  const long = d.toLocaleDateString("tr-TR", year ? LONG : LONG_NO_YEAR);
  if (!year) return <time dateTime={d.toISOString()}>{long}</time>;
  return (
    <time dateTime={d.toISOString()}>
      <span className="hide-sm">{long}</span>
      <span className="show-sm">{d.toLocaleDateString("tr-TR", SHORT)}</span>
    </time>
  );
}
