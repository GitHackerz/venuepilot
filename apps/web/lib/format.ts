import type { Locale, Money } from "@venuepilot/contracts";

export function formatMoney(money: Money, locale: Locale): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: money.currency,
    currencyDisplay: "code",
    minimumFractionDigits: money.amount % 1000 === 0 ? 0 : 3,
    maximumFractionDigits: 3,
  }).format(money.amount / 1000);
}

export function formatPercentage(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value / 100);
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatSessionTime(value: string, locale: Locale, timezone: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(value));
}

export function formatSessionDate(value: string, locale: Locale, timezone: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}

export function formatCompactSessionDate(value: string, locale: Locale, timezone: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
  }).format(new Date(value));
}

export function multiplyMoney(money: Money, quantity: number): Money {
  return { ...money, amount: money.amount * quantity };
}
