import { useState } from "react";
import { compactMoney, money, monthsFromNow } from "../../utils/format";
import { niceCeil } from "./scale";
import useWidth from "./useWidth";

/**
 * Simülasyonda kalan borcun aylara göre azalışı (tek seri: lejant yok).
 * Fareyle/klavyeyle gezilen dikey çizgi + tooltip; tablo karşılığı sayfadaki ödeme planıdır.
 * history: [{ month, payment, interest, principal, remainingBalance }]
 */
const H = 200;
const PAD = { top: 12, right: 12, bottom: 26, left: 56 };

export default function BalanceChart({ start, history }) {
  const [ref, width] = useWidth();
  const [idx, setIdx] = useState(null);

  // 0. ay = bugünkü bakiye
  const points = [{ month: 0, remainingBalance: start }, ...history];
  const n = points.length - 1 || 1;
  const max = niceCeil(start) || 1;
  const plotW = width - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (m) => PAD.left + (plotW * m) / n;
  const y = (v) => PAD.top + plotH - (plotH * v) / max;

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.month).toFixed(1)},${y(p.remainingBalance).toFixed(1)}`).join("");
  const area = `${line}L${x(points[points.length - 1].month).toFixed(1)},${y(0)}L${x(0)},${y(0)}Z`;

  // x ekseni: etiket başına en az ~64px
  const step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 64))));
  // son ay, bir önceki etikete çok yakınsa gösterilmez
  const xTicks = points.filter((p) => p.month % step === 0 || (p.month === n && n % step >= step / 2));

  const active = idx !== null ? points[idx] : null;
  const pick = (clientX, rect) => {
    const m = Math.round(((clientX - rect.left - PAD.left) / plotW) * n);
    setIdx(Math.min(points.length - 1, Math.max(0, m)));
  };

  return (
    <div className="chart" ref={ref}>
      <svg
        width={width}
        height={H}
        tabIndex={0}
        role="img"
        aria-label={`Kalan borç ${money(start)} tutarından ${n} ayda sıfıra iniyor. Ok tuşlarıyla aylar arasında gezinebilirsiniz.`}
        onMouseMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onMouseLeave={() => setIdx(null)}
        onBlur={() => setIdx(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setIdx((i) => Math.min(points.length - 1, (i ?? -1) + 1));
          if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, (i ?? 1) - 1));
        }}
        className="chart-focusable"
      >
        {[max, max / 2, 0].map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} className={v === 0 ? "chart-baseline" : "chart-grid"} />
            <text x={PAD.left - 10} y={y(v)} dy="0.32em" textAnchor="end" className="chart-axis">
              {v === 0 ? "0" : compactMoney(v)}
            </text>
          </g>
        ))}
        {xTicks.map((p) => (
          <text key={p.month} x={x(p.month)} y={H - 6} textAnchor="middle" className="chart-axis">
            {p.month === 0 ? "Bugün" : `${p.month}. ay`}
          </text>
        ))}

        <path d={area} className="chart-area" />
        <path d={line} className="chart-line" />

        {active && (
          <g>
            <line x1={x(active.month)} x2={x(active.month)} y1={PAD.top} y2={y(0)} className="chart-crosshair" />
            <circle cx={x(active.month)} cy={y(active.remainingBalance)} r={4} className="chart-dot" />
          </g>
        )}
      </svg>

      {active && (
        <div
          className="chart-tooltip"
          style={{
            width: 196,
            top: PAD.top,
            left: x(active.month) + 212 <= width ? x(active.month) + 12 : x(active.month) - 208,
          }}
          role="presentation"
        >
          <strong>{active.month === 0 ? "Bugün" : `${active.month}. ay · ${monthsFromNow(active.month)}`}</strong>
          <dl>
            <div><dt>Kalan borç</dt><dd>{money(active.remainingBalance)}</dd></div>
            {active.month > 0 && (
              <>
                <div><dt>Ödeme</dt><dd>{money(active.payment)}</dd></div>
                <div><dt>Faiz payı</dt><dd>{money(active.interest)}</dd></div>
              </>
            )}
          </dl>
        </div>
      )}
    </div>
  );
}
