import { useEffect, useRef, useState } from "react";
import { compactMoney, money, monthLabel, monthShort } from "../../utils/format";

/**
 * Aylık nakit akışı: gelir sıfır çizgisinin ÜSTÜNDE, gider ALTINDA.
 * Yön (konum) anlamı taşır; renk yalnızca destekleyicidir — yeşil/kırmızı ayrımı
 * renk körlüğünde zayıf olduğu için (deutan ΔE 4.1) tek başına kullanılmaz.
 *
 * data: [{ key: "2026-12", income, expense }]  (eskiden yeniye)
 */
const H = 232;
const PAD = { top: 16, right: 8, bottom: 28, left: 56 };
const BAR_MAX = 24;
const R = 4;
const TIP_W = 184;

// Eksen üst sınırı: veriyi sıkıca saran 'yuvarlak' değer (56.440 → 60.000)
const NICE = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
function niceCeil(v) {
  if (v <= 0) return 0;
  const p = 10 ** Math.floor(Math.log10(v));
  return NICE.find((n) => n * p >= v) * p;
}

// Uç kısmı yuvarlatılmış, tabanı düz çubuk. up=true → üst köşeler yuvarlak
function barPath(x, y0, w, h, up) {
  if (h <= 0) return "";
  const r = Math.min(R, h, w / 2);
  if (up) {
    const yt = y0 - h;
    return `M${x},${y0}V${yt + r}Q${x},${yt} ${x + r},${yt}H${x + w - r}Q${x + w},${yt} ${x + w},${yt + r}V${y0}Z`;
  }
  const yb = y0 + h;
  return `M${x},${y0}V${yb - r}Q${x},${yb} ${x + r},${yb}H${x + w - r}Q${x + w},${yb} ${x + w},${yb - r}V${y0}Z`;
}

export default function CashFlowChart({ data, selected, onSelect }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState(null); // hover/odak altındaki ay

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const maxUp = niceCeil(Math.max(0, ...data.map((d) => d.income)));
  const maxDown = niceCeil(Math.max(0, ...data.map((d) => d.expense)));
  const span = maxUp + maxDown || 1;
  const plotW = width - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const zeroY = PAD.top + (plotH * maxUp) / span;
  const scale = (v) => (plotH * v) / span;
  const slot = plotW / data.length;
  const barW = Math.min(BAR_MAX, Math.max(8, slot * 0.36));

  const ticks = [
    maxUp && { v: maxUp, y: PAD.top },
    { v: 0, y: zeroY },
    maxDown && { v: -maxDown, y: PAD.top + plotH },
  ].filter(Boolean);

  const activeIdx = data.findIndex((d) => d.key === active);
  const tip = activeIdx >= 0 ? data[activeIdx] : null;
  // Tooltip çubuğu örtmesin: sütunun sağına, sığmıyorsa soluna yerleşir
  const colRight = PAD.left + slot * (activeIdx + 1);
  const tipOnRight = colRight + TIP_W + 4 <= width;
  const tipLeft = tipOnRight ? colRight - 4 : PAD.left + slot * activeIdx + 4 - TIP_W;

  return (
    <div className="chart" ref={wrapRef}>
      <svg
        width={width}
        height={H}
        role="group"
        aria-label="Son aylara göre gelir ve gider"
        onMouseLeave={() => setActive(null)}
      >
        {/* ızgara + eksen etiketleri */}
        {ticks.map((t) => (
          <g key={t.v}>
            <line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={t.y}
              y2={t.y}
              className={t.v === 0 ? "chart-baseline" : "chart-grid"}
            />
            <text x={PAD.left - 10} y={t.y} dy="0.32em" textAnchor="end" className="chart-axis">
              {t.v === 0 ? "0" : compactMoney(Math.abs(t.v))}
            </text>
          </g>
        ))}

        {data.map((d, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          const x = cx - barW / 2;
          const isSel = d.key === selected;
          const isActive = d.key === active;
          const label = `${monthLabel(d.key)}: gelir ${money(d.income)}, gider ${money(d.expense)}`;
          return (
            <g
              key={d.key}
              className="chart-col"
              tabIndex={0}
              role="button"
              aria-pressed={isSel}
              aria-label={`${label}. Bu dönemi göster`}
              onMouseEnter={() => setActive(d.key)}
              onFocus={() => setActive(d.key)}
              onBlur={() => setActive(null)}
              onClick={() => onSelect?.(d.key)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect?.(d.key);
                }
              }}
            >
              {/* geniş tıklama/hover alanı */}
              <rect
                x={PAD.left + slot * i + 2}
                y={PAD.top - 8}
                width={slot - 4}
                height={plotH + 16}
                rx={6}
                className={`chart-hit${isSel ? " is-selected" : ""}${isActive ? " is-active" : ""}`}
              />
              <path d={barPath(x, zeroY - 1, barW, scale(d.income), true)} className="chart-bar-income" />
              <path d={barPath(x, zeroY + 1, barW, scale(d.expense), false)} className="chart-bar-expense" />
              <text x={cx} y={H - 8} textAnchor="middle" className={`chart-axis${isSel ? " is-selected" : ""}`}>
                {monthShort(d.key)}
              </text>
            </g>
          );
        })}
      </svg>

      {tip && (
        <div
          className="chart-tooltip"
          style={{ left: Math.max(0, tipLeft), top: PAD.top, width: TIP_W }}
          role="presentation"
        >
          <strong>{monthLabel(tip.key)}</strong>
          <dl>
            <div>
              <dt><span className="swatch swatch-income" />Gelir</dt>
              <dd>{money(tip.income)}</dd>
            </div>
            <div>
              <dt><span className="swatch swatch-expense" />Gider</dt>
              <dd>{money(tip.expense)}</dd>
            </div>
            <div className="chart-tooltip-net">
              <dt>Net</dt>
              <dd>{money(tip.income - tip.expense)}</dd>
            </div>
          </dl>
        </div>
      )}

      {/* ekran okuyucular için tablo karşılığı */}
      <table className="sr-only">
        <caption>Aylık gelir ve gider</caption>
        <thead>
          <tr><th scope="col">Ay</th><th scope="col">Gelir</th><th scope="col">Gider</th><th scope="col">Net</th></tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{monthLabel(d.key)}</th>
              <td>{money(d.income)}</td>
              <td>{money(d.expense)}</td>
              <td>{money(d.income - d.expense)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CashFlowLegend() {
  return (
    <div className="chart-legend" aria-hidden="true">
      <span><span className="swatch swatch-income" />Gelir</span>
      <span><span className="swatch swatch-expense" />Gider</span>
    </div>
  );
}
