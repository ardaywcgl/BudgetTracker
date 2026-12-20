import { useCallback, useEffect, useState } from "react";
import { createWallet, deleteWallet, getWallets, updateWallet } from "../api/wallet";
import WalletCard from "../components/WalletCard";
import { ConfirmDialog, EmptyState, ErrorState, Loading, Modal } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { errorMessage, money, WALLET_TYPES } from "../utils/format";

function WalletForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || "",
    type: initial?.type || "cash",
    balance: initial?.balance ?? 0,
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("Cüzdan adı gerekli");
    setSaving(true);
    try {
      await onSubmit({ name: form.name.trim(), type: form.type, balance: Number(form.balance) || 0 });
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <label>Ad<input value={form.name} onChange={set("name")} maxLength={60} required autoFocus /></label>
      <label>Tür
        <select value={form.type} onChange={set("type")}>
          {Object.entries(WALLET_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label>
        {initial ? "Bakiye (elle düzeltme)" : "Başlangıç bakiyesi (₺)"}
        <input type="number" step="0.01" value={form.balance} onChange={set("balance")} />
      </label>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>Vazgeç</button>
        <button className="btn btn-primary" disabled={saving}>{saving ? "Kaydediliyor…" : "Kaydet"}</button>
      </div>
    </form>
  );
}

export default function Wallets() {
  const toast = useToast();
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setWallets(await getWallets());
    } catch (err) {
      setError(errorMessage(err, "Cüzdanlar yüklenemedi."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (payload) => {
    if (editing?.id) {
      await updateWallet(editing.id, payload);
      toast.success("Cüzdan güncellendi");
    } else {
      await createWallet(payload);
      toast.success("Cüzdan eklendi");
    }
    setEditing(null);
    load();
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteWallet(deleting.id);
      toast.success("Cüzdan silindi");
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err, "Cüzdan silinemedi."));
    } finally {
      setBusy(false);
    }
  };

  const total = wallets.reduce((s, w) => s + w.balance, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Cüzdanlar</h1>
          {!loading && wallets.length > 0 && <p className="muted">Toplam bakiye: <strong>{money(total)}</strong></p>}
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({})}>+ Cüzdan ekle</button>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {loading ? (
        <Loading />
      ) : wallets.length === 0 && !error ? (
        <div className="card"><EmptyState title="Henüz cüzdan yok">Nakit, banka hesabı veya kredi kartı ekleyerek başlayın.</EmptyState></div>
      ) : (
        <div className="grid-cards">
          {wallets.map((w) => <WalletCard key={w.id} wallet={w} onEdit={setEditing} onDelete={setDeleting} />)}
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? "Cüzdanı düzenle" : "Yeni cüzdan"} onClose={() => setEditing(null)}>
          <WalletForm initial={editing.id ? editing : null} onSubmit={handleSubmit} onCancel={() => setEditing(null)} />
        </Modal>
      )}
      {deleting && (
        <ConfirmDialog
          title="Cüzdanı sil"
          message={`"${deleting.name}" silinsin mi? Bağlı işlemler ve borçlar silinmez, sadece cüzdan bağlantısı kalkar.`}
          busy={busy}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
