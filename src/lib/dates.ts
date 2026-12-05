/**
 * Date helpers.
 *
 * Days are `YYYY-MM-DD` strings in the device's local time, not UTC: "worn
 * today" must mean the user's today, and a UTC date flips at the wrong hour for
 * most of the world. Because the format is fixed-width and zero-padded, string
 * comparison is also date comparison — which is what the SQL queries rely on.
 */

import type { DayString, InstantString } from '@/db/types';

/** An instant, ISO 8601 in UTC. Used for created/updated bookkeeping. */
export function nowInstant(): InstantString {
  return new Date().toISOString();
}

/** A `Date` as a local-time `YYYY-MM-DD`. */
export function toDayString(date: Date): DayString {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Today, in local time. */
export function today(): DayString {
  return toDayString(new Date());
}

/** The day `count` days from today; negative counts go backwards. */
export function dayOffset(count: number): DayString {
  const date = new Date();
  date.setDate(date.getDate() + count);
  return toDayString(date);
}

/** Whole days between two days. Positive when `to` is later than `from`. */
export function daysBetween(from: DayString, to: DayString): number {
  const ms = Date.parse(`${to}T00:00:00`) - Date.parse(`${from}T00:00:00`);
  return Math.round(ms / 86_400_000);
}

/** How many days ago a day was. Negative for future days. */
export function daysAgo(day: DayString): number {
  return daysBetween(day, today());
}

/** Parses a `YYYY-MM-DD` back into a local-time `Date` at midnight. */
export function fromDayString(day: DayString): Date {
  return new Date(`${day}T00:00:00`);
}

/**
 * A day as a person reads it: "25 Nov", in their own language.
 *
 * Stored dates are ISO (`YYYY-MM-DD`) because that sorts and compares
 * correctly, but nobody says "two thousand twenty-six dash eleven". The year
 * is left off: every date shown this way is recent enough that the month and
 * day identify it, and adding the year to all of them would bury the part
 * that distinguishes one from another.
 */
export function shortDate(day: DayString, locale?: string): string {
  const date = fromDayString(day);
  if (Number.isNaN(date.getTime())) return day;

  try {
    return date.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  } catch {
    // An unrecognised locale tag should cost the formatting, not the date.
    return day;
  }
}
