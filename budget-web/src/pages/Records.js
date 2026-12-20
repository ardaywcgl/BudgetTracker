import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getCategories } from "../api/category";
import { createRecord, deleteRecord, getRecords, updateRecord } from "../api/record";
import { getWallets } from "../api/wallet";
import RecordCard from "../components/RecordCard";
import RecordForm from "../components/RecordForm";
import { ConfirmDialog, EmptyState, ErrorState, Loading, Modal } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { currentMonthInput, errorMessage, formatDate, money } from "../utils/format";

const EMPTY_FILTERS = { month: currentMonthInput(), type: "", categoryId: "", walletId: "", q: "" };

export default function Records() {
  const toast = useToast();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [records, setRecords] = useState([]);
  const [categories, setCategories] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  // Genel Bakış'taki "İşlem ekle" butonu formu açık getirir
  const [editing, setEditing] = useState(() => (location.state?.newRecord ? {} : null)); // null | {} (yeni) | record
  useEffect(() => {
    if (location.state?.newRecord) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([getCategories(), getWallets()])
      .then(([c, w]) => {
        setCategories(c);
        setWallets(w);
      })
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (filters.month) {
        const [y, m] = filters.month.split("-");
        params.year = y;
        params.month = Number(m);
      }
      if (filters.type) params.type = filters.type;
      if (filters.categoryId) params.categoryId = filters.categoryId;
      if (filters.walletId) params.walletId = filters.walletId;
      if (filters.q.trim()) params.q = filters.q.trim();
      setRecords(await getRecords(params));
    } catch (err) {
      setError(errorMessage(err, "İşlemler yüklenemedi."));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const t = setTimeout(loadRecords, filters.q ? 300 : 0); // arama için debounce
    return () => clearTimeout(t);
  }, [loadRecords, filters.q]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const r of records) r.type === "income" ? (income += r.amount) : (expense += r.amount);
    return { income, expense, net: income - expense };
  }, [records]);

  const setFilter = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const refreshWallets = () => getWallets().then(setWallets).catch(() => {});

  const handleSubmit = async (payload) => {
    if (editing?.id) {
      await updateRecord(editing.id, payload);
      toast.success("İşlem güncellendi");
    } else {
      await createRecord(payload);
      toast.success("İşlem eklendi");
    }
    setEditing(null);
    loadRecords();
    refreshWallets();
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteRecord(deleting.id);
      toast.success("İşlem silindi");
      setDeleting(null);
      loadRecords();
    } catch (err) {
      toast.error(errorMessage(err, "İşlem silinemedi."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>İşlemler</h1>
        <button className="btn btn-primary" onClick={() => setEditing({})}>+ İşlem ekle</button>
      </div>

      <section className="card filters">
        <label>Ay<input type="month" value={filters.month} onChange={setFilter("month")} /></label>
        <label>Tür
          <select value={filters.type} onChange={setFilter("type")}>
            <option value="">Tümü</option>
            <option value="income">Gelir</option>
            <option value="expense">Gider</option>
          </select>
        </label>
        <label>Kategori
          <select value={filters.categoryId} onChange={setFilter("categoryId")}>
            <option value="">Tümü</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>Cüzdan
          <select value={filters.walletId} onChange={setFilter("walletId")}>
            <option value="">Tümü</option>
            {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </label>
        <label>Not ara<input value={filters.q} onChange={setFilter("q")} placeholder="Notta ara…" /></label>
        <button className="btn btn-ghost" onClick={() => setFilters({ ...EMPTY_FILTERS, month: "" })}>Tüm zamanlar</button>
      </section>

      <section className="metrics metrics-3">
        <div className="card metric"><span className="muted small">Gelir</span><p className="amount-lg pos">{money(totals.income)}</p></div>
        <div className="card metric"><span className="muted small">Gider</span><p className="amount-lg neg">{money(totals.expense)}</p></div>
        <div className="card metric"><span className="muted small">Net ({records.length} işlem)</span><p className={`amount-lg ${totals.net < 0 ? "neg" : "pos"}`}>{money(totals.net)}</p></div>
      </section>

      {error && <ErrorState message={error} onRetry={loadRecords} />}

      <section className="card">
        {loading ? (
          <Loading />
        ) : records.length === 0 ? (
          <EmptyState title="Bu filtrelere uyan işlem yok">Filtreleri değiştirin veya yeni işlem ekleyin.</EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Tarih</th><th>Kategori / Not</th><th>Cüzdan</th><th className="num">Tutar</th><th /></tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <RecordCard key={r.id} record={r} onEdit={setEditing} onDelete={setDeleting} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <Modal title={editing.id ? "İşlemi düzenle" : "Yeni işlem"} onClose={() => setEditing(null)}>
          <RecordForm
            initial={editing.id ? editing : null}
            categories={categories}
            wallets={wallets}
            onCategoryCreated={(c) => setCategories((list) => [...list, c].sort((a, b) => a.name.localeCompare(b.name, "tr")))}
            onSubmit={handleSubmit}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="İşlemi sil"
          message={`${formatDate(deleting.date)} tarihli ${money(deleting.amount)} tutarındaki işlem silinsin mi? Bağlı cüzdan bakiyesi geri alınır.`}
          busy={busy}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
