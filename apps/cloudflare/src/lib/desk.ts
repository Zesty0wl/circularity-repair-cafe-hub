// =============================================================================
//  The welcome desk
//  ---------------------------------------------------------------------------
//  At many cafes one volunteer greets visitors, checks them in and decides who
//  fixes what. That volunteer is often young or new, so they are not made an
//  admin. Instead they get welcome desk access, which covers only the session
//  that is running:
//    - mark who is here, and give repairs to repairers
//    - record the outcome and PAT test of any repair at that session
//    - open the waiting-room screen
//  Nothing else: no settings, volunteers, statistics, downloads or past
//  sessions. Admins can always do what the desk does.
//
//  Two kinds of volunteer have it: the role "desk" (runs the desk, does not
//  repair) and repairers with deskAccess switched on. Read from the database
//  each time, not the sign-in token, so turning it off works at once.
// =============================================================================
import { eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { events, users } from '../db/schema.js';
import type { JWTPayload } from './router.js';

export const isAdminRole = (role: string): boolean => role === 'admin' || role === 'super_admin';

/** Whether a volunteer, as stored, can run the welcome desk. */
export function hasDeskAccess(user: { role: string; deskAccess?: boolean | null }): boolean {
  return isAdminRole(user.role) || user.role === 'desk' || user.deskAccess === true;
}

/** Whether the person signed in can run the welcome desk. */
export async function canRunDesk(me: JWTPayload): Promise<boolean> {
  if (isAdminRole(me.role)) return true;
  const [user] = await db
    .select({ role: users.role, deskAccess: users.deskAccess, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, me.sub))
    .limit(1);
  return Boolean(user?.isActive) && hasDeskAccess(user!);
}

/** Whether a session is the one running now. */
export async function isRunningSession(eventId: string): Promise<boolean> {
  const [evt] = await db.select({ status: events.status }).from(events).where(eq(events.id, eventId)).limit(1);
  return evt?.status === 'active';
}

/**
 * Whether the person signed in may change a repair that may be someone
 * else's: their own repair, any repair if they are an admin, or any repair at
 * the running session if they run the welcome desk.
 */
export async function mayChangeRepair(me: JWTPayload, job: { repairerId: string | null; eventId: string }): Promise<boolean> {
  if (job.repairerId !== null && job.repairerId === me.sub) return true;
  if (isAdminRole(me.role)) return true;
  return (await canRunDesk(me)) && (await isRunningSession(job.eventId));
}
