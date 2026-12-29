"use client";

import type { Locale } from "@venuepilot/contracts";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { dictionary } from "@/i18n/dictionaries";
import { LocaleSwitcher } from "./locale-switcher";

export function MobileNav({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const copy = dictionary(locale);
  const links = [
    [copy.nav.experiences, "experiences"],
    [copy.nav.team, "team-building"],
    [copy.nav.pricing, "tarifs"],
    [copy.nav.faq, "faq"],
    [copy.nav.visit, "visiter"],
  ] as const;
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    document.body.style.overflow = "hidden";
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        "a[href], button:not([disabled])"
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKey);
      triggerRef.current?.focus();
    };
  }, [open]);
  return (
    <div className="mobile-nav">
      <button
        ref={triggerRef}
        type="button"
        className="menu-trigger"
        aria-label={copy.nav.menu}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen(true)}
      >
        <Menu size={20} aria-hidden="true" /> <span>{copy.nav.menu}</span>
      </button>
      {open && (
        <div
          ref={panelRef}
          id="mobile-menu"
          className="menu-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mobile-menu-title"
        >
          <div className="menu-top">
            <div id="mobile-menu-title">
              <BrandLogo
                href={`/${locale}`}
                className="brand-logo-menu"
                onClick={() => setOpen(false)}
              />
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(false)}
              aria-label={copy.nav.close}
            >
              <X aria-hidden="true" />
            </button>
          </div>
          <nav className="menu-links" aria-label={copy.nav.menu}>
            {links.map(([label, segment], index) => {
              const href = `/${locale}/${segment}`;
              const isCurrent = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={segment}
                  href={href}
                  aria-current={isCurrent ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <small>0{index + 1}</small>
                  {label}
                </Link>
              );
            })}
          </nav>
          <LocaleSwitcher locale={locale} />
          <Link
            className="button button-primary"
            href={`/${locale}/reservation`}
            onClick={() => setOpen(false)}
          >
            {copy.nav.book}
          </Link>
        </div>
      )}
    </div>
  );
}
