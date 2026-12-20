import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { addPayment, deleteDebt, getDebt, simulateDebt } from "../api/debt";
import { getWallets } from "../api/wallet";
import { debtProgress } from "../components/DebtCard";
import { ConfirmDialog, EmptyState, ErrorState, Loading } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { DEBT_TYPES, errorMessage, formatDate, money, percent } from "../utils/format";

export default function DebtDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [debt, setDebt] = useState(null);
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState("");
  const [paying, setPaying] = useState(false);

  const [simPayment, setSimPayment] = useState("");
  const [simulating, setSimulating] = useState(false);
  const [sim, setSim] = useState(null);
  const [showAll, setShowAll] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [d, w] = await Promise.all([getDebt(id), getWallets()]);
      setDebt(d);
      setWallets(w);
      setWalletId(d.walletId ? String(d.walletId) : "");
    } catch (err) {
      setError(errorMessage(err, "Borç yüklenemedi."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const pay = async (e) => {
    e.preventDefault();
    if (!(Number(amount) > 0)) return toast.error("Geçerli bir ödeme tutarı girin");
    setPaying(true);
    try {
      const res = await addPayment(id, { amount: Number(amount), walletId: walletId ? Number(walletId) : undefined });
      toast.success(res.capped ? "Ödeme borç tutarıyla sınırlandı ve borç kapandı" : "Ödeme kaydedildi");
      setAmount("");
      setSim(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "Ödeme kaydedilemedi."));
    } finally {
      setPaying(false);
    }
  };

  const simulate = async (e) => {
    e.preventDefault();
    setSimulating(true);
    try {
      setSim(await simulateDebt(id, simPayment ? { monthlyPayment: Number(simPayment) } : {}));
      setShowAll(false);
    } catch (err) {
      toast.error(errorMessage(err, "Simülasyon yapılamadı."));
    } finally {
      setSimulating(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteDebt(id);
      toast.success("Borç silindi");
      navigate("/debts");
    } catch (err) {
      toast.error(errorMessage(err, "Borç silinemedi."));
      setBusy(false);
    }
  };

  if (loading && !debt) return <Loading />;
  if (error) return <><Link to="/debts">← Borçlar</Link><ErrorState message={error} onRetry={load} /></>;

  const progress = debtProgress(debt);
  const closed = debt.currentBalance <= 0;
  const rows = sim ? (showAll ? sim.history : sim.history.slice(0, 12)) : [];

  return (
    <>
      <Link to="/debts" className="small">← Borçlar</Link>
      <div className="page-head">
        <div>
          <h1>{debt.name}</h1>
          <p className="muted">
            {DEBT_TYPES[debt.type]} · Aylık faiz {percent(debt.interestRate)}
            {debt.type === "loan" && debt.termMonths ? ` · ${debt.termMonths} ay vade` : ""}
            {debt.type === "credit_card" && debt.minPaymentRate !== null ? ` · Asgari ödeme ${percent(debt.minPaymentRate)}` : ""}
          </p>
        </div>
        <button className="btn btn-danger-outline" onClick={() => setConfirmDelete(true)}>Borcu sil</button>
      </div>

      <section className="metrics metrics-3">
        <div className="card metric"><span className="muted small">Kalan borç</span><p className="amount-lg">{money(debt.currentBalance)}</p></div>
        <div className="card metric"><span className="muted small">Başlangıç</span><p className="amount-lg">{money(debt.principal)}</p></div>
        <div className="card metric">
          <span className="muted small">İlerleme</span>
          <p className="amount-lg">%{progress}</p>
          <div className="progress thin"><div className="progress-bar" style={{ width: `${progress}%` }} /></div>
        </div>
      </section>

      <div className="grid-2 align-start">
        <section className="card">
          <h2>Ödeme yap</h2>
          {closed ? (
            <div className="alert alert-ok">Bu borç tamamen ödendi.</div>
          ) : (
            <form className="form" onSubmit={pay}>
              <label>Tutar (₺)<input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
              <label>Düşülecek cüzdan
                <select value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                  <option value="">Cüzdandan düşme</option>
                  {wallets.map((w) => <option key={w.id} value={w.id}>{w.name} ({money(w.balance)})</option>)}
                </select>
              </label>
              {debt.type === "loan" && <p className="muted small">Kredi ödemesinde önce o ayın faizi karşılanır, kalan tutar anaparayı düşürür.</p>}
              <button className="btn btn-primary" disabled={paying}>{paying ? "Kaydediliyor…" : "Ödemeyi kaydet"}</button>
            </form>
          )}
        </section>

        <section className="card">
          <h2>Ödeme simülasyonu</h2>
          <form className="form" onSubmit={simulate}>
            <label>
              Aylık ödeme (₺) <span className="muted small">{debt.type === "loan" ? "boşsa vadeye göre taksit" : "boşsa asgari ödeme"}</span>
              <input type="number" step="0.01" min="0" value={simPayment} onChange={(e) => setSimPayment(e.target.value)} />
            </label>
            <button className="btn" disabled={simulating || closed}>{simulating ? "Hesaplanıyor…" : "Simüle et"}</button>
          </form>

          {sim && !sim.payoffPossible && sim.months === 0 && (
            <div className="alert alert-error">
              Bu ödeme faizi karşılamıyor; borç hiç kapanmaz.
              {sim.minimumRequiredPayment && <> En az <strong>{money(sim.minimumRequiredPayment)}</strong> ödemelisiniz.</>}
            </div>
          )}
          {sim && sim.months > 0 && (
            <>
              <dl className="stats">
                <div><dt>Aylık ödeme</dt><dd>{money(sim.monthlyPayment)}</dd></div>
                <div><dt>Süre</dt><dd>{sim.months} ay{!sim.payoffPossible && "+"}</dd></div>
                <div><dt>Toplam ödeme</dt><dd>{money(sim.totalPaid)}</dd></div>
                <div><dt>Toplam faiz</dt><dd>{money(sim.totalInterest)}</dd></div>
              </dl>
              {!sim.payoffPossible && <div className="alert alert-error">Simülasyon süre sınırına ulaştı; kalan borç {money(sim.remainingBalance)}.</div>}
              <div className="table-wrap">
                <table className="table compact">
                  <thead><tr><th>Ay</th><th className="num">Faiz</th><th className="num">Ödeme</th><th className="num">Kalan</th></tr></thead>
                  <tbody>
                    {rows.map((h) => (
                      <tr key={h.month}>
                        <td>{h.month}</td>
                        <td className="num">{money(h.interest)}</td>
                        <td className="num">{money(h.payment)}</td>
                        <td className="num">{money(h.remainingBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {sim.history.length > 12 && (
                <button className="btn btn-ghost btn-sm" onClick={() => setShowAll((s) => !s)}>
                  {showAll ? "İlk 12 ayı göster" : `Tüm ${sim.history.length} ayı göster`}
                </button>
              )}
            </>
          )}
        </section>
      </div>

      <section className="card">
        <h2>Ödeme geçmişi</h2>
        {debt.payments.length === 0 ? (
          <EmptyState title="Henüz ödeme yapılmadı" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Tarih</th><th className="num">Faiz payı</th><th className="num">Anapara payı</th><th className="num">Ödeme</th></tr></thead>
              <tbody>
                {debt.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{formatDate(p.paidAt)}</td>
                    <td className="num">{p.interestPart === null ? "—" : money(p.interestPart)}</td>
                    <td className="num">{p.principalPart === null ? "—" : money(p.principalPart)}</td>
                    <td className="num"><strong>{money(p.amount)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {confirmDelete && (
        <ConfirmDialog
          title="Borcu sil"
          message="Bu borç ve tüm ödeme geçmişi silinsin mi? Cüzdanlardan düşülen ödemeler geri alınmaz."
          busy={busy}
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
