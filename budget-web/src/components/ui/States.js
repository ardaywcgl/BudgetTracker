// Yükleme, iskelet, boş ve hata durumları
import Button from "./Button";

export function Loading({ label = "Yükleniyor…" }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function Skeleton({ width = "100%", height = 12, style, className = "" }) {
  return <span className={`skeleton ${className}`} style={{ width, height, ...style }} aria-hidden="true" />;
}

/** Tablo/liste yüklenirken satır iskeleti. columns: her sütunun genişliği */
export function SkeletonRows({ rows = 5, columns = ["40%", "20%", "15%"], label = "Yükleniyor…" }) {
  return (
    <div className="skeleton-rows" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div className="skeleton-row" key={i}>
          {columns.map((w, j) => (
            <Skeleton key={j} width={w} style={j === columns.length - 1 ? { marginLeft: "auto" } : undefined} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title = "Veriler yüklenemedi", message, onRetry }) {
  return (
    <div className="error-state" role="alert">
      <div>
        <strong>{title}</strong>
        {message && <p>{message}</p>}
      </div>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          Tekrar dene
        </Button>
      )}
    </div>
  );
}
