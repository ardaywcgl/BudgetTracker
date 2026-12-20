const cx = (...c) => c.filter(Boolean).join(" ");

/** flush: iç boşluksuz kart (tam genişlik tablolar için); başlık alt çizgiyle ayrılır */
export function Card({ title, description, actions, flush = false, className, children, as: Tag = "section" }) {
  const hasHead = title || actions;
  return (
    <Tag className={cx("card", flush && "flush", className)}>
      {hasHead && (
        <div className="card-head">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p className="muted small">{description}</p>}
          </div>
          {actions && <div className="row gap-sm">{actions}</div>}
        </div>
      )}
      {children}
    </Tag>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
}

/** Etiket + büyük tutar. Kart içinde metrik satırlarında kullanılır. */
export function Metric({ label, children, foot }) {
  return (
    <div className="card metric">
      <span className="metric-label">{label}</span>
      {children}
      {foot && <span className="subtle small">{foot}</span>}
    </div>
  );
}
