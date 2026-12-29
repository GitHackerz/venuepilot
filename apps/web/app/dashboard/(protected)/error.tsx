"use client";

import { useEffect } from "react";
import { DashboardButton, InlineAlert } from "@/features/dashboard/core/primitives";

export default function DashboardError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error("Dashboard route error", error.name);
  }, [error]);
  return (
    <div className="ds-page">
      <InlineAlert title="Cette page n’a pas pu s’ouvrir">
        <p>Aucune modification n’a été effectuée. Vous pouvez recharger cette vue.</p>
        <DashboardButton type="button" variant="primary" onClick={reset}>
          Recharger
        </DashboardButton>
      </InlineAlert>
    </div>
  );
}
