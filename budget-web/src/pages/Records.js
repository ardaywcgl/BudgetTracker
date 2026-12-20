import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { getCategories } from "../api/category";
import { createRecord, deleteRecord, getRecords, updateRecord } from "../api/record";
import { getWallets } from "../api/wallet";
import RecordForm from "../components/RecordForm";
import RecordTable from "../components/RecordTable";
import {
  Amount,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  Modal,
  PageHeader,
  Segmented,
  Select,
  SkeletonRows,
} from "../components/ui";
import { useToast } from "../context/ToastContext";
import { currentMonthInput, errorMessage, formatDate, lastMonths, money, monthLabel, parseMonth } from "../utils/format";

const ALL = "all";
const PERIODS = lastMonths(currentMonthInput(), 24).reverse();
const TYPE_FILTERS = [
  { value: "", label: "Tümü" },
  { value: "income", label: "Gelir" },
  { value: "expense", label: "Gider" },
];

// Filtreler URL'de tutulur: paylaşılabilir ve geri tuşuyla uyumlu (/records?walletId=2&month=all)
function useFilters() {
  const [params, setParams] = useSearchParams();
  const filters = {
    month: params.get("month") || currentMonthInput(),
    type: params.get("type") || "",
    categoryId: params.get("categoryId") || "",
    walletId: params.get("walletId") || "",
    q: params.get("q") || "",
  };
  const setFilter = useCallback(
    (key, value) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        { replace: true }
      ),
    [setParams]
  );
  const reset = () => setParams({}, { replace: true });
  const active = filters.type || filters.categoryId || filters.walletId || filters.q || filters.month !== currentMonthInput();
  return { filters, setFilter, reset, active };
}

export default function Records() {
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const { filters, setFilter, reset, active } = useFilters();

  const [records, setRecords] = useState(null);
  const [categories, setCategories] = useState([]);
  const [wallets, setWallets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(filters.q);

  // Genel Bakış'taki "İşlem ekle" butonu formu açık getirir
  const [editing, setEditing] = useState(() => (location.state?.newRecord ? {} : null)); // null | {} (yeni) | kayıt
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (location.state?.newRecord) navigate(location.pathname + location.search, { replace: true, state: null });
  }, [location, navigate]);

  useEffect(() => {
    Promise.all([getCategories(), getWallets()])
      .then(([c, w]) => {
        setCategories(c);
        setWallets(w);
      })
      .catch(() => {}); // liste hatası aşağıdaki ana yüklemede gösterilir
  }, []);

  // not araması: yazmayı bitirdikten 300 ms sonra URL'ye yazılır
  useEffect(() => {
    if (search === filters.q) return;
    const t = setTimeout(() => setFilter("q", search.trim()), 300);
    return () => clearTimeout(t);
  }, [search, filters.q, setFilter]);

  const { month, type, categoryId, walletId, q } = filters;
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (month !== ALL) {
        const [y, m] = parseMonth(month);
        params.year = y;
        params.month = m;
      }
      if (type) params.type = type;
      if (categoryId) params.categoryId = categoryId;
      if (walletId) params.walletId = walletId;
      if (q) params.q = q;
      setRecords(await getRecords(params));
    } catch (err) {
      setError(errorMessage(err, "İşlemler yüklenemedi."));
    } finally {
      setLoading(false);
    }
  }, [month, type, categoryId, walletId, q]);

  useEffect(() => {
    load();
  }, [load]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const r of records || []) r.type === "income" ? (income += r.amount) : (expense += r.amount);
    return { income, expense, net: income - expense };
  }, [records]);

  const refreshWallets = () => getWallets().then(setWallets).catch(() => {});

  const handleSubmit = async (payload) => {
    if (editing?.id) {
      await updateRecord(editing.id, payload);
      toast.success("İşlem güncellendi.");
    } else {
      await createRecord(payload);
      toast.success("İşlem eklendi.");
    }
    setEditing(null);
    load();
    refreshWallets();
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteRecord(deleting.id);
      toast.success("İşlem silindi.");
      setDeleting(null);
      load();
      refreshWallets();
    } catch (err) {
      toast.error(errorMessage(err, "İşlem silinemedi."));
    } finally {
      setBusy(false);
    }
  };

  const clearAll = () => {
    setSearch("");
    reset();
  };

  const periodText = month === ALL ? "Tüm zamanlar" : monthLabel(month);
  const count = records?.length ?? 0;

  return (
    <>
      <PageHeader
        title="İşlemler"
        description={records ? `${periodText} · ${count} işlem` : periodText}
        actions={
          <Button variant="primary" onClick={() => setEditing({})}>
            <Icon name="plus" size={14} />
            İşlem ekle
          </Button>
        }
      />

      <div className="toolbar" role="search" aria-label="İşlem filtreleri">
        <div className="toolbar-search">
          <Icon name="search" size={14} className="toolbar-search-icon" />
          <Input
            type="search"
            aria-label="Notlarda ara"
            placeholder="Notlarda ara"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select aria-label="Dönem" value={month} onChange={(e) => setFilter("month", e.target.value === currentMonthInput() ? "" : e.target.value)}>
          <option value={ALL}>Tüm zamanlar</option>
          {PERIODS.map((k) => (
            <option key={k} value={k}>{monthLabel(k)}</option>
          ))}
        </Select>
        <Select aria-label="Kategori" value={categoryId} onChange={(e) => setFilter("categoryId", e.target.value)}>
          <option value="">Tüm kategoriler</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Select aria-label="Cüzdan" value={walletId} onChange={(e) => setFilter("walletId", e.target.value)}>
          <option value="">Tüm cüzdanlar</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>{w.name}</option>
          ))}
        </Select>
        <div className="toolbar-type">
          <Segmented name="type-filter" label="İşlem türü" value={type} onChange={(v) => setFilter("type", v)} options={TYPE_FILTERS} />
        </div>
        {active && (
          <Button variant="ghost" onClick={clearAll}>
            Filtreleri temizle
          </Button>
        )}
      </div>

      <section className={`card summary-strip${loading && records ? " is-refreshing" : ""}`} aria-label="Seçili işlemlerin özeti">
        <div>
          <span className="metric-label"><span className="swatch swatch-income" aria-hidden="true" /> Gelir</span>
          <Amount value={totals.income} size="lg" />
        </div>
        <div>
          <span className="metric-label"><span className="swatch swatch-expense" aria-hidden="true" /> Gider</span>
          <Amount value={totals.expense} size="lg" />
        </div>
        <div>
          <span className="metric-label">Net</span>
          <Amount value={totals.net} tone="auto" size="lg" />
        </div>
      </section>

      {error && <ErrorState message={error} onRetry={load} />}

      {!error && (
        <Card flush className={loading && records ? "is-refreshing" : undefined}>
          {loading && !records ? (
            <div style={{ padding: "0 var(--s-5)" }}>
              <SkeletonRows rows={8} columns={["10%", "38%", "16%", "14%"]} label="İşlemler yükleniyor" />
            </div>
          ) : count === 0 ? (
            active ? (
              <EmptyState title="Bu filtrelere uyan işlem yok" action={<Button size="sm" onClick={clearAll}>Filtreleri temizle</Button>}>
                Farklı bir dönem seçmeyi veya aramayı değiştirmeyi deneyin.
              </EmptyState>
            ) : (
              <EmptyState title="Bu ay henüz işlem yok" action={<Button size="sm" variant="primary" onClick={() => setEditing({})}>İşlem ekle</Button>}>
                Gelir ve giderlerinizi ekledikçe burada listelenir.
              </EmptyState>
            )
          ) : (
            <RecordTable records={records} onEdit={setEditing} onDelete={setDeleting} showYear={month === ALL} />
          )}
        </Card>
      )}

      {editing && (
        <Modal title={editing.id ? "İşlemi düzenle" : "Yeni işlem"} onClose={() => setEditing(null)}>
          <RecordForm
            initial={editing.id ? editing : null}
            categories={categories}
            wallets={wallets}
            onCategoryCreated={(c) => setCategories((list) => [...list, c].sort((a, b) => a.name.localeCompare(b.name, "tr")))}
            onSubmit={handleSubmit}
            onCancel={() => setEditing(null)}
            onDelete={(r) => {
              setEditing(null);
              setDeleting(r);
            }}
          />
        </Modal>
      )}

      {deleting && (
        <ConfirmDialog
          title="İşlem silinsin mi?"
          message={`${formatDate(deleting.date)} tarihli ${money(deleting.amount)} tutarındaki işlem kalıcı olarak silinecek.${deleting.wallet ? ` ${deleting.wallet.name} bakiyesi buna göre düzeltilir.` : ""}`}
          busy={busy}
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}
