/**
 * Quotes one CSV cell and neutralizes spreadsheet formulas. Spreadsheet apps
 * can ignore leading whitespace/control characters when detecting formula
 * prefixes, so inspect past those characters before deciding to escape.
 */
export function csvCell(value: string | number): string {
  let text = String(value);
  if (/^[\s\p{C}]*[=+\-@]/u.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
