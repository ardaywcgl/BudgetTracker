import { useState } from "react";
import { createCategory } from "../api/category";
import { errorMessage, toDateInput, todayInput } from "../utils/format";

export default function RecordForm({ initial, categories, wallets, onCategoryCreated, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    type: initial?.type || "expense",
    amount: initial?.amount ?? "",
    date: initial ? toDateInput(initial.date) : todayInput(),
    categoryId: initial?.categoryId ?? "",
    walletId: initial?.walletId ?? "",
    note: initial?.note || "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newCat, setNewCat] = useState(null); // null = kapalı, string = açık

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const addCategory = async () => {
    try {
      const cat = await createCategory(newCat);
      onCategoryCreated(cat);
      setForm((f) => ({ ...f, categoryId: cat.id }));
      setNewCat(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!(Number(form.amount) > 0)) return setError("Tutar 0'dan büyük olmalı");
    if (!form.categoryId) return setError("Kategori seçin");

    setSaving(true);
    try {
      await onSubmit({
        type: form.type,
        amount: Number(form.amount),
        date: form.date,
        categoryId: Number(form.categoryId),
        walletId: form.walletId ? Number(form.walletId) : null,
        note: form.note.trim() || null,
      });
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="form">
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      <div className="segmented" role="radiogroup" aria-label="İşlem türü">
        {[["expense", "Gider"], ["income", "Gelir"]].map(([v, label]) => (
          <label key={v} className={form.type === v ? `on on-${v}` : ""}>
            <input type="radio" name="type" value={v} checked={form.type === v} onChange={set("type")} />
            {label}
          </label>
        ))}
      </div>

      <div className="grid-2">
        <label>
          Tutar (₺)
          <input type="number" step="0.01" min="0" value={form.amount} onChange={set("amount")} required autoFocus />
        </label>
        <label>
          Tarih
          <input type="date" value={form.date} onChange={set("date")} required />
        </label>
      </div>

      <label>
        Kategori
        <div className="row gap-sm">
          <select value={form.categoryId} onChange={set("categoryId")} required>
            <option value="">Seçin…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button type="button" className="btn btn-sm" onClick={() => setNewCat(newCat === null ? "" : null)}>
            + Yeni
          </button>
        </div>
      </label>
      {newCat !== null && (
        <div className="row gap-sm">
          <input placeholder="Yeni kategori adı" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
          <button type="button" className="btn btn-sm btn-primary" onClick={addCategory} disabled={!newCat.trim()}>
            Ekle
          </button>
        </div>
      )}

      <label>
        Cüzdan <span className="muted small">(seçilirse bakiyeye yansır)</span>
        <select value={form.walletId} onChange={set("walletId")}>
          <option value="">Cüzdan yok</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </select>
      </label>

      <label>
        Not
        <input value={form.note} onChange={set("note")} maxLength={255} placeholder="İsteğe bağlı" />
      </label>

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>Vazgeç</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Kaydediliyor…" : initial ? "Güncelle" : "Kaydet"}
        </button>
      </div>
    </form>
  );
}
