import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getDebts } from "../api/debt";
import { getRecords } from "../api/record";
import { getMonthlySummary } from "../api/summary";
import { getWallets } from "../api/wallet";
import CashFlowChart, { CashFlowLegend } from "../components/charts/CashFlowChart";
import { debtProgress } from "../components/DebtCard";
import { Amount, Button, Card, EmptyState, ErrorState, Icon, PageHeader, Select, Skeleton, SkeletonRows } from "../components/ui";
import {
  currentMonthInput,
  errorMessage,
  lastMonths,
  monthLabel,
  parseMonth,
  share,
  shortDate,
  WALLET_TYPES,
} from "../utils/format";

const CHART_MONTHS = 6;
// Dönem seçici: bu ay ve önceki 23 ay
const PERIOD_OPTIONS = lastMonths(currentMonthInput(), 24).reverse();

export default function Dashboard() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(currentMonthInput());

  // Döneme bağlı olmayan veriler (cüzdanlar, borçlar, son işlemler) bir kez yüklenir
  const [base, setBase] = useState(null);
  const [baseError, setBaseError] = useState("");
  // Döneme bağlı aylık özetler
  const [series, setSeries] = useState(null);
  const [seriesError, setSeriesError] = useState("");
  const [seriesLoading, setSeriesLoading] = useState(true);

  const loadBase = useCallback(async () => {
    setBaseError("");
    try {
      const [wallets, debts, recent] = await Promise.all([getWallets(), getDebts(), getRecords({ limit: 8 })]);
      setBase({ wallets, debts, recent });
    } catch (err) {
      setBaseError(errorMessage(err, "Veriler yüklenemedi."));
    }
  }, []);

  const loadSeries = useCallback(async () => {
    setSeriesLoading(true);
    setSeriesError("");
    try {
      const keys = lastMonths(month, CHART_MONTHS);
      const summaries = await Promise.all(keys.map((k) => getMonthlySummary(...parseMonth(k))));
      setSeries(summaries.map((s, i) => ({ key: keys[i], ...s })));
    } catch (err) {
      setSeriesError(errorMessage(err, "Aylık özet yüklenemedi."));
    } finally {
      setSeriesLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);
  useEffect(() => {
    loadSeries();
  }, [loadSeries]);

  const retryAll = () => {
    loadBase();
    loadSeries();
  };

  const header = (
    <PageHeader
      title="Genel Bakış"
      description={`${monthLabel(month)} dönemi`}
      actions={
        <>
          <label className="sr-only" htmlFor="period">Dönem</label>
          <Select id="period" value={month} onChange={(e) => setMonth(e.target.value)} style={{ width: 168 }}>
            {PERIOD_OPTIONS.map((k) => (
              <option key={k} value={k}>{monthLabel(k)}</option>
            ))}
          </Select>
          <Button variant="primary" onClick={() => navigate("/records", { state: { newRecord: true } })}>
            <Icon name="plus" size={14} />
            İşlem ekle
          </Button>
        </>
      }
    />
  );

  const error = baseError || (!series && seriesError);
  if (error && (!base || !series)) {
    return (
      <>
        {header}
        <ErrorState message={error} onRetry={retryAll} />
      </>
    );
  }
  if (!base || !series) {
    return (
      <>
        {header}
        <DashboardSkeleton />
      </>
    );
  }

  return (
    <>
      {header}
      <Overview
        base={base}
        series={series}
        month={month}
        onSelectMonth={setMonth}
        refreshing={seriesLoading}
        seriesError={seriesError}
        onRetry={loadSeries}
        onAddRecord={() => navigate("/records", { state: { newRecord: true } })}
      />
    </>
  );
}

function Overview({ base, series, month, onSelectMonth, refreshing, seriesError, onRetry, onAddRecord }) {
  const { wallets, debts, recent } = base;
  const current = series[series.length - 1];
  const previous = series[series.length - 2];

  const totals = useMemo(() => {
    const balance = wallets.reduce((s, w) => s + w.balance, 0);
    const activeDebts = debts.filter((d) => d.currentBalance > 0);
    const debt = activeDebts.reduce((s, d) => s + d.currentBalance, 0);
    return { balance, debt, activeDebts };
  }, [wallets, debts]);

  const isNewUser = wallets.length === 0 && recent.length === 0;
  const chartEmpty = series.every((s) => !s.totalIncome && !s.totalExpense);

  return (
    <>
      {isNewUser && (
        <Card className="onboarding">
          <div>
            <h2>Başlamak için bir cüzdan ekleyin</h2>
            <p>Banka hesabınızı veya nakdinizi ekleyin; işlemleriniz bakiyeye otomatik yansısın.</p>
          </div>
          <div className="row gap-sm">
            <Link className="btn" to="/wallets">Cüzdan ekle</Link>
            <Button variant="primary" onClick={onAddRecord}>İlk işlemi ekle</Button>
          </div>
        </Card>
      )}

      {seriesError && <ErrorState title="Dönem verisi güncellenemedi" message={seriesError} onRetry={onRetry} />}

      <section className="card overview-hero" aria-label="Özet">
        <div className="hero-balance">
          <span className="metric-label">Toplam bakiye</span>
          <Amount value={totals.balance} tone="auto" size="xl" />
          <p className="hero-sub">
            {wallets.length} cüzdan
            {totals.debt > 0 && (
              <>
                {" · "}borçlar düşülünce <Amount value={totals.balance - totals.debt} tone="auto" />
              </>
            )}
          </p>
        </div>

        <div className={`hero-month${refreshing ? " is-refreshing" : ""}`} aria-busy={refreshing}>
          <span className="metric-label">{monthLabel(month)} nakit akışı</span>
          <div className="hero-month-stats">
            <HeroStat label="Gelir" swatch="income" value={current.totalIncome} prev={previous?.totalIncome} />
            <HeroStat label="Gider" swatch="expense" value={current.totalExpense} prev={previous?.totalExpense} />
            <HeroStat label="Net" value={current.balance} prev={previous?.balance} tone="auto" />
          </div>
        </div>
      </section>

      <div className="dash-grid">
        <div className="stack">
          <Card
            title="Nakit akışı"
            description={`Son ${CHART_MONTHS} ay · dönemi değiştirmek için bir aya tıklayın`}
            actions={chartEmpty ? null : <CashFlowLegend />}
            className={refreshing ? "is-refreshing" : undefined}
          >
            {chartEmpty ? (
              <EmptyState title="Bu aralıkta işlem yok">
                Gelir ve giderleriniz eklendikçe aylık nakit akışınız burada görünecek.
              </EmptyState>
            ) : (
              <CashFlowChart data={series.map((s) => ({ key: s.key, income: s.totalIncome, expense: s.totalExpense }))} selected={month} onSelect={onSelectMonth} />
            )}
          </Card>

          <Card
            flush
            title="Son işlemler"
            actions={
              <Link to="/records" className="card-foot-link">
                Tümünü gör <Icon name="arrowRight" size={14} />
              </Link>
            }
          >
            {recent.length === 0 ? (
              <EmptyState
                title="Henüz işlem yok"
                action={<Button size="sm" onClick={onAddRecord}>İşlem ekle</Button>}
              >
                İlk gelir veya giderinizi ekleyerek başlayın.
              </EmptyState>
            ) : (
              <RecentTable records={recent} />
            )}
          </Card>
        </div>

        <aside className="dash-side">
          <WalletShare wallets={wallets} />
          <CategoryExpenses summary={current} month={month} refreshing={refreshing} />
          <DebtSummary totals={totals} hasDebts={debts.length > 0} />
        </aside>
      </div>
    </>
  );
}

function HeroStat({ label, swatch, value, prev, tone = "neutral" }) {
  return (
    <div className="hero-stat">
      <span className="small muted row gap-sm">
        {swatch && <span className={`swatch swatch-${swatch}`} aria-hidden="true" />}
        {label}
      </span>
      <Amount value={value} tone={tone} size="lg" />
      {prev !== undefined && (
        <span className="hero-prev">
          Geçen ay <Amount value={prev} />
        </span>
      )}
    </div>
  );
}

function RecentTable({ records }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Tarih</th>
            <th>Açıklama</th>
            <th className="hide-sm">Cüzdan</th>
            <th className="num">Tutar</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => {
            const income = r.type === "income";
            return (
              <tr key={r.id}>
                <td className="tx-date">{shortDate(r.date)}</td>
                <td>
                  <div className="tx-desc">
                    <span className="tx-title">{r.note || r.category?.name}</span>
                    <span className="tx-sub">
                      {r.note && r.category?.name}
                      {r.wallet && <span className="show-sm">{r.note ? " · " : ""}{r.wallet.name}</span>}
                    </span>
                  </div>
                </td>
                <td className="muted hide-sm">{r.wallet?.name || "—"}</td>
                <td className="num">
                  <Amount value={r.amount} tone={income ? "income" : "expense"} signed />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function WalletShare({ wallets }) {
  const sorted = [...wallets].sort((a, b) => b.balance - a.balance);
  const positiveTotal = wallets.reduce((s, w) => s + Math.max(0, w.balance), 0);
  return (
    <Card
      title="Cüzdan dağılımı"
      actions={
        <Link to="/wallets" className="card-foot-link">
          Yönet <Icon name="arrowRight" size={14} />
        </Link>
      }
    >
      {wallets.length === 0 ? (
        <EmptyState title="Cüzdan yok">
          <Link to="/wallets">Cüzdanlar</Link> sayfasından ekleyebilirsiniz.
        </EmptyState>
      ) : (
        <ul className="share-list">
          {sorted.map((w) => {
            const pct = w.balance > 0 ? share(w.balance, positiveTotal) : 0;
            return (
              <li key={w.id}>
                <div className="share-row-top">
                  <span className="share-name">
                    {w.name} <span className="share-meta">{WALLET_TYPES[w.type]}</span>
                  </span>
                  <span className="nowrap">
                    <Amount value={w.balance} tone="auto" />
                    {w.balance > 0 && <span className="share-pct">%{pct}</span>}
                  </span>
                </div>
                {w.balance > 0 && (
                  <div className="share-track" aria-hidden="true">
                    <div className="share-fill" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function CategoryExpenses({ summary, month, refreshing }) {
  const items = summary.byCategory.filter((c) => c.expense > 0).slice(0, 5);
  const max = items[0]?.expense || 1;
  return (
    <Card
      title="Kategoriye göre gider"
      description={monthLabel(month)}
      className={refreshing ? "is-refreshing" : undefined}
    >
      {items.length === 0 ? (
        <EmptyState title="Bu ay gider yok" />
      ) : (
        <ul className="share-list">
          {items.map((c) => (
            <li key={c.categoryId}>
              <div className="share-row-top">
                <span className="share-name">{c.categoryName}</span>
                <span className="nowrap">
                  <Amount value={c.expense} />
                  <span className="share-pct">%{share(c.expense, summary.totalExpense)}</span>
                </span>
              </div>
              <div className="share-track" aria-hidden="true">
                <div className="share-fill" style={{ width: `${(c.expense / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function DebtSummary({ totals, hasDebts }) {
  const { debt, activeDebts } = totals;
  return (
    <Card
      title="Borçlar"
      actions={
        <Link to="/debts" className="card-foot-link">
          Detay <Icon name="arrowRight" size={14} />
        </Link>
      }
    >
      {!hasDebts ? (
        <EmptyState title="Kayıtlı borç yok">Kredi veya kart borcu ekleyip geri ödeme planını simüle edebilirsiniz.</EmptyState>
      ) : activeDebts.length === 0 ? (
        <EmptyState title="Tüm borçlar kapandı" />
      ) : (
        <div className="stack">
          <div className="metric">
            <span className="metric-label">{activeDebts.length} aktif borç · kalan toplam</span>
            <Amount value={debt} size="lg" />
          </div>
          <ul className="share-list">
            {activeDebts.slice(0, 3).map((d) => {
              const p = debtProgress(d);
              return (
                <li key={d.id}>
                  <div className="share-row-top">
                    <Link to={`/debts/${d.id}`} className="share-name link-quiet">{d.name}</Link>
                    <span className="nowrap">
                      <Amount value={d.currentBalance} />
                      <span className="share-pct">%{p} ödendi</span>
                    </span>
                  </div>
                  <div className="share-track" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} aria-label={`${d.name} geri ödeme ilerlemesi`}>
                    <div className="share-fill" style={{ width: `${p}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="stack" role="status" aria-label="Genel bakış yükleniyor">
      <section className="card overview-hero">
        <div className="hero-balance">
          <Skeleton width={96} />
          <Skeleton width={220} height={36} />
          <Skeleton width={140} />
        </div>
        <div className="hero-month">
          <Skeleton width={160} />
          <div className="hero-month-stats">
            {[0, 1, 2].map((i) => (
              <div className="hero-stat" key={i}>
                <Skeleton width={48} />
                <Skeleton width={128} height={24} />
                <Skeleton width={96} height={10} />
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="dash-grid">
        <div className="stack">
          <div className="card">
            <Skeleton width={120} />
            <Skeleton height={200} style={{ marginTop: 24 }} />
          </div>
          <div className="card">
            <SkeletonRows rows={6} columns={["12%", "40%", "18%", "14%"]} />
          </div>
        </div>
        <div className="dash-side">
          {[0, 1, 2].map((i) => (
            <div className="card" key={i}>
              <Skeleton width={120} />
              <SkeletonRows rows={3} columns={["50%", "24%"]} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
