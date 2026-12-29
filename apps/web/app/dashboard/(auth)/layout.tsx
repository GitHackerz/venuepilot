import Link from "next/link";

export default function DashboardAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="ds-auth-shell">
      <section className="ds-auth-brand" aria-label="VenuePilot Staff">
        <Link href="/fr" aria-label="Retour au site VenuePilot">
          <strong className="ds-auth-wordmark">VenuePilot</strong>
        </Link>
        <div>
          <p>Outil d’exploitation</p>
          <h1>Une soirée fluide commence ici.</h1>
          <span>Réservations, planning et suivi quotidien dans un espace sécurisé.</span>
        </div>
      </section>
      <section className="ds-auth-content">{children}</section>
    </main>
  );
}
