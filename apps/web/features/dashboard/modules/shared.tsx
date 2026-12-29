"use client";

import { ChevronLeft, ChevronRight, LoaderCircle, X } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { DashboardButton, InlineAlert, PageSkeleton } from "@/features/dashboard/core/primitives";
import styles from "./modules.module.css";

export { styles };

export function ModuleHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <div className={styles.headingGroup}>
        <p className={styles.eyebrow}>Exploitation</p>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.description}>{description}</p>
      </div>
      {actions ? <div className={styles.headerActions}>{actions}</div> : null}
    </header>
  );
}

export function ResourceState({
  loading,
  error,
  empty,
  emptyTitle,
  emptyMessage,
  retry,
  children,
}: {
  loading: boolean;
  error: string | null;
  empty: boolean;
  emptyTitle: string;
  emptyMessage: string;
  retry: () => void;
  children: ReactNode;
}) {
  if (loading) return <PageSkeleton />;
  if (error) {
    return (
      <InlineAlert title="Impossible de charger les données">
        <p>{error}</p>
        <DashboardButton type="button" compact onClick={retry}>
          Réessayer
        </DashboardButton>
      </InlineAlert>
    );
  }
  if (empty) {
    return (
      <div className={styles.empty}>
        <strong>{emptyTitle}</strong>
        <span>{emptyMessage}</span>
      </div>
    );
  }
  return children;
}

export function ModuleBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "neutral" | "success" | "warning" | "danger" | "info";
}) {
  const toneClass = {
    neutral: styles.badgeNeutral,
    success: styles.badgeSuccess,
    warning: styles.badgeWarning,
    danger: styles.badgeDanger,
    info: styles.badgeInfo,
  }[tone];
  return <span className={`${styles.badge} ${toneClass}`}>{label}</span>;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className={styles.pagination} aria-label="Pagination">
      <p>
        Page <span className={styles.numeric}>{page}</span> sur {pages} · {total} résultat
        {total > 1 ? "s" : ""}
      </p>
      <div className={styles.inlineGroup}>
        <button
          className={styles.iconButton}
          type="button"
          aria-label="Page précédente"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <button
          className={styles.iconButton}
          type="button"
          aria-label="Page suivante"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

export function ActionDialog({
  open,
  title,
  description,
  submitLabel,
  pending = false,
  danger = false,
  error,
  children,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  description?: string;
  submitLabel: string;
  pending?: boolean;
  danger?: boolean;
  error?: string | null;
  children: ReactNode;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      className={styles.dialog}
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onCancel={onClose}
    >
      <form onSubmit={onSubmit}>
        <header className={styles.dialogHeader}>
          <div>
            <h2 className={styles.dialogTitle} id={titleId}>
              {title}
            </h2>
            {description ? (
              <p className={styles.panelMeta} id={descriptionId}>
                {description}
              </p>
            ) : null}
          </div>
          <button
            className={styles.dialogClose}
            type="button"
            onClick={onClose}
            aria-label="Fermer"
          >
            <X aria-hidden="true" />
          </button>
        </header>
        <div className={styles.dialogBody}>
          {error ? (
            <InlineAlert title="L’action n’a pas abouti">
              <p>{error}</p>
            </InlineAlert>
          ) : null}
          {children}
        </div>
        <footer className={styles.dialogActions}>
          <button className={styles.button} type="button" onClick={onClose} disabled={pending}>
            Annuler
          </button>
          <button
            className={`${styles.button} ${danger ? styles.danger : styles.primary}`}
            type="submit"
            disabled={pending}
          >
            {pending ? <LoaderCircle aria-hidden="true" /> : null}
            {pending ? "Enregistrement…" : submitLabel}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

export function PermissionNote({ children }: { children: ReactNode }) {
  return <p className={styles.help}>{children}</p>;
}
