import { money, WALLET_TYPES } from "../utils/format";

export default function WalletCard({ wallet, onEdit, onDelete }) {
  const negative = wallet.balance < 0;
  return (
    <article className="card wallet-card">
      <div className="row between">
        <div>
          <h3>{wallet.name}</h3>
          <span className="muted small">{WALLET_TYPES[wallet.type] || wallet.type}</span>
        </div>
        {(onEdit || onDelete) && (
          <div className="row gap-sm">
            {onEdit && (
              <button className="btn btn-sm" onClick={() => onEdit(wallet)}>
                Düzenle
              </button>
            )}
            {onDelete && (
              <button className="btn btn-sm btn-danger-outline" onClick={() => onDelete(wallet)}>
                Sil
              </button>
            )}
          </div>
        )}
      </div>
      <p className={`amount-lg ${negative ? "neg" : ""}`}>{money(wallet.balance)}</p>
    </article>
  );
}
