import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { addPayment, deleteDebt, getDebt, simulateDebt } from "../api/debt";
import { getWallets } from "../api/wallet";
import BalanceChart from "../components/charts/BalanceChart";
import {
  Amount,
  Button,
  Card,
  ConfirmDialog,
  DateText,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  Input,
  PageHeader,
  Select,
  Skeleton,
  SkeletonRows,
} from "../components/ui";
import { useToast } from "../context/ToastContext";
import { DEBT_TYPES, debtProgress, durationLabel, errorMessage, money, monthsFromNow, percent } from "../utils/format";

function BackLink() {
  return (
    <Link to="/debts" className="card-foot-link back-link">
      <Icon name="arrowLeft" size={14} /> Borçlar
    </Link>
  );
}

export default function DebtDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [debt, setDebt] = useState(null);
  const [wallets, setWallets] = useState([]);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [d, w] = await Promise.all([getDebt(id), getWallets()]);
      setDebt(d);
      setWallets(w);
    } catch (err) {
      setError(errorMessage(err, "Borç yüklenemedi."));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      await deleteDebt(id);
      toast.success("Borç silindi.");
      navigate("/debts");
    } catch (err) {
      toast.error(errorMessage(err, "Borç silinemedi."));
      setBusy(false);
    }
  };

  if (error && !debt) {
    return (
      <>
        <BackLink />
        <ErrorState message={error} onRetry={load} />
      </>
    );
  }
  if (!debt) return <DetailsSkeleton />;

  const progress = debtProgress(debt);
  const closed = debt.currentBalance <= 0;
  const paidPrincipal = Math.max(0, debt.principal - debt.currentBalance);
  const meta = [
    DEBT_TYPES[debt.type],
    `aylık ${percent(debt.interestRate)} faiz`,
    debt.type === "loan" && debt.termMonths ? `${debt.termMonths} ay vade` : null,
    debt.type === "credit_card" && debt.minPaymentRate !== null ? `asgari ödeme ${percent(debt.minPaymentRate)}` : null,
    debt.wallet ? `ödeme cüzdanı: ${debt.wallet.name}` : null,
  ].filter(Boolean);

  return (
    <>
      <BackLink />
      <PageHeader
        title={debt.name}
        description={meta.join(" · ")}
        actions={
          <Button variant="danger-outline" onClick={() => setConfirmDelete(true)}>
            Borcu sil
          </Button>
        }
      />

      <section className="card debt-summary" aria-label="Borç özeti">
        <div className="debt-summary-figures">
          <div className="metric">
            <span className="metric-label">Kalan borç</span>
            <Amount value={debt.currentBalance} size="xl" />
          </div>
          <div className="metric">
            <span className="metric-label">Başlangıç</span>
            <Amount value={debt.principal} size="lg" className="muted" />
          </div>
          <div className="metric">
            <span className="metric-label">Ödenen anapara</span>
            <Amount value={paidPrincipal} size="lg" className="muted" />
          </div>
          <div className="metric">
            <span className="metric-label">Yapılan ödeme</span>
            <span className="amount-lg muted">{debt.payments.length}</span>
          </div>
        </div>
        <div>
          <div className="share-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Geri ödeme ilerlemesi">
            <div className="share-fill" style={{ width: `${progress}%` }} />
          </div>
          <p className="xsmall subtle" style={{ marginTop: 6 }}>
            {closed ? "Borç tamamen kapandı." : `Anaparanın %${progress} kadarı ödendi.`}
          </p>
        </div>
      </section>

      <div className="debt-grid">
        <Simulation debt={debt} closed={closed} />
        <div className="stack">
          <PaymentForm debt={debt} wallets={wallets} closed={closed} onPaid={load} />
          <PaymentHistory payments={debt.payments} />
        </div>
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Borç silinsin mi?"
          message="Bu borç ve tüm ödeme geçmişi kalıcı olarak silinecek. Cüzdanlardan daha önce düşülen ödemeler geri alınmaz."
          busy={busy}
          onConfirm={remove}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}

function PaymentForm({ debt, wallets, closed, onPaid }) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [walletId, setWalletId] = useState(debt.walletId ? String(debt.walletId) : "");
  const [fieldError, setFieldError] = useState("");
  const [paying, setPaying] = useState(false);

  const pay = async (e) => {
    e.preventDefault();
    if (!(Number(amount) > 0)) return setFieldError("Geçerli bir ödeme tutarı girin.");
    setFieldError("");
    setPaying(true);
    try {
      const res = await addPayment(debt.id, { amount: Number(amount), walletId: walletId ? Number(walletId) : undefined });
      toast.success(
        res.capped
          ? `Ödeme kalan borçla sınırlandı (${money(res.payment.amount)}). Borç kapandı.`
          : `${money(res.payment.amount)} ödeme kaydedildi.`
      );
      setAmount("");
      await onPaid();
    } catch (err) {
      toast.error(errorMessage(err, "Ödeme kaydedilemedi."));
    } finally {
      setPaying(false);
    }
  };

  return (
    <Card title="Ödeme kaydet">
      {closed ? (
        <div className="alert alert-ok" role="status">Bu borç tamamen ödendi.</div>
      ) : (
        <form className="form" onSubmit={pay} noValidate>
          <Field label="Tutar (₺)" error={fieldError}>
            {(a) => <Input {...a} numeric type="number" inputMode="decimal" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />}
          </Field>
          <Field
            label="Düşülecek cüzdan"
            hint={debt.type === "loan" ? "Ödeme önce o ayın faizini karşılar, kalanı anaparayı düşürür." : "Ödeme ekstre borcunu doğrudan düşürür."}
          >
            {(a) => (
              <Select {...a} value={walletId} onChange={(e) => setWalletId(e.target.value)}>
                <option value="">Cüzdandan düşme</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>{w.name} · {money(w.balance)}</option>
                ))}
              </Select>
            )}
          </Field>
          <Button type="submit" variant="primary" loading={paying}>
            Ödemeyi kaydet
          </Button>
        </form>
      )}
    </Card>
  );
}

function Simulation({ debt, closed }) {
  const toast = useToast();
  const [baseline, setBaseline] = useState(null); // varsayılan plan (taksit / asgari ödeme)
  const [custom, setCustom] = useState(null);
  const [payment, setPayment] = useState("");
  const [loading, setLoading] = useState(!closed);
  const [running, setRunning] = useState(false);
  const [showPlan, setShowPlan] = useState(false);

  // sayfa açılınca ve her ödemeden sonra varsayılan plan yeniden hesaplanır
  useEffect(() => {
    if (closed) return;
    let cancelled = false;
    setLoading(true);
    simulateDebt(debt.id, {})
      .then((r) => !cancelled && setBaseline(r))
      .catch((err) => !cancelled && toast.error(errorMessage(err, "Ödeme planı hesaplanamadı.")))
      .finally(() => !cancelled && setLoading(false));
    setCustom(null);
    return () => {
      cancelled = true;
    };
  }, [debt.id, debt.currentBalance, closed, toast]);

  const run = async (e) => {
    e.preventDefault();
    if (!(Number(payment) > 0)) return;
    setRunning(true);
    try {
      setCustom(await simulateDebt(debt.id, { monthlyPayment: Number(payment) }));
      setShowPlan(false);
    } catch (err) {
      toast.error(errorMessage(err, "Simülasyon yapılamadı."));
    } finally {
      setRunning(false);
    }
  };

  const sim = custom || baseline;
  const baselineLabel = debt.type === "loan" ? "kalan vadeye göre taksit" : "asgari ödeme";

  return (
    <Card title="Geri ödeme simülasyonu" description={custom ? `Aylık ${money(custom.monthlyPayment)} ödeme ile` : `Mevcut plan: ${baselineLabel}`}>
      {closed ? (
        <EmptyState title="Simüle edilecek borç kalmadı" />
      ) : (
        <div className="stack">
          <form className="sim-form" onSubmit={run}>
            <Field label="Farklı bir aylık ödeme deneyin (₺)">
              {(a) => (
                <Input {...a} numeric type="number" inputMode="decimal" step="0.01" min="0" value={payment} onChange={(e) => setPayment(e.target.value)} placeholder={baseline ? String(baseline.monthlyPayment) : ""} />
              )}
            </Field>
            <Button type="submit" loading={running} disabled={!(Number(payment) > 0)}>
              Hesapla
            </Button>
            {custom && (
              <Button variant="ghost" onClick={() => { setCustom(null); setPayment(""); }}>
                Mevcut plana dön
              </Button>
            )}
          </form>

          {loading && !sim && (
            <div role="status" aria-label="Plan hesaplanıyor" className="stack">
              <Skeleton height={44} />
              <Skeleton height={180} />
            </div>
          )}

          {sim && !sim.payoffPossible && sim.months === 0 && (
            <div className="alert alert-error" role="alert">
              <span>
                Bu ödeme aylık faizi bile karşılamıyor; borç hiç kapanmaz.
                {sim.minimumRequiredPayment ? <> En az <strong className="tnum">{money(sim.minimumRequiredPayment)}</strong> ödemeniz gerekir.</> : null}
              </span>
            </div>
          )}

          {sim && sim.months > 0 && (
            <>
              <dl className="sim-stats">
                <div><dt>Aylık ödeme</dt><dd><Amount value={sim.monthlyPayment} /></dd></div>
                <div>
                  <dt>Kapanış</dt>
                  <dd>{sim.payoffPossible ? `${monthsFromNow(sim.months)}` : "600 ayda kapanmıyor"}</dd>
                  <span className="subtle xsmall">{durationLabel(sim.months)}</span>
                </div>
                <div><dt>Toplam ödeme</dt><dd><Amount value={sim.totalPaid} /></dd></div>
                <div><dt>Toplam faiz</dt><dd><Amount value={sim.totalInterest} /></dd></div>
              </dl>

              {custom && baseline && baseline.months > 0 && <Comparison base={baseline} next={custom} />}

              <BalanceChart start={debt.currentBalance} history={sim.history} />

              <div>
                <Button variant="ghost" size="sm" onClick={() => setShowPlan((s) => !s)} aria-expanded={showPlan}>
                  {showPlan ? "Ödeme planını gizle" : `Ödeme planını göster (${sim.history.length} ay)`}
                </Button>
                {showPlan && (
                  <div className="table-wrap plan-table">
                    <table className="table compact">
                      <thead>
                        <tr><th>Ay</th><th className="num">Ödeme</th><th className="num">Faiz</th><th className="num">Anapara</th><th className="num">Kalan</th></tr>
                      </thead>
                      <tbody>
                        {sim.history.map((h) => (
                          <tr key={h.month}>
                            <td className="tx-date">{monthsFromNow(h.month)}</td>
                            <td className="num">{money(h.payment)}</td>
                            <td className="num muted">{money(h.interest)}</td>
                            <td className="num muted">{money(h.principal)}</td>
                            <td className="num">{money(h.remainingBalance)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </Card>
  );
}

function Comparison({ base, next }) {
  const monthDiff = base.months - next.months;
  const interestDiff = base.totalInterest - next.totalInterest;
  if (!next.payoffPossible || (monthDiff === 0 && Math.abs(interestDiff) < 0.01)) return null;
  const faster = monthDiff > 0;
  return (
    <p className="sim-compare">
      Mevcut plana göre{" "}
      <strong>{durationLabel(Math.abs(monthDiff))} {faster ? "erken" : "geç"}</strong> kapanır ve{" "}
      <strong className="tnum">{money(Math.abs(interestDiff))}</strong> {interestDiff > 0 ? "daha az" : "daha fazla"} faiz ödersiniz.
    </p>
  );
}

function PaymentHistory({ payments }) {
  return (
    <Card title="Ödeme geçmişi" flush>
      {payments.length === 0 ? (
        <EmptyState title="Henüz ödeme yapılmadı">Kaydettiğiniz ödemeler faiz ve anapara payıyla burada listelenir.</EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Tarih</th><th className="num">Faiz</th><th className="num">Anapara</th><th className="num">Ödeme</th></tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="tx-date"><DateText value={p.paidAt} /></td>
                  <td className="num muted">{p.interestPart === null ? "—" : money(p.interestPart)}</td>
                  <td className="num muted">{p.principalPart === null ? "—" : money(p.principalPart)}</td>
                  <td className="num"><Amount value={p.amount} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function DetailsSkeleton() {
  return (
    <div className="stack" role="status" aria-label="Borç yükleniyor">
      <Skeleton width={80} />
      <Skeleton width={220} height={24} />
      <div className="card">
        <Skeleton width={180} height={36} />
        <Skeleton height={4} style={{ marginTop: 20 }} />
      </div>
      <div className="debt-grid">
        <div className="card"><Skeleton height={240} /></div>
        <div className="card"><SkeletonRows rows={3} columns={["40%", "20%"]} /></div>
      </div>
    </div>
  );
}
