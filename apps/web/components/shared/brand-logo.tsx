import Link from "next/link";
import type { MouseEventHandler } from "react";

export function BrandLogo({
  href,
  className = "",
  onClick,
}: {
  href: string;
  className?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  priority?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`brand-logo${className ? ` ${className}` : ""}`}
      aria-label="VenuePilot"
      onClick={onClick}
    >
      <span className="brand-logo__wordmark">VenuePilot</span>
    </Link>
  );
}
