import { Amount, Button, DateText, Icon } from "./ui";

/**
 * İşlem tablosu (Genel Bakış ve İşlemler ortak).
 * onEdit/onDelete verilirse satır sonunda ikon aksiyonları gösterilir.
 * Dar ekranda cüzdan ve aksiyon sütunları gizlenir; satıra dokunmak düzenlemeyi açar.
 */
export default function RecordTable({ records, onEdit, onDelete, showYear = false }) {
  const hasActions = Boolean(onEdit || onDelete);
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Tarih</th>
            <th>Açıklama</th>
            <th className="hide-sm">Cüzdan</th>
            <th className="num">Tutar</th>
            {hasActions && <th className="hide-sm"><span className="sr-only">İşlemler</span></th>}
          </tr>
        </thead>
        <tbody>
          {records.map((r) => {
            const income = r.type === "income";
            const title = r.note || r.category?.name || "—";
            return (
              <tr key={r.id} className={onEdit ? "row-tappable" : undefined} onClick={onEdit ? (e) => !e.target.closest("button") && onEdit(r) : undefined}>
                <td className="tx-date">
                  <DateText value={r.date} year={showYear} />
                </td>
                <td>
                  <div className="tx-desc">
                    <span className="tx-title">{title}</span>
                    <span className="tx-sub">
                      {r.note && r.category?.name}
                      {r.wallet && <span className="show-sm">{r.note ? " · " : ""}{r.wallet.name}</span>}
                    </span>
                  </div>
                </td>
                <td className="muted hide-sm">{r.wallet?.name || "—"}</td>
                <td className="num">
                  <Amount value={r.amount} tone={income ? "income" : "expense"} signed />
                </td>
                {hasActions && (
                  <td className="actions hide-sm">
                    {onEdit && (
                      <Button variant="ghost" size="sm" icon onClick={() => onEdit(r)} aria-label={`${title} işlemini düzenle`}>
                        <Icon name="edit" size={14} />
                      </Button>
                    )}
                    {onDelete && (
                      <Button variant="ghost" size="sm" icon className="btn-ghost-danger" onClick={() => onDelete(r)} aria-label={`${title} işlemini sil`}>
                        <Icon name="trash" size={14} />
                      </Button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
