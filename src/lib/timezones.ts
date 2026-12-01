// src/lib/timezone.ts
export const BUSINESS_TIMEZONE = "Africa/Kampala";
export const BUSINESS_LOCALE = "en-UG";

export function formatKampalaDateTime(date: Date | string): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(BUSINESS_LOCALE, {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(parsed);
}

export function formatKampalaDate(date: Date | string): string {
  const parsed = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(BUSINESS_LOCALE, {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(parsed);
}

/**
 * Returns the start and end UTC instants for a calendar day (YYYY-MM-DD)
 * in Africa/Kampala (UTC+3, no daylight saving time).
 */
export function getKampalaDayRangeUtc(dateStr?: string): { startUtc: Date; endUtc: Date } {
  const targetDay =
    dateStr ??
    new Intl.DateTimeFormat("en-CA", {
      timeZone: BUSINESS_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

  // Africa/Kampala is fixed UTC+3, so 00:00:00 EAT is 21:00:00 UTC the previous day.
  const startUtc = new Date(`${targetDay}T00:00:00+03:00`);
  const endUtc = new Date(`${targetDay}T23:59:59.999+03:00`);

  return { startUtc, endUtc };
}