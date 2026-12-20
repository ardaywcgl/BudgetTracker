import { formatDate, money } from "../utils/format";

// Tablo satırı: tarih, kategori/not, cüzdan, tutar (gelir +, gider −)
export default function RecordCard({ record, onEdit, onDelete }) {
  const income = record.type === "income";
  return (
    <tr>
      <td className="nowrap">{formatDate(record.date)}</td>
      <td>
        <strong>{record.category?.name || "—"}</strong>
        {record.note && <div className="muted small">{record.note}</div>}
      </td>
      <td className="muted">{record.wallet?.name || "—"}</td>
      <td className={`num ${income ? "pos" : "neg"}`}>
        {income ? "+" : "−"}
        {money(record.amount)}
      </td>
      {(onEdit || onDelete) && (
        <td className="actions">
          {onEdit && (
            <button className="btn btn-sm" onClick={() => onEdit(record)}>
              Düzenle
            </button>
          )}
          {onDelete && (
            <button className="btn btn-sm btn-danger-outline" onClick={() => onDelete(record)}>
              Sil
            </button>
          )}
        </td>
      )}
    </tr>
  );
}
