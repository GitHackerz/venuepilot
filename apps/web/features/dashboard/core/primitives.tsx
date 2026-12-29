import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

export function buttonClass(variant: ButtonVariant = "secondary", compact = false): string {
  return `ds-button ds-button--${variant}${compact ? " ds-button--compact" : ""}`;
}

export function DashboardButton({
  variant = "secondary",
  compact = false,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  compact?: boolean;
}) {
  return (
    <button
      className={`${buttonClass(variant, compact)}${className ? ` ${className}` : ""}`}
      {...props}
    />
  );
}

export function Panel({ className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={`ds-panel${className ? ` ${className}` : ""}`} {...props} />;
}

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "warning" | "success" | "danger" | "info";
}) {
  return <span className={`ds-badge ds-badge--${tone}`}>{children}</span>;
}

export function InlineAlert({
  children,
  tone = "danger",
  title,
}: {
  children: ReactNode;
  tone?: "neutral" | "warning" | "danger" | "info" | "success";
  title?: string;
}) {
  return (
    <div className={`ds-alert ds-alert--${tone}`} role={tone === "danger" ? "alert" : "status"}>
      {title ? <strong>{title}</strong> : null}
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="ds-empty">
      <span className="ds-empty__mark" aria-hidden="true" />
      <h2>{title}</h2>
      <p>{children}</p>
      {action ? <div className="ds-empty__action">{action}</div> : null}
    </div>
  );
}

export function DataError({ retry }: { retry?: () => void }) {
  return (
    <InlineAlert title="Impossible de charger les données">
      <p>Vérifiez votre connexion puis réessayez.</p>
      {retry ? (
        <DashboardButton type="button" variant="quiet" compact onClick={retry}>
          Réessayer
        </DashboardButton>
      ) : null}
    </InlineAlert>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`ds-skeleton${className ? ` ${className}` : ""}`} aria-hidden="true" />;
}

export function PageSkeleton() {
  return (
    <div className="ds-page" role="status" aria-busy="true" aria-label="Chargement">
      <div className="ds-page-skeleton__head">
        <Skeleton className="ds-skeleton--eyebrow" />
        <Skeleton className="ds-skeleton--title" />
      </div>
      <div className="ds-summary-grid">
        {["a", "b", "c", "d"].map((key) => (
          <Skeleton className="ds-skeleton--stat" key={key} />
        ))}
      </div>
      <Skeleton className="ds-skeleton--block" />
      <span className="sr-only">Chargement…</span>
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const hintId = hint ? `${htmlFor}-hint` : undefined;
  const errorId = error ? `${htmlFor}-error` : undefined;
  return (
    <div className="ds-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint ? (
        <span className="ds-field__hint" id={hintId}>
          {hint}
        </span>
      ) : null}
      {error ? (
        <span className="ds-field__error" id={errorId} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="ds-page-header">
      <div>
        {eyebrow ? <p className="ds-eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="ds-page-header__actions">{actions}</div> : null}
    </header>
  );
}
