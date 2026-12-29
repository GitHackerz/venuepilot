import type { Locale, PriceTier } from "@venuepilot/contracts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { localizedPageMetadata } from "@/i18n/metadata";
import { formatMoney, formatNumber, multiplyMoney } from "@/lib/format";
import { api } from "@/services";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = dictionary(locale);
  return localizedPageMetadata(locale, "/tarifs", copy.nav.pricing, copy.pages.pricingTitle);
}
export default async function PricingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const copy = dictionary(locale);
  let prices: PriceTier[] = [];
  let pricingFailed = false;
  try {
    prices = await api.prices();
  } catch {
    pricingFailed = true;
  }
  return (
    <>
      <header className="page-hero pricing-hero shell">
        <p className="overline">{copy.nav.pricing}</p>
        <h1 className="page-title">{copy.pages.pricingTitle}</h1>
        <p className="lead">{copy.pricing.intro}</p>
      </header>
      <section className="section narrow pricing-section">
        {prices.length ? (
          <div className="price-table">
            <div className="price-table-head" aria-hidden="true">
              <span>{copy.pricing.groupSize}</span>
              <span>{copy.pricing.unitPrice}</span>
              <span>{copy.pricing.groupTotal}</span>
            </div>
            <dl>
              {prices.map((tier) => (
                <div className="price-row" key={tier.id}>
                  <dt className="sr-only">{copy.pricing.groupSize}</dt>
                  <dd>
                    {tier.maxPlayers
                      ? `${formatNumber(tier.minPlayers, locale)}${tier.maxPlayers !== tier.minPlayers ? `–${formatNumber(tier.maxPlayers, locale)}` : ""}`
                      : `${formatNumber(tier.minPlayers, locale)}+`}{" "}
                    {copy.rooms.players}
                  </dd>
                  <dt className="sr-only">{copy.pricing.unitPrice}</dt>
                  <dd>
                    {formatMoney(tier.pricePerPlayer, locale)} <span>{copy.finder.perPerson}</span>
                  </dd>
                  <dt className="sr-only">{copy.pricing.groupTotal}</dt>
                  <dd>
                    {formatMoney(multiplyMoney(tier.pricePerPlayer, tier.minPlayers), locale)}
                    <span>
                      {copy.pricing.totalFor.replace(
                        "{count}",
                        `${formatNumber(tier.minPlayers, locale)} ${copy.rooms.players}`
                      )}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="pricing-cta">
              <Link className="button button-primary" href={`/${locale}/reservation`}>
                {copy.pricing.cta}
              </Link>
            </div>
          </div>
        ) : (
          <div className="notice">
            {pricingFailed ? copy.pricing.unavailable : copy.pricing.empty}
          </div>
        )}
      </section>
    </>
  );
}
