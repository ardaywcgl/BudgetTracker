import { money } from "../../utils/format";

const SIZES = { md: "amount", lg: "amount-lg", xl: "amount-xl" };

/**
 * Parasal tutar: her zaman tabular-nums.
 * tone: "neutral" | "income" | "expense" | "auto" (negatifse kırmızı)
 * signed: gelir için "+", gider için "−" önekli gösterim
 */
export default function Amount({ value, tone = "neutral", signed = false, size = "md", className = "" }) {
  const n = Number(value) || 0;
  let cls = "";
  if (tone === "income") cls = "pos";
  else if (tone === "expense") cls = "neg";
  else if (tone === "auto" && n < 0) cls = "neg";

  let text = money(Math.abs(n));
  if (signed) text = `${tone === "expense" ? "−" : "+"}${text}`;
  else if (n < 0) text = `−${text}`;

  return <span className={`${SIZES[size]} ${cls} ${className}`.trim()}>{text}</span>;
}
