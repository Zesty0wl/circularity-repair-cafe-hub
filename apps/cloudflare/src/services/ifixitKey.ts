// =============================================================================
//  The cafe's own iFixit key
//  ---------------------------------------------------------------------------
//  From 1 January 2027 iFixit only answers requests that carry an API key.
//  Keys are free for a repair cafe, but each belongs to one iFixit account, so
//  every hub needs its own.
//
//  The key is kept in hub_meta, not on the cafe row, for two reasons. Backups
//  leave hub_meta out, so a backup file never holds the key. And the cafe row
//  is sent to the admin's browser, which never needs to see the key again.
//
//  Beside the key we remember how iFixit last answered it, so an admin can be
//  told when it stops working.
// =============================================================================
import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { cafes, hubMeta } from '../db/schema.js';

const META_KEY = 'ifixit_key';

/** ok: it works. rejected: iFixit refuses it. limited: too many requests for now. */
export type KeyState = 'ok' | 'rejected' | 'limited';

export interface SavedKey {
  key: string;
  state: KeyState;
  /** The day the key runs out, if the admin told us. iFixit does not say. */
  expiresOn: string | null;
}

/** Tell the admin this many days before the key runs out. */
const EXPIRY_WARNING_DAYS = 14;

async function readRow(): Promise<{ raw: string; saved: SavedKey } | null> {
  const [row] = await db.select({ value: hubMeta.value }).from(hubMeta).where(eq(hubMeta.key, META_KEY)).limit(1);
  if (!row) return null;
  try {
    const saved = JSON.parse(row.value) as SavedKey;
    return saved.key ? { raw: row.value, saved } : null;
  } catch {
    return null;
  }
}

export async function savedKey(): Promise<SavedKey | null> {
  return (await readRow())?.saved ?? null;
}

export async function saveKey(value: SavedKey): Promise<void> {
  const text = JSON.stringify(value);
  await db
    .insert(hubMeta)
    .values({ key: META_KEY, value: text, updatedAt: new Date() })
    .onConflictDoUpdate({ target: hubMeta.key, set: { value: text, updatedAt: new Date() } });
}

export async function removeKey(): Promise<void> {
  await db.delete(hubMeta).where(eq(hubMeta.key, META_KEY));
}

/**
 * Remember how iFixit answered. Only writes when the answer has changed, and
 * only if the key is still the one we used: an admin may have replaced it
 * while the request was on its way.
 */
export async function noteKeyState(key: string, state: KeyState): Promise<void> {
  const row = await readRow();
  if (!row || row.saved.key !== key || row.saved.state === state) return;
  await db
    .update(hubMeta)
    .set({ value: JSON.stringify({ ...row.saved, state }), updatedAt: new Date() })
    .where(and(eq(hubMeta.key, META_KEY), eq(hubMeta.value, row.raw)));
}

/** Whether visitors should see repair guides: switched on, and with a key. */
export async function guidesOn(enabled?: boolean): Promise<boolean> {
  let on = enabled;
  if (on === undefined) {
    const [cafe] = await db.select({ on: cafes.guidesEnabled }).from(cafes).limit(1);
    on = cafe?.on ?? false;
  }
  // A backup restored onto a new hub brings the switch but not the key.
  return on ? (await savedKey()) !== null : false;
}

export function expiresSoon(expiresOn: string | null, now = Date.now()): boolean {
  if (!expiresOn) return false;
  const end = Date.parse(`${expiresOn}T00:00:00Z`);
  return Number.isFinite(end) && end - now <= EXPIRY_WARNING_DAYS * 24 * 60 * 60 * 1000;
}

/** A key as somebody pasted it, or null when it cannot be one. */
export function cleanKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const key = value.trim();
  // It goes in a request header, so only plain characters with no spaces.
  return /^[\x21-\x7e]{8,500}$/.test(key) ? key : null;
}

/** A real day written as 2027-12-24, or null. */
export function cleanDay(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null;
}
