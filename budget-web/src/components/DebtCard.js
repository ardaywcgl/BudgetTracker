import { Link } from "react-router-dom";
import { DEBT_TYPES, money, percent } from "../utils/format";

export function debtProgress(debt) {
  if (!debt.principal) return 0;
  const paid = Math.max(0, debt.principal - debt.currentBalance);
  return Math.min(100, Math.round((paid / debt.principal) * 100));
}

export default function DebtCard({ debt, onDelete }) {
  const progress = debtProgress(debt);
  const closed = debt.currentBalance <= 0;
  return (
    <article className="card debt-card">
      <div className="row between">
        <div>
          <h3>
            <Link to={`/debts/${debt.id}`}>{debt.name}</Link>
          </h3>
          <span className="muted small">
            {DEBT_TYPES[debt.type] || debt.type} · Aylık faiz {percent(debt.interestRate)}
            {debt.type === "loan" && debt.termMonths ? ` · ${debt.termMonths} ay vade` : ""}
          </span>
        </div>
        {closed && <span className="tag tag-ok">Kapandı</span>}
      </div>

      <div className="debt-figures">
        <div>
          <span className="muted small">Kalan borç</span>
          <p className="amount-lg">{money(debt.currentBalance)}</p>
        </div>
        <div>
          <span className="muted small">Başlangıç</span>
          <p className="amount">{money(debt.principal)}</p>
        </div>
      </div>

      <div className="progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-bar" style={{ width: `${progress}%` }} />
      </div>
      <div className="row between small muted">
        <span>%{progress} ödendi</span>
        {debt.wallet && <span>Cüzdan: {debt.wallet.name}</span>}
      </div>

      <div className="row gap-sm card-actions">
        <Link className="btn btn-sm" to={`/debts/${debt.id}`}>
          Detay / Ödeme
        </Link>
        {onDelete && (
          <button className="btn btn-sm btn-danger-outline" onClick={() => onDelete(debt)}>
            Sil
          </button>
        )}
      </div>
    </article>
  );
}
