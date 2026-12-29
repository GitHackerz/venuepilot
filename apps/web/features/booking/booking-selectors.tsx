"use client";

import type { Locale } from "@venuepilot/contracts";
import Link from "next/link";
import { locales } from "@/i18n/config";
import { dictionary } from "@/i18n/dictionaries";
import { formatNumber } from "@/lib/format";

function shiftDate(value: string, days: number): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function DateStrip({
  locale,
  firstDate,
  lastDate,
  value,
  onChange,
  idPrefix,
  disabled = false,
}: {
  locale: Locale;
  firstDate: string;
  lastDate: string;
  value: string;
  onChange: (value: string) => void;
  idPrefix: string;
  disabled?: boolean;
}) {
  const copy = dictionary(locale);
  const dates = Array.from({ length: 7 }, (_, index) => shiftDate(firstDate, index));
  return (
    <fieldset className="date-selector">
      <legend>{copy.finder.date}</legend>
      <div className="date-strip">
        {dates.map((date, index) => {
          const parsed = new Date(`${date}T12:00:00Z`);
          const shortDay = new Intl.DateTimeFormat(locale, {
            weekday: "short",
            timeZone: "UTC",
          }).format(parsed);
          const shortDate = new Intl.DateTimeFormat(locale, {
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          }).format(parsed);
          return (
            <button
              key={date}
              type="button"
              className="date-option"
              data-selected={value === date}
              aria-pressed={value === date}
              onClick={() => onChange(date)}
              disabled={disabled}
            >
              <small>
                {index === 0 ? copy.finder.today : index === 1 ? copy.finder.tomorrow : shortDay}
              </small>
              <strong>{shortDate}</strong>
            </button>
          );
        })}
        <label className="date-calendar" htmlFor={`${idPrefix}-calendar`}>
          <span>{copy.finder.calendar}</span>
          <input
            id={`${idPrefix}-calendar`}
            name="date"
            type="date"
            min={firstDate}
            max={lastDate}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            disabled={disabled}
          />
        </label>
      </div>
    </fieldset>
  );
}

export function PartyPicker({
  locale,
  value,
  min,
  max,
  onChange,
  disabled = false,
}: {
  locale: Locale;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const copy = dictionary(locale);
  return (
    <fieldset className="party-selector">
      <legend>{copy.finder.party}</legend>
      <div className="party-options">
        {Array.from({ length: max - min + 1 }, (_, index) => min + index).map((size) => (
          <button
            key={size}
            type="button"
            data-selected={value === size}
            aria-pressed={value === size}
            onClick={() => onChange(size)}
            disabled={disabled}
          >
            {formatNumber(size, locale)}
          </button>
        ))}
      </div>
      <input type="hidden" name="party" value={value} />
    </fieldset>
  );
}

export function BookingLocalePicker({
  locale,
  hrefFor,
}: {
  locale: Locale;
  hrefFor: (locale: Locale) => string;
}) {
  const copy = dictionary(locale);
  return (
    <div className="booking-language">
      <span>{copy.finder.language}</span>
      <nav aria-label={`${copy.common.languageSelector} · ${copy.nav.book}`}>
        {locales.map((item) => (
          <Link
            key={item}
            href={hrefFor(item)}
            lang={item}
            aria-current={item === locale ? "page" : undefined}
          >
            {item.toUpperCase()}
          </Link>
        ))}
      </nav>
    </div>
  );
}
