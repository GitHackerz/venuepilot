"use client";

import { useParams } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";

export default function Loading() {
  const params = useParams<{ locale?: string }>();
  const locale = params.locale && isLocale(params.locale) ? params.locale : "fr";
  const copy = dictionary(locale);
  return (
    <div className="section narrow route-loading" role="status">
      <p className="overline">VenuePilot</p>
      <p className="lead">{copy.states.loading}</p>
    </div>
  );
}
