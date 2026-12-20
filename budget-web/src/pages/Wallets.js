import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { createWallet, deleteWallet, getWallets, updateWallet } from "../api/wallet";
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
  Skeleton,
} from "../components/ui";
import { useToast } from "../context/ToastContext";
import { errorMessage, WALLET_TYPES } from "../utils/format";

const TYPE_OPTIONS = Object.entries(WALLET_TYPES).map(([value, label]) => ({ value, label }));

function WalletForm({ initial, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || "",
    type: initial?.type || "bank_account",
    balance: initial?.balance ?? "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    const next = {};
    if (!form.name.trim()) next.name = "Cüzdan adı gerekli.";
    if (form.balance !== "" && !Number.isFinite(Number(form.balance))) next.balance = "Geçerli bir tutar girin.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSubmit({ name: form.name.trim(), type: form.type, balance: Number(form.balance) || 0 });
    } catch (err) {
      setFormError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={submit} noValidate>
      {formError && <div className="alert alert-error" role="alert">{formError}</div>}
      <Field label="Ad" error={errors.name}>
        {(a) => <Input {...a} value={form.name} onChange={set("name")} maxLength={60} placeholder="örn. Maaş hesabı" />}
      </Field>
      <div className="field">
        <span className="field-label" id="wallet-type">Tür</span>
        <Segmented name="wallet-type" label="Cüzdan türü" value={form.type} onChange={(v) => setForm((f) => ({ ...f, type: v }))} options={TYPE_OPTIONS} />
      </div>
      <Field
        label={initial ? "Bakiye (₺)" : "Başlangıç bakiyesi (₺)"}
        error={errors.balance}
        hint={
          initial
            ? "Elle düzeltme işlem geçmişini değiştirmez."
            : form.type === "credit_card"
              ? "Kart borcunuzu eksi değer olarak girin, örn. -2500."
              : "Boş bırakırsanız 0 olarak başlar."
        }
      >
        {(a) => <Input {...a} numeric type="number" inputMode="decimal" step="0.01" value={form.balance} onChange={set("balance")} placeholder="0,00" />}
      </Field>
      <div className="form-actions">
        <Button onClick={onCancel} disabled={saving}>Vazgeç</Button>
        <Button type="submit" variant="primary" loading={saving}>
          {initial ? "Değişiklikleri kaydet" : "Cüzdanı ekle"}
        </Button>
      </div>
    </form>
  );
}

function WalletTile({ wallet, onEdit, onDelete }) {
  return (
    <article className="card wallet-tile">
      <div className="wallet-tile-head">
        <div>
          <h3>{wallet.name}</h3>
          <span className="subtle small">{WALLET_TYPES[wallet.type] || wallet.type}</span>
        </div>
        <div className="row gap-sm wallet-tile-actions">
          <Button variant="ghost" size="sm" icon onClick={() => onEdit(wallet)} aria-label={`${wallet.name} cüzdanını düzenle`}>
            <Icon name="edit" size={14} />
          </Button>
          <Button variant="ghost" size="sm" icon className="btn-ghost-danger" onClick={() => onDelete(wallet)} aria-label={`${wallet.name} cüzdanını sil`}>
            <Icon name="trash" size={14} />
          </Button>
        </div>
      </div>
      <Amount value={wallet.balance} tone="auto" size="lg" />
      <Link to={`/records?walletId=${wallet.id}&month=all`} className="card-foot-link">
        İşlemleri gör <Icon name="arrowRight" size={14} />
      </Link>
    </article>
  );
}

export default function Wallets() {
  const toast = useToast();
  const [wallets, setWallets] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      setWallets(await getWallets());
    } catch (err) {
      setError(errorMessage(err, "Cüzdanlar yüklenemedi."));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (payload) => {
    if (editing?.id) {
      await updateWallet(editing.id, payload);
      toast.success("Cüzdan güncellendi.");
    } else {
      await createWallet(payload);
      toast.success("Cüzdan eklendi.");
    }
    setEditing(null);
    load();
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteWallet(deleting.id);
      toast.success("Cüzdan silindi.");
      setDeleting(null);
      load();
    } catch (err) {
      toast.error(errorMessage(err, "Cüzdan silinemedi."));
    } finally {
      setBusy(false);
    }
  };

  const assets = (wallets || []).reduce((s, w) => s + Math.max(0, w.balance), 0);
  const liabilities = (wallets || []).reduce((s, w) => s + Math.min(0, w.balance), 0);

  return (
    <>
      <PageHeader
        title="Cüzdanlar"
        description="Banka hesapları, nakit ve kredi kartları. İşlemler bağlı cüzdanın bakiyesini otomatik günceller."
        actions={
          <Button variant="primary" onClick={() => setEditing({})}>
            <Icon name="plus" size={14} />
            Cüzdan ekle
          </Button>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}

      {!wallets && !error && (
        <div className="grid-cards" role="status" aria-label="Cüzdanlar yükleniyor">
          {[0, 1, 2].map((i) => (
            <div className="card wallet-tile" key={i}>
              <Skeleton width="50%" />
              <Skeleton width={72} height={10} />
              <Skeleton width="60%" height={28} style={{ marginTop: 8 }} />
            </div>
          ))}
        </div>
      )}

      {wallets && wallets.length === 0 && (
        <div className="card">
          <EmptyState
            title="Henüz cüzdan yok"
            action={<Button size="sm" variant="primary" onClick={() => setEditing({})}>Cüzdan ekle</Button>}
          >
            Nakit, banka hesabı veya kredi kartı ekleyin; işlemleriniz bakiyeye otomatik yansısın.
          </EmptyState>
        </div>
      )}

      {wallets && wallets.length > 0 && (
        <>
          <section className="card summary-strip" aria-label="Cüzdan özeti">
            <div>
              <span className="metric-label">Varlıklar</span>
              <Amount value={assets} size="lg" />
            </div>
            <div>
              <span className="metric-label">Eksi bakiyeler</span>
              <Amount value={liabilities} tone="auto" size="lg" />
            </div>
            <div>
              <span className="metric-label">Net bakiye</span>
              <Amount value={assets + liabilities} tone="auto" size="lg" />
            </div>
          </section>
          <div className="grid-cards">
            {wallets.map((w) => (
              <WalletTile key={w.id} wallet={w} onEdit={setEditing} onDelete={setDeleting} />
            ))}
          </div>
        </>
      )}

      {editing && (
        <Modal title={editing.id ? "Cüzdanı düzenle" : "Yeni cüzdan"} onClose={() => setEditing(null)}>
          <WalletForm initial={editing.id ? editing : null} onSubmit={handleSubmit} onCancel={() => setEditing(null)} />
        </Modal>
      )}
      {deleting && (
        <ConfirmDialog
          title="Cüzdan silinsin mi?"
          message={`"${deleting.name}" silinecek. Bağlı işlemler ve borçlar silinmez; yalnızca bu cüzdanla bağlantıları kalkar.`}
          busy={busy}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
