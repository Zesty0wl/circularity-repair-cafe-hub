// =============================================================================
//  Words and numbers for the repair queue
//  ---------------------------------------------------------------------------
//  The queue page, the admin dashboard and the live board all describe the
//  same repairs, so they share how a status is named, how a wait is written,
//  and when a wait counts as long.
// =============================================================================

import { isBenchTime } from '@circularity/shared';
import { dateLocale, tNow } from '$lib/i18n';

export type RepairStatus = 'waiting' | 'in_progress' | 'completed' | 'cannot_repair' | 'awaiting_return' | 'offsite' | 'returned';

/** Plain words for each status, as visitors and volunteers would say them.
 *  These are the English source strings; statusLabel() translates them. */
export const STATUS_LABEL: Record<RepairStatus, string> = {
  waiting: 'Waiting',
  in_progress: 'Being repaired',
  completed: 'Fixed',
  cannot_repair: 'Could not fix',
  awaiting_return: 'Coming back with a part',
  offsite: 'Taken home by a repairer',
  returned: 'Collected',
};

export function statusLabel(status: string): string {
  return tNow(STATUS_LABEL[status as RepairStatus] ?? status.replace(/_/g, ' '));
}

/** Plain words for a session's status. */
export const SESSION_STATUS_LABEL: Record<string, string> = {
  scheduled: 'Planned',
  active: 'On now',
  completed: 'Finished',
  cancelled: 'Cancelled',
};

export function sessionStatusLabel(status: string): string {
  return tNow(SESSION_STATUS_LABEL[status] ?? status.replace(/_/g, ' '));
}

/** Whole minutes from one moment to another (now, unless given). */
export function minutesBetween(from: string | Date | null | undefined, to: number = Date.now()): number {
  if (!from) return 0;
  const start = typeof from === 'string' ? new Date(from).getTime() : from.getTime();
  return Math.max(0, Math.floor((to - start) / 60000));
}

/** "Just now", "8 min", "1 hr 5 min". */
export function formatMinutes(minutes: number): string {
  if (minutes < 1) return tNow('Just now');
  if (minutes < 60) return tNow('{n} min', { n: minutes });
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? tNow('{h} hr {m} min', { h, m }) : tNow('{h} hr', { h });
}

/**
 * A length of time inside a sentence, such as "People wait about 20 min".
 * Unlike formatMinutes() it never says "just now", which reads oddly there.
 */
export function formatDuration(minutes: number): string {
  return minutes < 1 ? tNow('under a minute') : formatMinutes(minutes);
}

/** How long ago something happened: "just now", or "20 min ago". */
export function formatAgo(minutes: number): string {
  return minutes < 1 ? tNow('just now') : tNow('{duration} ago', { duration: formatMinutes(minutes) });
}

/** How worried to be about a wait: fine, getting long, or too long. */
export function waitTone(minutes: number): 'ok' | 'long' | 'very-long' {
  if (minutes >= 60) return 'very-long';
  if (minutes >= 30) return 'long';
  return 'ok';
}

export const WAIT_TONE_CLASS: Record<ReturnType<typeof waitTone>, string> = {
  ok: 'text-slate-600',
  long: 'text-amber-700 font-semibold',
  'very-long': 'text-rose-700 font-semibold',
};

/** A clock time, "14:05", in the visitor's own time zone. */
export function clockTime(ts: string | null | undefined): string {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
}

/** "10:00 to 13:00" from Postgres-style times. */
export function sessionTimes(start: string | null | undefined, end: string | null | undefined): string {
  if (!start || !end) return '';
  return tNow('{start} to {end}', { start: start.slice(0, 5), end: end.slice(0, 5) });
}

/**
 * The number people are called by: the visitor's card number if the cafe
 * hands out numbered cards, or else the part of the repair number after the
 * year ("2026-0054" becomes "0054"). The waiting-room screen, the queue's
 * tickets and the dashboard all show this same number.
 */
export function callNumber(cardNumber: number | string | null | undefined, jobNumber: string): string {
  if (cardNumber !== null && cardNumber !== undefined && cardNumber !== '') return String(cardNumber);
  const dash = jobNumber.lastIndexOf('-');
  return dash >= 0 ? jobNumber.slice(dash + 1) : jobNumber;
}

/** Up to two initials, for a person's round name badge. */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  return parts.map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';
}

/** First name only, for anything a visitor or the room might see. */
export function firstName(name: string | null | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? '';
}

/**
 * Roughly how long the next person in the queue will wait, from how long
 * repairs have taken today and how many people are repairing. Null when there
 * is not enough to go on: a guess with nothing behind it is worse than none.
 */
export function estimatedWaitMinutes(opts: {
  waiting: number;
  repairersBusy: number;
  averageRepairMinutes: number | null;
}): number | null {
  if (!opts.averageRepairMinutes || opts.waiting === 0) return null;
  const lanes = Math.max(1, opts.repairersBusy);
  const minutes = Math.ceil(opts.waiting / lanes) * opts.averageRepairMinutes;
  // Round to five minutes: anything more exact would claim too much.
  return Math.max(5, Math.round(minutes / 5) * 5);
}

/** Average minutes from starting a repair to finishing it, or null. */
export function averageRepairMinutes(
  jobs: Array<{ acceptedAt: string | null; completedAt: string | null }>,
): number | null {
  const durations = jobs
    .filter((j) => j.acceptedAt && j.completedAt)
    .map((j) => minutesBetween(j.acceptedAt, new Date(j.completedAt!).getTime()))
    .filter(isBenchTime);
  if (!durations.length) return null;
  return Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
}
