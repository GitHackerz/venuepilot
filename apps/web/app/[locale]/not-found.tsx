"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";

export default function NotFound() {
  const params = useParams<{ locale?: string }>();
  const locale = params.locale && isLocale(params.locale) ? params.locale : "fr";
  const copy = dictionary(locale);
  return (
    <section className="section narrow">
      <p className="overline">404</p>
      <h1 className="page-title">{copy.states.notFound}</h1>
      <Link className="button button-primary" href={`/${locale}`}>
        {copy.states.backHome}
      </Link>
    </section>
  );
}
