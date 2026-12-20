import { useCallback, useEffect, useState } from "react";
import { createDebt, deleteDebt, getDebts } from "../api/debt";
import { getWallets } from "../api/wallet";
import DebtCard from "../components/DebtCard";
import { ConfirmDialog, EmptyState, ErrorState, Loading, Modal } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { errorMessage, money } from "../utils/format";

function DebtForm({ wallets, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: "", type: "loan", principal: "", interestPct: "", termMonths: "", minPct: "", walletId: "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const isLoan = form.type === "loan";

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!(Number(form.principal) > 0)) return setError("Anapara 0'dan büyük olmalı");
    if (isLoan && !(Number(form.termMonths) >= 1)) return setError("Kredi için vade (ay) girin");
    setSaving(true);
    try {
      await onSubmit({
        name: form.name.trim(),
        type: form.type,
        principal: Number(form.principal),
        interestRate: (Number(form.interestPct) || 0) / 100, // % → kesir
        termMonths: isLoan ? Number(form.termMonths) : undefined,
        minPaymentRate: !isLoan && form.minPct ? Number(form.minPct) / 100 : undefined,
        walletId: form.walletId ? Number(form.walletId) : null,
      });
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <label>Ad<input value={form.name} onChange={set("name")} maxLength={80} required autoFocus placeholder="örn. İhtiyaç kredisi" /></label>
      <label>Tür
        <select value={form.type} onChange={set("type")}>
          <option value="loan">Kredi (sabit taksit)</option>
          <option value="credit_card">Kredi kartı borcu</option>
        </select>
      </label>
      <div className="grid-2">
        <label>Anapara / güncel borç (₺)<input type="number" step="0.01" min="0" value={form.principal} onChange={set("principal")} required /></label>
        <label>Aylık faiz (%)<input type="number" step="0.01" min="0" max="100" value={form.interestPct} onChange={set("interestPct")} placeholder="örn. 3" /></label>
      </div>
      {isLoan ? (
        <label>Vade (ay)<input type="number" step="1" min="1" max="600" value={form.termMonths} onChange={set("termMonths")} required /></label>
      ) : (
        <label>Asgari ödeme oranı (%)<input type="number" step="0.01" min="0" max="100" value={form.minPct} onChange={set("minPct")} placeholder="boşsa %20" /></label>
      )}
      <label>Ödemelerin düşüleceği cüzdan <span className="muted small">(isteğe bağlı)</span>
        <select value={form.walletId} onChange={set("walletId")}>
          <option value="">Seçilmedi</option>
          {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </label>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>Vazgeç</button>
        <button className="btn btn-primary" disabled={saving}>{saving ? "Kaydediliyor…" : "Kaydet"}</button>
      </div>
    </form>
  );
}

export default function Debts() {
  const toast = useToast();
  const [debts, setDebts] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [d, w] = await Promise.all([getDebts(), getWallets()]);
      setDebts(d);
      setWallets(w);
    } catch (err) {
      setError(errorMessage(err, "Borçlar yüklenemedi."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (payload) => {
    await createDebt(payload);
    toast.success("Borç eklendi");
    setCreating(false);
    load();
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteDebt(deleting.id);
      toast.success("Borç silindi");
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err, "Borç silinemedi."));
    } finally {
      setBusy(false);
    }
  };

  const totalRemaining = debts.reduce((s, d) => s + d.currentBalance, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Borçlar</h1>
          {!loading && debts.length > 0 && <p className="muted">Toplam kalan borç: <strong>{money(totalRemaining)}</strong></p>}
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>+ Borç ekle</button>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? (
        <Loading />
      ) : debts.length === 0 && !error ? (
        <div className="card"><EmptyState title="Kayıtlı borç yok">Kredi veya kredi kartı borcu ekleyerek ödeme planı simüle edebilirsiniz.</EmptyState></div>
      ) : (
        <div className="grid-cards">
          {debts.map((d) => <DebtCard key={d.id} debt={d} onDelete={setDeleting} />)}
        </div>
      )}

      {creating && (
        <Modal title="Yeni borç" onClose={() => setCreating(false)}>
          <DebtForm wallets={wallets} onSubmit={handleCreate} onCancel={() => setCreating(false)} />
        </Modal>
      )}
      {deleting && (
        <ConfirmDialog
          title="Borcu sil"
          message={`"${deleting.name}" ve tüm ödeme geçmişi silinsin mi? Cüzdanlardan düşülen ödemeler geri alınmaz.`}
          busy={busy}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
