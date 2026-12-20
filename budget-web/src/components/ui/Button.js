const cx = (...c) => c.filter(Boolean).join(" ");

/**
 * variant: "primary" | "secondary" | "ghost" | "danger" | "danger-outline"
 * size: "md" | "sm"
 * loading: işlem sürerken butonu kilitler ve yükleme göstergesi ekler
 */
export default function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  block = false,
  icon = false,
  className,
  disabled,
  children,
  type = "button",
  ...rest
}) {
  return (
    <button
      type={type}
      className={cx(
        "btn",
        variant !== "secondary" && `btn-${variant}`,
        size === "sm" && "btn-sm",
        block && "btn-block",
        icon && "btn-icon",
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className="btn-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
