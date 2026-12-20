import { useId } from "react";

const cx = (...c) => c.filter(Boolean).join(" ");

/** Etiket + kontrol + ipucu/hata. Tek çocuk kontrole id ve aria bağlantıları otomatik verilir. */
export function Field({ label, hint, error, children, className }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;

  const control =
    typeof children === "function"
      ? children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })
      : children;

  return (
    <div className={cx("field", className)}>
      <label htmlFor={id}>{label}</label>
      {control}
      {hint && !error && <span id={hintId} className="field-hint">{hint}</span>}
      {error && <span id={errId} className="field-error">{error}</span>}
    </div>
  );
}

export function Input({ className, numeric, ...rest }) {
  return <input className={cx("input", numeric && "input-num", className)} {...rest} />;
}

export function Select({ className, children, ...rest }) {
  return (
    <select className={cx("input", className)} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...rest }) {
  return <textarea className={cx("input", className)} {...rest} />;
}

/** Gelir/gider gibi 2-3 seçenekli tekli seçim. options: [{ value, label, tone? }] */
export function Segmented({ name, value, onChange, options, label }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <label key={o.value} className={cx("seg-option", on && "on", on && o.tone && `on-${o.tone}`)}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={on}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        );
      })}
    </div>
  );
}
