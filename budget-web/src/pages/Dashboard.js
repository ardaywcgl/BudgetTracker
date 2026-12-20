import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getDebts } from "../api/debt";
import { getRecords } from "../api/record";
import { getMonthlySummary } from "../api/summary";
import { getWallets } from "../api/wallet";
import RecordCard from "../components/RecordCard";
import { debtProgress } from "../components/DebtCard";
import { EmptyState, ErrorState, Loading } from "../components/ui";
import { currentMonthInput, errorMessage, money, WALLET_TYPES } from "../utils/format";

export default function Dashboard() {
  const [month, setMonth] = useState(currentMonthInput());
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [y, m] = month.split("-").map(Number);
      const [summary, wallets, debts, recent] = await Promise.all([
        getMonthlySummary(y, m),
        getWallets(),
        getDebts(),
        getRecords({ limit: 8 }),
      ]);
      setData({ summary, wallets, debts, recent });
    } catch (err) {
      setError(errorMessage(err, "Veriler yüklenemedi."));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const header = (
    <div className="page-head">
      <h1>Genel Bakış</h1>
      <label className="inline-field">
        Dönem
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      </label>
    </div>
  );

  if (loading && !data) return <>{header}<Loading /></>;
  if (error && !data) return <>{header}<ErrorState message={error} onRetry={load} /></>;

  const { summary, wallets, debts, recent } = data;
  const totalWallets = wallets.reduce((s, w) => s + w.balance, 0);
  const activeDebts = debts.filter((d) => d.currentBalance > 0);
  const totalDebt = activeDebts.reduce((s, d) => s + d.currentBalance, 0);
  const topExpenses = summary.byCategory.filter((c) => c.expense > 0).slice(0, 5);
  const maxExpense = topExpenses[0]?.expense || 1;

  return (
    <>
      {header}
      {error && <ErrorState message={error} onRetry={load} />}

      <section className="metrics" aria-busy={loading}>
        <div className="card metric">
          <span className="muted small">Aylık gelir</span>
          <p className="amount-lg pos">{money(summary.totalIncome)}</p>
        </div>
        <div className="card metric">
          <span className="muted small">Aylık gider</span>
          <p className="amount-lg neg">{money(summary.totalExpense)}</p>
        </div>
        <div className="card metric">
          <span className="muted small">Aylık net</span>
          <p className={`amount-lg ${summary.balance < 0 ? "neg" : "pos"}`}>{money(summary.balance)}</p>
        </div>
        <div className="card metric">
          <span className="muted small">Toplam cüzdan bakiyesi</span>
          <p className={`amount-lg ${totalWallets < 0 ? "neg" : ""}`}>{money(totalWallets)}</p>
        </div>
      </section>

      <div className="grid-main">
        <section className="card">
          <div className="row between">
            <h2>Son işlemler</h2>
            <Link to="/records" className="small">Tümü</Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="Henüz işlem yok">İşlemler sayfasından ilk gelir veya giderinizi ekleyin.</EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Tarih</th><th>Kategori</th><th>Cüzdan</th><th className="num">Tutar</th></tr>
                </thead>
                <tbody>
                  {recent.map((r) => <RecordCard key={r.id} record={r} />)}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="stack">
          <section className="card">
            <div className="row between">
              <h2>Cüzdanlar</h2>
              <Link to="/wallets" className="small">Yönet</Link>
            </div>
            {wallets.length === 0 ? (
              <EmptyState title="Cüzdan yok">Cüzdanlar sayfasından ekleyin.</EmptyState>
            ) : (
              <ul className="list">
                {wallets.map((w) => (
                  <li key={w.id} className="row between">
                    <span>{w.name} <span className="muted small">· {WALLET_TYPES[w.type]}</span></span>
                    <strong className={w.balance < 0 ? "neg" : ""}>{money(w.balance)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="row between">
              <h2>Borç özeti</h2>
              <Link to="/debts" className="small">Detay</Link>
            </div>
            {debts.length === 0 ? (
              <EmptyState title="Kayıtlı borç yok" />
            ) : (
              <>
                <p className="muted small">{activeDebts.length} aktif borç · toplam kalan</p>
                <p className="amount-lg">{money(totalDebt)}</p>
                <ul className="list">
                  {activeDebts.slice(0, 4).map((d) => (
                    <li key={d.id}>
                      <div className="row between">
                        <Link to={`/debts/${d.id}`}>{d.name}</Link>
                        <strong>{money(d.currentBalance)}</strong>
                      </div>
                      <div className="progress thin"><div className="progress-bar" style={{ width: `${debtProgress(d)}%` }} /></div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="card">
            <h2>Bu ayın en büyük giderleri</h2>
            {topExpenses.length === 0 ? (
              <EmptyState title="Bu ay gider yok" />
            ) : (
              <ul className="list">
                {topExpenses.map((c) => (
                  <li key={c.categoryId}>
                    <div className="row between">
                      <span>{c.categoryName}</span>
                      <strong>{money(c.expense)}</strong>
                    </div>
                    <div className="progress thin"><div className="progress-bar bar-expense" style={{ width: `${(c.expense / maxExpense) * 100}%` }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
