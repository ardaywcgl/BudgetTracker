import { useState } from "react";
import { createCategory } from "../api/category";
import { errorMessage, toDateInput, todayInput } from "../utils/format";
import { Button, Field, Input, Segmented, Select } from "./ui";

const TYPE_OPTIONS = [
  { value: "expense", label: "Gider", tone: "expense" },
  { value: "income", label: "Gelir", tone: "income" },
];

export default function RecordForm({ initial, categories, wallets, onCategoryCreated, onSubmit, onCancel, onDelete }) {
  const [form, setForm] = useState({
    type: initial?.type || "expense",
    amount: initial?.amount ?? "",
    date: initial ? toDateInput(initial.date) : todayInput(),
    categoryId: initial?.categoryId ?? "",
    walletId: initial?.walletId ?? "",
    note: initial?.note || "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [newCat, setNewCat] = useState(null); // null = kapalı, string = açık
  const [addingCat, setAddingCat] = useState(false);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const addCategory = async () => {
    setAddingCat(true);
    try {
      const cat = await createCategory(newCat.trim());
      onCategoryCreated(cat);
      setForm((f) => ({ ...f, categoryId: cat.id }));
      setErrors((x) => ({ ...x, categoryId: undefined }));
      setNewCat(null);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setAddingCat(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError("");
    const next = {};
    if (!(Number(form.amount) > 0)) next.amount = "Tutar 0'dan büyük olmalı.";
    if (!form.date) next.date = "Tarih seçin.";
    if (!form.categoryId) next.categoryId = "Bir kategori seçin.";
    setErrors(next);
    if (Object.keys(next).length) return;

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
      setFormError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="form" noValidate>
      {formError && <div className="alert alert-error" role="alert">{formError}</div>}

      <Segmented
        name="type"
        label="İşlem türü"
        value={form.type}
        onChange={(v) => setForm((f) => ({ ...f, type: v }))}
        options={TYPE_OPTIONS}
      />

      <div className="grid-2">
        <Field label="Tutar (₺)" error={errors.amount}>
          {(a) => (
            <Input {...a} numeric type="number" inputMode="decimal" step="0.01" min="0" value={form.amount} onChange={set("amount")} placeholder="0,00" />
          )}
        </Field>
        <Field label="Tarih" error={errors.date}>
          {(a) => <Input {...a} type="date" value={form.date} onChange={set("date")} />}
        </Field>
      </div>

      <Field label="Kategori" error={errors.categoryId}>
        {(a) => (
          <div className="row gap-sm">
            <Select {...a} value={form.categoryId} onChange={set("categoryId")}>
              <option value="">Seçin…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
            <Button onClick={() => setNewCat(newCat === null ? "" : null)} aria-expanded={newCat !== null}>
              Yeni
            </Button>
          </div>
        )}
      </Field>
      {newCat !== null && (
        <div className="row gap-sm">
          <Input
            aria-label="Yeni kategori adı"
            placeholder="Yeni kategori adı"
            value={newCat}
            maxLength={50}
            onChange={(e) => setNewCat(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (newCat.trim()) addCategory();
              }
            }}
          />
          <Button variant="primary" onClick={addCategory} disabled={!newCat.trim()} loading={addingCat}>
            Ekle
          </Button>
        </div>
      )}

      <Field label="Cüzdan" hint="Seçilirse tutar cüzdan bakiyesine yansır.">
        {(a) => (
          <Select {...a} value={form.walletId} onChange={set("walletId")}>
            <option value="">Cüzdan yok</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </Select>
        )}
      </Field>

      <Field label="Not">
        {(a) => <Input {...a} value={form.note} onChange={set("note")} maxLength={255} placeholder="İsteğe bağlı, örn. Migros haftalık alışveriş" />}
      </Field>

      <div className="form-actions">
        {initial && onDelete && (
          <Button variant="danger-outline" onClick={() => onDelete(initial)} disabled={saving} style={{ marginRight: "auto" }}>
            Sil
          </Button>
        )}
        <Button onClick={onCancel} disabled={saving}>Vazgeç</Button>
        <Button type="submit" variant="primary" loading={saving}>
          {initial ? "Değişiklikleri kaydet" : "İşlemi ekle"}
        </Button>
      </div>
    </form>
  );
}
