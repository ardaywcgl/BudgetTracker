import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { createDebt, deleteDebt, getDebts } from "../api/debt";
import { getWallets } from "../api/wallet";
import {
  Amount,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
  Skeleton,
} from "../components/ui";
import { useToast } from "../context/ToastContext";
import { DEBT_TYPES, debtProgress, errorMessage, percent } from "../utils/format";

const TYPE_OPTIONS = [
  { value: "loan", label: "Kredi" },
  { value: "credit_card", label: "Kredi kartı" },
];

function DebtForm({ wallets, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: "", type: "loan", principal: "", interestPct: "", termMonths: "", minPct: "", walletId: "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const isLoan = form.type === "loan";

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    const next = {};
    if (!form.name.trim()) next.name = "Borç adı gerekli.";
    if (!(Number(form.principal) > 0)) next.principal = "Tutar 0'dan büyük olmalı.";
    const rate = Number(form.interestPct || 0);
    if (!(rate >= 0 && rate <= 100)) next.interestPct = "0 ile 100 arasında olmalı.";
    if (isLoan && !(Number.isInteger(Number(form.termMonths)) && Number(form.termMonths) >= 1)) next.termMonths = "Vadeyi ay olarak girin.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await onSubmit({
        name: form.name.trim(),
        type: form.type,
        principal: Number(form.principal),
        interestRate: rate / 100, // yüzde → kesir (API aylık oranı kesir olarak bekler)
        termMonths: isLoan ? Number(form.termMonths) : undefined,
        minPaymentRate: !isLoan && form.minPct ? Number(form.minPct) / 100 : undefined,
        walletId: form.walletId ? Number(form.walletId) : null,
      });
    } catch (err) {
      setFormError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      {formError && <div className="alert alert-error" role="alert">{formError}</div>}
      <Segmented name="debt-type" label="Borç türü" value={form.type} onChange={(v) => setForm((f) => ({ ...f, type: v }))} options={TYPE_OPTIONS} />
      <Field label="Ad" error={errors.name}>
        {(a) => <Input {...a} value={form.name} onChange={set("name")} maxLength={80} placeholder={isLoan ? "örn. İhtiyaç kredisi" : "örn. Bonus kart ekstresi"} />}
      </Field>
      <div className="grid-2">
        <Field label={isLoan ? "Kalan anapara (₺)" : "Güncel borç (₺)"} error={errors.principal}>
          {(a) => <Input {...a} numeric type="number" inputMode="decimal" step="0.01" min="0" value={form.principal} onChange={set("principal")} placeholder="0,00" />}
        </Field>
        <Field label="Aylık faiz (%)" error={errors.interestPct} hint="Aylık akdi faiz, örn. 3,49">
          {(a) => <Input {...a} numeric type="number" inputMode="decimal" step="0.01" min="0" max="100" value={form.interestPct} onChange={set("interestPct")} placeholder="0" />}
        </Field>
      </div>
      {isLoan ? (
        <Field label="Kalan vade (ay)" error={errors.termMonths}>
          {(a) => <Input {...a} numeric type="number" step="1" min="1" max="600" value={form.termMonths} onChange={set("termMonths")} placeholder="24" />}
        </Field>
      ) : (
        <Field label="Asgari ödeme oranı (%)" hint="Boş bırakılırsa %20 kabul edilir.">
          {(a) => <Input {...a} numeric type="number" step="0.01" min="0" max="100" value={form.minPct} onChange={set("minPct")} placeholder="20" />}
        </Field>
      )}
      <Field label="Ödeme cüzdanı" hint="Ödemeler bu cüzdanın bakiyesinden düşülür. İsteğe bağlı.">
        {(a) => (
          <Select {...a} value={form.walletId} onChange={set("walletId")}>
            <option value="">Seçilmedi</option>
            {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
        )}
      </Field>
      <div className="form-actions">
        <Button onClick={onCancel} disabled={saving}>Vazgeç</Button>
        <Button type="submit" variant="primary" loading={saving}>Borcu ekle</Button>
      </div>
    </form>
  );
}

function DebtRow({ debt, onDelete }) {
  const progress = debtProgress(debt);
  const closed = debt.currentBalance <= 0;
  return (
    <article className="card debt-tile">
      <div className="wallet-tile-head">
        <div>
          <h3><Link to={`/debts/${debt.id}`} className="link-quiet">{debt.name}</Link></h3>
          <span className="subtle small">
            {DEBT_TYPES[debt.type] || debt.type} · aylık {percent(debt.interestRate)} faiz
            {debt.type === "loan" && debt.termMonths ? ` · ${debt.termMonths} ay` : ""}
          </span>
        </div>
        <div className="row gap-sm">
          {closed && <span className="tag tag-ok">Kapandı</span>}
          <Button variant="ghost" size="sm" icon className="btn-ghost-danger wallet-tile-actions" onClick={() => onDelete(debt)} aria-label={`${debt.name} borcunu sil`}>
            <Icon name="trash" size={14} />
          </Button>
        </div>
      </div>

      <div className="debt-figures">
        <div className="metric">
          <span className="metric-label">Kalan</span>
          <Amount value={debt.currentBalance} size="lg" />
        </div>
        <div className="metric">
          <span className="metric-label">Başlangıç</span>
          <Amount value={debt.principal} className="muted" />
        </div>
      </div>

      <div>
        <div className="share-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Geri ödeme ilerlemesi">
          <div className="share-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="row between xsmall subtle" style={{ marginTop: 6 }}>
          <span>%{progress} ödendi</span>
          {debt.wallet && <span>{debt.wallet.name}</span>}
        </div>
      </div>

      <Link to={`/debts/${debt.id}`} className="card-foot-link">
        Ödeme ve simülasyon <Icon name="arrowRight" size={14} />
      </Link>
    </article>
  );
}

export default function Debts() {
  const toast = useToast();
  const [debts, setDebts] = useState(null);
  const [wallets, setWallets] = useState([]);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const [d, w] = await Promise.all([getDebts(), getWallets()]);
      setDebts(d);
      setWallets(w);
    } catch (err) {
      setError(errorMessage(err, "Borçlar yüklenemedi."));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (payload) => {
    await createDebt(payload);
    toast.success("Borç eklendi.");
    setCreating(false);
    load();
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteDebt(deleting.id);
      toast.success("Borç silindi.");
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err, "Borç silinemedi."));
    } finally {
      setBusy(false);
    }
  };

  const active = (debts || []).filter((d) => d.currentBalance > 0);
  const remaining = active.reduce((s, d) => s + d.currentBalance, 0);
  const principal = (debts || []).reduce((s, d) => s + d.principal, 0);
  const paid = (debts || []).reduce((s, d) => s + Math.max(0, d.principal - d.currentBalance), 0);

  return (
    <>
      <PageHeader
        title="Borçlar"
        description="Kredi ve kart borçlarınızı takip edin, farklı aylık ödemelerle kapanış süresini simüle edin."
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={14} />
            Borç ekle
          </Button>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}

      {!debts && !error && (
        <div className="grid-cards" role="status" aria-label="Borçlar yükleniyor">
          {[0, 1].map((i) => (
            <div className="card debt-tile" key={i}>
              <Skeleton width="50%" />
              <Skeleton width="70%" height={10} />
              <Skeleton width="40%" height={28} style={{ marginTop: 8 }} />
              <Skeleton height={4} />
            </div>
          ))}
        </div>
      )}

      {debts && debts.length === 0 && (
        <div className="card">
          <EmptyState title="Kayıtlı borç yok" action={<Button size="sm" variant="primary" onClick={() => setCreating(true)}>Borç ekle</Button>}>
            Bir kredi veya kart borcu ekleyin; ödeme yaptıkça kalan tutar ve faiz payı otomatik hesaplansın.
          </EmptyState>
        </div>
      )}

      {debts && debts.length > 0 && (
        <>
          <section className="card summary-strip" aria-label="Borç özeti">
            <div>
              <span className="metric-label">Kalan toplam</span>
              <Amount value={remaining} size="lg" />
            </div>
            <div>
              <span className="metric-label">Bugüne kadar ödenen anapara</span>
              <Amount value={paid} size="lg" />
            </div>
            <div>
              <span className="metric-label">Aktif borç</span>
              <span className="amount-lg">{active.length}<span className="subtle small"> / {debts.length}</span></span>
              {principal > 0 && <span className="subtle xsmall">Anaparanın %{Math.round((paid / principal) * 100)} kadarı ödendi</span>}
            </div>
          </section>
          <div className="grid-cards">
            {debts.map((d) => <DebtRow key={d.id} debt={d} onDelete={setDeleting} />)}
          </div>
        </>
      )}

      {creating && (
        <Modal title="Yeni borç" onClose={() => setCreating(false)}>
          <DebtForm wallets={wallets} onSubmit={handleCreate} onCancel={() => setCreating(false)} />
        </Modal>
      )}
      {deleting && (
        <ConfirmDialog
          title="Borç silinsin mi?"
          message={`"${deleting.name}" ve tüm ödeme geçmişi kalıcı olarak silinecek. Cüzdanlardan daha önce düşülen ödemeler geri alınmaz.`}
          busy={busy}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
