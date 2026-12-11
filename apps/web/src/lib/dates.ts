// =============================================================================
//  Dates in words
//  ---------------------------------------------------------------------------
//  Sessions are stored as "2026-12-11". People should never have to read that.
//  These helpers turn a session date (or a timestamp) into words such as
//  "Today", "Tomorrow" or "Fri 11 Dec 2026", in the page's own language.
// =============================================================================

import { dateLocale, tNow } from '$lib/i18n';

/** Today's date as "YYYY-MM-DD", in this device's own time zone. */
export function todayIso(): string {
  return new Date().toLocaleDateString('en-CA');
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The "YYYY-MM-DD" part of a session date or of a timestamp. */
function isoPart(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Date(value).toLocaleDateString('en-CA');
}

export function isToday(value: string | null | undefined): boolean {
  return !!value && isoPart(value) === todayIso();
}

/**
 * A date in words: "Fri 11 Dec 2026". The year is left out when it is this
 * year, unless `year` is true. `weekday: 'long'` gives "Friday 11 December".
 */
export function dayDate(
  value: string | null | undefined,
  opts: { weekday?: 'short' | 'long' | false; year?: boolean } = {}
): string {
  if (!value) return '';
  const iso = isoPart(value);
  const d = new Date(`${iso}T12:00:00Z`);
  const long = opts.weekday === 'long';
  const showYear = opts.year ?? iso.slice(0, 4) !== todayIso().slice(0, 4);
  return d.toLocaleDateString(dateLocale(), {
    ...(opts.weekday === false ? {} : { weekday: long ? 'long' : 'short' }),
    day: 'numeric',
    month: long ? 'long' : 'short',
    ...(showYear ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  });
}

/** "Today", "Tomorrow", "Yesterday", or the date in words. */
export function relativeDay(
  value: string | null | undefined,
  opts: { weekday?: 'short' | 'long'; year?: boolean } = {}
): string {
  if (!value) return '';
  const iso = isoPart(value);
  const today = todayIso();
  if (iso === today) return tNow('Today');
  if (iso === addDays(today, 1)) return tNow('Tomorrow');
  if (iso === addDays(today, -1)) return tNow('Yesterday');
  return dayDate(iso, opts);
}

/** "Today 10:13" or "Fri 11 Dec 10:13", for when something happened. */
export function dayAndTime(ts: string | null | undefined): string {
  if (!ts) return '';
  const time = new Date(ts).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
  return `${relativeDay(ts)} ${time}`;
}
