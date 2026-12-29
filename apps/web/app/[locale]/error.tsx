"use client";

import { useParams } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams<{ locale?: string }>();
  const locale = params.locale && isLocale(params.locale) ? params.locale : "fr";
  const copy = dictionary(locale);
  return (
    <section className="section narrow">
      <p className="overline">VenuePilot</p>
      <h1 className="page-title">{copy.common.errorTitle}</h1>
      <p className="lead">{copy.states.errorCopy}</p>
      <button type="button" className="button button-primary" onClick={reset}>
        {copy.states.retry}
      </button>
    </section>
  );
}
