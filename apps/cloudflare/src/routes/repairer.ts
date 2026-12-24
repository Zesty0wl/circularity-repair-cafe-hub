import type { App, HubReply, HubRequest } from '../lib/router.js';
import { repairerStatsOn } from '../services/repairerStats.js';
import { db } from '../db/index.js';
import { cafes, events, preRegistrations, repairImages, repairJobs, repairerEvents, skillCategories, users, venues } from '../db/schema.js';
import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import {
  MAX_CO2_SAVING_KG,
  assistedCheckInSchema,
  jobFeedbackSchema,
  needsPatTest,
  patRecordSchema,
  type PatResult,
} from '@circularity/shared';
import { cafeFeatures } from '../services/preRegistration.js';
import { saveValidatedImage } from '../services/imageUpload.js';
import { withJobNumber } from '../services/jobNumber.js';
import { cardInUse, cardInUseError } from '../services/cardNumbers.js';
import { randomToken } from '../utils/tokens.js';
import { audit } from '../utils/audit.js';
import { repairerSummary } from '../utils/users.js';
import { withoutVisitorToken } from '../utils/visitor.js';
import { env } from '../env.js';
import { resolveSaving } from '../services/co2.js';
import { offsiteProblem } from '../services/offsite.js';
import { validationFailed } from '../lib/validation.js';
import { canRunDesk, hasDeskAccess, isAdminRole as isAdmin, isRunningSession, mayChangeRepair } from '../lib/desk.js';

/**
 * Note that someone is at this session. The event page calls this list
 * "Attending repairers". Starting a repair, or being given one, also counts,
 * so the desk does not have to tick everyone in by hand.
 */
async function markHere(eventId: string, userId: string): Promise<void> {
  // Only for the session that is running. An item paused or taken home at an
  // earlier session can be carried on with today, and that does not mean the
  // person was at the earlier one.
  const [evt] = await db.select({ status: events.status }).from(events).where(eq(events.id, eventId)).limit(1);
  if (evt?.status !== 'active') return;
  await db.insert(repairerEvents).values({ eventId, userId, confirmed: true }).onConflictDoNothing();
}

export async function repairerRoutes(app: App): Promise<void> {
  app.addHook('preHandler', app.requireRole('super_admin', 'admin', 'repairer', 'desk'));

  app.get('/api/repairer/me', async (request) => {
    const me = request.auth!;
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, me.sub))
      .limit(1);
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      role: user.role,
      deskAccess: hasDeskAccess(user),
      skills: user.skills,
      joinDate: user.joinDate,
      repairCountCache: (await repairerStatsOn()) ? user.repairCountCache : null,
      showOnPublicPage: user.showOnPublicPage,
      showOnHomePage: user.showOnHomePage,
    };
  });

  // Update your own profile. Repairers can edit their display name, bio and
  // public-visibility toggle. Skills, role and email remain admin-only.
  app.patch('/api/repairer/me', async (request, reply) => {
    const me = request.auth!;
    const body = (request.body ?? {}) as {
      displayName?: string;
      bio?: string | null;
      showOnPublicPage?: boolean;
      showOnHomePage?: boolean;
    };
    const update: Record<string, unknown> = { updatedAt: new Date() };
    if (typeof body.displayName === 'string') {
      const trimmed = body.displayName.trim();
      if (trimmed.length < 1 || trimmed.length > 100) {
        reply.code(400).send({ error: 'Display name must be 1–100 characters', code: 'validation/failed' });
        return;
      }
      update.displayName = trimmed;
    }
    if ('bio' in body) {
      if (body.bio === null || body.bio === '') {
        update.bio = null;
      } else if (typeof body.bio === 'string') {
        if (body.bio.length > 2000) {
          reply.code(400).send({ error: 'Bio is too long (max 2000 chars)', code: 'validation/failed' });
          return;
        }
        update.bio = body.bio;
      }
    }
    if (typeof body.showOnPublicPage === 'boolean') {
      update.showOnPublicPage = body.showOnPublicPage;
    }
    if (typeof body.showOnHomePage === 'boolean') {
      update.showOnHomePage = body.showOnHomePage;
    }
    const [updated] = await db.update(users).set(update).where(eq(users.id, me.sub)).returning();
    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: 'user.self_updated',
      entityType: 'user',
      entityId: me.sub,
    });
    return {
      id: updated.id,
      displayName: updated.displayName,
      bio: updated.bio,
      avatarUrl: updated.avatarUrl,
      showOnPublicPage: updated.showOnPublicPage,
      showOnHomePage: updated.showOnHomePage,
    };
  });

  // Upload your own avatar. Mirrors the admin avatar endpoint but scoped to self.
  app.post('/api/repairer/me/avatar', async (request, reply) => {
    const me = request.auth!;
    const file = await request.file();
    if (!file) {
      reply.code(400).send({ error: 'No file provided', code: 'upload/missing' });
      return;
    }
    const buf = await file.toBuffer();
    try {
      const saved = await saveValidatedImage(buf, file.mimetype, 'profiles', {
        maxLongestEdge: 600,
        quality: 0.85,
      });
      await db.update(users).set({ avatarUrl: saved.url, updatedAt: new Date() }).where(eq(users.id, me.sub));
      await audit({
        request,
        actorId: me.sub,
        actorType: me.role,
        action: 'user.avatar_self_updated',
        entityType: 'user',
        entityId: me.sub,
      });
      return { url: saved.url };
    } catch (err) {
      request.log.warn({ err }, 'avatar upload failed');
      reply.code(400).send({ error: 'Could not process image', code: 'upload/invalid' });
    }
  });

  app.delete('/api/repairer/me/avatar', async (request) => {
    const me = request.auth!;
    await db.update(users).set({ avatarUrl: null, updatedAt: new Date() }).where(eq(users.id, me.sub));
    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: 'user.avatar_self_removed',
      entityType: 'user',
      entityId: me.sub,
    });
    return { ok: true };
  });

  app.get('/api/repairer/active-event', async (request) => {
    const me = request.auth!;
    const rows = await db
      .select({ event: events, venue: venues })
      .from(events)
      .innerJoin(venues, eq(venues.id, events.venueId))
      .where(eq(events.status, 'active'))
      .orderBy(asc(events.date))
      .limit(1);
    if (rows.length === 0) {
      return { event: null, jobs: [], counts: null, myJobs: [] };
    }
    const evt = rows[0].event;
    const jobRows = await db
      .select({
        id: repairJobs.id,
        jobNumber: repairJobs.jobNumber,
        cardNumber: repairJobs.cardNumber,
        customerName: repairJobs.customerName,
        itemDescription: repairJobs.itemDescription,
        faultDescription: repairJobs.faultDescription,
        itemBrand: repairJobs.itemBrand,
        status: repairJobs.status,
        repairerId: repairJobs.repairerId,
        repairerName: users.displayName,
        createdAt: repairJobs.createdAt,
        acceptedAt: repairJobs.acceptedAt,
        completedAt: repairJobs.completedAt,
        categoryId: repairJobs.itemCategoryId,
        category: skillCategories.name,
        categoryIcon: skillCategories.icon,
        categoryColour: skillCategories.colour,
        itemIsElectrical: repairJobs.isElectrical,
        categoryIsElectrical: skillCategories.isElectrical,
        patResult: repairJobs.patResult,
      })
      .from(repairJobs)
      .leftJoin(skillCategories, eq(skillCategories.id, repairJobs.itemCategoryId))
      .leftJoin(users, eq(users.id, repairJobs.repairerId))
      .where(eq(repairJobs.eventId, evt.id))
      .orderBy(desc(repairJobs.createdAt));

    // Electrical items are picked out in the queue while the cafe does PAT
    // tests. With PAT testing off, nothing is picked out.
    const { patTestingEnabled } = await cafeFeatures();
    const jobs = jobRows.map(({ itemIsElectrical, categoryIsElectrical, patResult, ...job }) => ({
      ...job,
      needsPat: needsPatTest(patTestingEnabled, itemIsElectrical, categoryIsElectrical),
      patResult: patTestingEnabled ? patResult : null,
    }));

    const counts = {
      waiting: jobs.filter((j) => j.status === 'waiting').length,
      in_progress: jobs.filter((j) => j.status === 'in_progress').length,
      completed: jobs.filter((j) => j.status === 'completed').length,
      cannot_repair: jobs.filter((j) => j.status === 'cannot_repair').length,
      awaiting_return: jobs.filter((j) => j.status === 'awaiting_return').length,
    };

    // The volunteers, so the desk can see at a glance who is free. Someone is
    // "here" when they are on the session's list of attending repairers, or
    // are working on a repair at it. Everyone else who can repair is listed
    // too, so the desk can add them when they arrive.
    const [people, attending, categories] = await Promise.all([
      db
        .select({ id: users.id, displayName: users.displayName, role: users.role, skills: users.skills, avatarUrl: users.avatarUrl })
        .from(users)
        .where(eq(users.isActive, true)),
      db.select({ userId: repairerEvents.userId }).from(repairerEvents).where(eq(repairerEvents.eventId, evt.id)),
      db.select({ id: skillCategories.id, name: skillCategories.name, colour: skillCategories.colour }).from(skillCategories),
    ]);
    const attendingIds = new Set(attending.map((a) => a.userId));
    const categoryName = new Map(categories.map((c) => [c.id, c.name]));
    const categoryColour = new Map(categories.map((c) => [c.id, c.colour]));
    const repairers = people
      .map((p) => {
        const theirs = jobs.filter((j) => j.repairerId === p.id);
        const busyWith = theirs
          .filter((j) => j.status === 'in_progress')
          .map((j) => ({ id: j.id, jobNumber: j.jobNumber, cardNumber: j.cardNumber, itemDescription: j.itemDescription, since: j.acceptedAt ?? j.createdAt }));
        const finished = theirs.filter((j) => (j.status === 'completed' || j.status === 'cannot_repair') && j.completedAt);
        const lastFinished = finished
          .map((j) => new Date(j.completedAt as unknown as string).getTime())
          .reduce((a, b) => Math.max(a, b), 0);
        return {
          id: p.id,
          displayName: p.displayName,
          role: p.role,
          skills: (p.skills ?? []).map((id) => categoryName.get(id)).filter((n): n is string => Boolean(n)),
          // The category ids, so the desk can suggest someone who fixes this kind of thing.
          skillIds: (p.skills ?? []).filter((id) => categoryName.has(id)),
          // The same skills with their category colours, for tags.
          skillTags: (p.skills ?? [])
            .filter((id) => categoryName.has(id))
            .map((id) => ({ name: categoryName.get(id) as string, colour: categoryColour.get(id) ?? null })),
          avatarUrl: p.avatarUrl ?? null,
          // Starting a repair adds someone to the attending list, so the list
          // is enough. Someone working on a repair is here whatever it says.
          here: attendingIds.has(p.id) || busyWith.length > 0,
          busyWith,
          finishedCount: finished.length,
          lastFinishedAt: lastFinished ? new Date(lastFinished).toISOString() : null,
        };
      })
      // Admins who are not at the session and have no repairs are left out,
      // so the list is the people who fix things. Welcome desk volunteers do
      // not repair, so they are never on it.
      .filter((r) => r.role !== 'desk' && (r.role === 'repairer' || r.here))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));

    return {
      event: { ...evt, venueName: rows[0].venue.name },
      jobs,
      counts,
      repairers,
      myJobs: jobs.filter((j) => j.repairerId === me.sub && j.status === 'in_progress'),
    };
  });

  // Say whether someone is at today's session. An admin or the welcome desk
  // can do this for anyone, a repairer only for themselves.
  app.put('/api/repairer/active-event/here', async (request, reply) => {
    const me = request.auth!;
    const body = (request.body ?? {}) as { userId?: unknown; here?: unknown };
    const userId = typeof body.userId === 'string' ? body.userId : me.sub;
    if (typeof body.here !== 'boolean') {
      reply.code(400).send({ error: 'Say whether they are here', code: 'validation/failed' });
      return;
    }
    if (userId !== me.sub && !(await canRunDesk(me))) {
      reply.code(403).send({ error: 'Only an admin or the welcome desk can change this for someone else', code: 'auth/forbidden' });
      return;
    }
    const [activeEvent] = await db.select({ id: events.id }).from(events).where(eq(events.status, 'active')).limit(1);
    if (!activeEvent) {
      reply.code(400).send({ error: 'There is no session running', code: 'event/not_active' });
      return;
    }
    const [person] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, userId), eq(users.isActive, true))).limit(1);
    if (!person) {
      reply.code(404).send({ error: 'Volunteer not found', code: 'user/not_found' });
      return;
    }
    if (body.here) await markHere(activeEvent.id, userId);
    else {
      await db
        .delete(repairerEvents)
        .where(and(eq(repairerEvents.eventId, activeEvent.id), eq(repairerEvents.userId, userId)));
    }
    return { ok: true };
  });

  // Staff-assisted check-in. Lets a logged-in repairer register an item on
  // behalf of a walk-in who can't use the QR self-service flow (e.g. no phone).
  // The job is created against the *active* event — the same one the dashboard
  // shows — so it drops straight into the shared queue everyone is watching.
  app.post('/api/repairer/checkin', async (request, reply) => {
    const me = request.auth!;
    const parsed = assistedCheckInSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400).send(validationFailed(parsed.error));
      return;
    }
    const data = parsed.data;

    const [activeEvent] = await db
      .select()
      .from(events)
      .where(eq(events.status, 'active'))
      .orderBy(asc(events.date))
      .limit(1);
    if (!activeEvent) {
      reply.code(400).send({ error: 'There is no active event to check in to', code: 'event/not_active' });
      return;
    }

    const customerName = data.customerName?.trim() || null;
    const customerContact = data.customerContact?.trim() || null;
    // Only record consent when we are actually storing something personal.
    const hasPii = Boolean(customerName) || Boolean(customerContact);
    const gdprConsent = hasPii ? data.gdprConsent === true : false;
    // Mint a tracking token like the public flow so the item still has a stable
    // tracker, even though a device-less customer will rely on the job number.
    const customerToken = randomToken(16);

    const [cafe] = await db.select({ dataRetentionDays: cafes.dataRetentionDays }).from(cafes).limit(1);
    const retentionDays = cafe?.dataRetentionDays ?? env.DATA_RETENTION_DEFAULT_DAYS;
    const retentionDate = new Date();
    retentionDate.setDate(retentionDate.getDate() + retentionDays);

    // A card number only has to be unique among the open jobs in this event.
    // While the cafe does not use cards, a number sent anyway is ignored.
    const cardNumber = (await cafeFeatures()).cardNumbersEnabled ? (data.cardNumber ?? null) : null;
    if (cardNumber != null && (await cardInUse(activeEvent.id, cardNumber))) {
      reply.code(409).send(cardInUseError(cardNumber));
      return;
    }

    const [job] = await withJobNumber((jobNumber) =>
      db
        .insert(repairJobs)
        .values({
          eventId: activeEvent.id,
          jobNumber,
          customerName,
          customerContact,
          customerToken,
          itemDescription: data.itemDescription,
          itemCategoryId: data.itemCategoryId ?? null,
          // Recorded now so the CO2 saving can be worked out at the end. The
          // repairer can correct it if the visitor picked the wrong thing.
          co2FactorId: data.co2FactorId ?? null,
          itemBrand: data.itemBrand ?? null,
          weightKg: data.weightKg != null ? String(data.weightKg) : null,
          isFirstVisit: data.isFirstVisit ?? null,
          cardNumber,
          faultDescription: data.faultDescription,
          gdprConsent,
          dataRetentionDate: retentionDate.toISOString().slice(0, 10),
        })
        .returning(),
    );
    const jobNumber = job.jobNumber;

    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: 'checkin.assisted',
      entityType: 'repair_job',
      entityId: job.id,
      metadata: { eventId: activeEvent.id, jobNumber },
    });

    return {
      id: job.id,
      jobNumber: job.jobNumber,
      status: job.status,
      customerToken,
    };
  });

  app.get('/api/repairer/jobs/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const rows = await db
      .select({
        job: repairJobs,
        category: skillCategories,
        event: events,
        venue: venues,
        repairer: repairerSummary,
      })
      .from(repairJobs)
      .leftJoin(skillCategories, eq(skillCategories.id, repairJobs.itemCategoryId))
      .innerJoin(events, eq(events.id, repairJobs.eventId))
      .innerJoin(venues, eq(venues.id, events.venueId))
      .leftJoin(users, eq(users.id, repairJobs.repairerId))
      .where(eq(repairJobs.id, id))
      .limit(1);
    if (rows.length === 0) {
      reply.code(404).send({ error: 'Job not found', code: 'job/not_found' });
      return;
    }
    // The welcome desk works on today's session only. It does not look back
    // through visitors' details from past sessions.
    if (request.auth!.role === 'desk' && rows[0].event.status !== 'active') {
      reply.code(403).send({ error: 'The welcome desk can only open repairs at the session that is running', code: 'auth/forbidden' });
      return;
    }
    const images = await db
      .select()
      .from(repairImages)
      .where(eq(repairImages.repairJobId, id))
      .orderBy(asc(repairImages.createdAt));
    const job = rows[0].job;
    const features = await cafeFeatures();

    // The PAT test, while the cafe does them. Null otherwise, so the page
    // shows nothing about it.
    let pat = null;
    if (features.patTestingEnabled) {
      const [tester] = job.patTestedBy
        ? await db.select({ displayName: users.displayName }).from(users).where(eq(users.id, job.patTestedBy)).limit(1)
        : [];
      pat = {
        needed: needsPatTest(true, job.isElectrical, rows[0].category?.isElectrical),
        itemIsElectrical: job.isElectrical,
        categoryIsElectrical: rows[0].category?.isElectrical ?? false,
        result: job.patResult,
        testedAt: job.patTestedAt,
        testedBy: job.patTestedBy,
        testedByName: tester?.displayName ?? null,
        notes: job.patNotes,
      };
    }

    // What a repairer found out before the session, if it was pre-registered.
    const [pre] = await db
      .select({
        researchNotes: preRegistrations.researchNotes,
        createdAt: preRegistrations.createdAt,
        claimedAt: preRegistrations.claimedAt,
        repairerName: users.displayName,
      })
      .from(preRegistrations)
      .leftJoin(users, eq(users.id, preRegistrations.repairerId))
      .where(eq(preRegistrations.repairJobId, id))
      .limit(1);

    return { ...rows[0], job: withoutVisitorToken(job), images, pat, preRegistration: pre ?? null };
  });

  // ── PAT testing ────────────────────────────────────────────────────────
  // Record the result of a PAT test: who did it and when come from the
  // sign-in and the clock, never from the form. Only while the cafe does PAT
  // tests, and only by the repairer working on the item or an admin.
  async function patTarget(request: HubRequest, reply: HubReply) {
    const { id } = request.params as { id: string };
    const me = request.auth!;
    const { patTestingEnabled } = await cafeFeatures();
    if (!patTestingEnabled) {
      reply.code(404).send({ error: 'PAT testing is switched off', code: 'pat/off' });
      return null;
    }
    const [job] = await db.select().from(repairJobs).where(eq(repairJobs.id, id)).limit(1);
    if (!job) {
      reply.code(404).send({ error: 'Job not found', code: 'job/not_found' });
      return null;
    }
    if (!(await mayChangeRepair(me, job))) {
      reply.code(403).send({ error: 'Not your job', code: 'job/not_owner' });
      return null;
    }
    return job;
  }

  app.patch('/api/repairer/jobs/:id/pat', async (request, reply) => {
    const me = request.auth!;
    const parsed = patRecordSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400).send({ error: 'Choose Passed, Failed or Not needed', code: 'validation/failed' });
      return;
    }
    const job = await patTarget(request, reply);
    if (!job) return;
    const [updated] = await db
      .update(repairJobs)
      .set({
        patResult: parsed.data.result,
        patNotes: parsed.data.notes?.trim() || null,
        patTestedAt: new Date(),
        patTestedBy: me.sub,
        updatedAt: new Date(),
      })
      .where(eq(repairJobs.id, job.id))
      .returning();
    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: 'repair.pat_recorded',
      entityType: 'repair_job',
      entityId: job.id,
      metadata: { result: parsed.data.result },
    });
    return withoutVisitorToken(updated);
  });

  // Say whether this one item is electrical, whatever its category says.
  // Null goes back to following the category.
  app.patch('/api/repairer/jobs/:id/electrical', async (request, reply) => {
    const me = request.auth!;
    const body = (request.body ?? {}) as { isElectrical?: unknown };
    if (!(body.isElectrical === true || body.isElectrical === false || body.isElectrical === null)) {
      reply.code(400).send({ error: 'isElectrical must be true, false or null', code: 'validation/failed' });
      return;
    }
    const job = await patTarget(request, reply);
    if (!job) return;
    const [updated] = await db
      .update(repairJobs)
      .set({ isElectrical: body.isElectrical, updatedAt: new Date() })
      .where(eq(repairJobs.id, job.id))
      .returning();
    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: 'repair.electrical_changed',
      entityType: 'repair_job',
      entityId: job.id,
      metadata: { isElectrical: body.isElectrical },
    });
    return withoutVisitorToken(updated);
  });

  app.patch('/api/repairer/jobs/:id/accept', async (request, reply) => {
    const { id } = request.params as { id: string };
    const me = request.auth!;
    const [existing] = await db.select().from(repairJobs).where(eq(repairJobs.id, id)).limit(1);
    if (!existing) {
      reply.code(404).send({ error: 'Job not found', code: 'job/not_found' });
      return;
    }
    if (existing.status === 'completed' || existing.status === 'cannot_repair') {
      reply.code(409).send({ error: 'Job is already finished', code: 'job/already_finished' });
      return;
    }
    if (me.role === 'desk') {
      reply.code(403).send({ error: 'The welcome desk gives repairs to repairers. Choose who will do it.', code: 'job/desk_cannot_repair' });
      return;
    }
    if (existing.status === 'in_progress' && existing.repairerId === me.sub) {
      // Already mine — no-op
      return withoutVisitorToken(existing);
    }
    const isTakeover = existing.status === 'in_progress' && existing.repairerId && existing.repairerId !== me.sub;
    const previousRepairerId = existing.repairerId;
    const [updated] = await db
      .update(repairJobs)
      .set({ status: 'in_progress', repairerId: me.sub, acceptedAt: new Date(), updatedAt: new Date() })
      .where(eq(repairJobs.id, id))
      .returning();
    await markHere(existing.eventId, me.sub);
    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: isTakeover ? 'repair.taken_over' : 'repair.accepted',
      entityType: 'repair_job',
      entityId: id,
      metadata: isTakeover ? { previousRepairerId } : undefined,
    });
    return withoutVisitorToken(updated);
  });

  // The desk gives a repair to a repairer: the same as the repairer pressing
  // "Start this repair" themselves. Admins can do this for any repair, the
  // welcome desk for repairs at the session that is running.
  app.patch('/api/repairer/jobs/:id/assign', async (request, reply) => {
    const { id } = request.params as { id: string };
    const me = request.auth!;
    if (!(await canRunDesk(me))) {
      reply.code(403).send({ error: 'Only an admin or the welcome desk can give a repair to someone', code: 'auth/forbidden' });
      return;
    }
    const body = (request.body ?? {}) as { userId?: unknown };
    if (typeof body.userId !== 'string') {
      reply.code(400).send({ error: 'Choose a repairer', code: 'validation/failed' });
      return;
    }
    const [existing] = await db.select().from(repairJobs).where(eq(repairJobs.id, id)).limit(1);
    if (!existing) {
      reply.code(404).send({ error: 'Job not found', code: 'job/not_found' });
      return;
    }
    if (!isAdmin(me.role) && !(await isRunningSession(existing.eventId))) {
      reply.code(403).send({ error: 'The welcome desk can only give repairs at the session that is running', code: 'auth/forbidden' });
      return;
    }
    if (existing.status === 'completed' || existing.status === 'cannot_repair' || existing.status === 'returned') {
      reply.code(409).send({ error: 'Job is already finished', code: 'job/already_finished' });
      return;
    }
    const [person] = await db
      .select({ id: users.id, displayName: users.displayName, role: users.role })
      .from(users)
      .where(and(eq(users.id, body.userId), eq(users.isActive, true)))
      .limit(1);
    if (!person || person.role === 'desk') {
      reply.code(404).send({ error: 'Volunteer not found', code: 'user/not_found' });
      return;
    }
    if (existing.status === 'in_progress' && existing.repairerId === person.id) return withoutVisitorToken(existing);
    const [updated] = await db
      .update(repairJobs)
      .set({ status: 'in_progress', repairerId: person.id, acceptedAt: new Date(), updatedAt: new Date() })
      .where(eq(repairJobs.id, id))
      .returning();
    await markHere(existing.eventId, person.id);
    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: 'repair.assigned',
      entityType: 'repair_job',
      entityId: id,
      metadata: { repairerId: person.id, repairerName: person.displayName, previousRepairerId: existing.repairerId },
    });
    return withoutVisitorToken(updated);
  });

  app.patch('/api/repairer/jobs/:id/release', async (request, reply) => {
    const { id } = request.params as { id: string };
    const me = request.auth!;
    const [existing] = await db.select().from(repairJobs).where(eq(repairJobs.id, id)).limit(1);
    if (!existing) {
      reply.code(404).send({ error: 'Job not found', code: 'job/not_found' });
      return;
    }
    if (!(await mayChangeRepair(me, existing))) {
      reply.code(403).send({ error: 'Not your job', code: 'job/not_owner' });
      return;
    }
    const [updated] = await db
      .update(repairJobs)
      .set({ status: 'waiting', repairerId: null, acceptedAt: null, updatedAt: new Date() })
      .where(eq(repairJobs.id, id))
      .returning();
    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: 'repair.released',
      entityType: 'repair_job',
      entityId: id,
    });
    return withoutVisitorToken(updated);
  });

  app.patch('/api/repairer/jobs/:id/complete', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as {
      outcome: 'completed' | 'cannot_repair' | 'awaiting_return' | 'offsite';
      outcomeNotes?: string;
      partsUsed?: string;
      environmentalSavingKg?: number | null;
      /** Lets a repairer correct what the visitor picked. */
      co2FactorId?: string | null;
      /** The PAT test, recorded in the same step as finishing. */
      pat?: { result?: unknown; notes?: unknown } | null;
      /**
       * The visitor's details, checked with them before an item goes offsite.
       * Only read when the outcome is "offsite".
       */
      customerName?: string | null;
      customerContact?: string | null;
    };
    const me = request.auth!;
    if (!['completed', 'cannot_repair', 'awaiting_return', 'offsite'].includes(body?.outcome)) {
      reply.code(400).send({ error: 'Outcome required', code: 'validation/failed' });
      return;
    }
    // The same limits as an admin's edit. The CO2 figure reaches the public
    // pages and the shared figures, so it must be a real, sensible number.
    const kg = body.environmentalSavingKg;
    if (kg !== undefined && kg !== null && (typeof kg !== 'number' || !Number.isFinite(kg) || kg < 0 || kg > MAX_CO2_SAVING_KG)) {
      reply.code(400).send({ error: `The CO2 saving must be between 0 and ${MAX_CO2_SAVING_KG} kg`, code: 'validation/failed' });
      return;
    }
    const tooLong = (v: unknown, max: number) => v !== undefined && v !== null && (typeof v !== 'string' || v.length > max);
    if (tooLong(body.outcomeNotes, 2000) || tooLong(body.partsUsed, 500)) {
      reply.code(400).send({ error: 'Notes are too long', code: 'validation/failed' });
      return;
    }
    const isOffsite = body.outcome === 'offsite';
    if (isOffsite && (tooLong(body.customerName, 50) || tooLong(body.customerContact, 100))) {
      reply.code(400).send({ error: "The visitor's name or contact details are too long", code: 'validation/failed' });
      return;
    }
    // "Awaiting return" pauses a repair rather than finishing it: the visitor
    // is coming back with a part at a later session. "Offsite" is the same,
    // but the repairer has taken the item home. Neither counts towards a
    // repairer's total, and neither sets completedAt.
    const isPaused = body.outcome === 'awaiting_return' || isOffsite;
    const [existing] = await db.select().from(repairJobs).where(eq(repairJobs.id, id)).limit(1);
    if (!existing) {
      reply.code(404).send({ error: 'Job not found', code: 'job/not_found' });
      return;
    }
    if (!(await mayChangeRepair(me, existing))) {
      reply.code(403).send({ error: 'Not your job', code: 'job/not_owner' });
      return;
    }
    // Before an item leaves the hall, the visitor's details must be there.
    const visitor = {
      customerName: isOffsite && body.customerName !== undefined ? body.customerName?.trim() || null : existing.customerName,
      customerContact:
        isOffsite && body.customerContact !== undefined ? body.customerContact?.trim() || null : existing.customerContact,
    };
    // Whoever takes an item home is its repairer. The welcome desk does not
    // repair, so it can only send an item offsite with a repairer named.
    const offsiteRepairerId = existing.repairerId ?? (me.role === 'desk' ? null : me.sub);
    if (isOffsite) {
      const problem = offsiteProblem({ repairerId: offsiteRepairerId, customerContact: visitor.customerContact });
      if (problem) {
        reply.code(400).send(problem);
        return;
      }
    }

    // PAT testing. While the cafe does PAT tests, an electrical item cannot
    // be marked as fixed until a result is recorded, and an item that failed
    // cannot be marked as fixed at all: it is not safe to take home.
    const { patTestingEnabled } = await cafeFeatures();
    let pat: { result: PatResult; notes: string | null } | null = null;
    if (patTestingEnabled && body.pat) {
      const parsedPat = patRecordSchema.safeParse(body.pat);
      if (!parsedPat.success) {
        reply.code(400).send({ error: 'Choose Passed, Failed or Not needed for the PAT test', code: 'validation/failed' });
        return;
      }
      pat = { result: parsedPat.data.result, notes: parsedPat.data.notes?.trim() || null };
    }
    if (patTestingEnabled && body.outcome === 'completed') {
      const [category] = existing.itemCategoryId
        ? await db
            .select({ isElectrical: skillCategories.isElectrical })
            .from(skillCategories)
            .where(eq(skillCategories.id, existing.itemCategoryId))
            .limit(1)
        : [];
      if (needsPatTest(true, existing.isElectrical, category?.isElectrical)) {
        const result = pat?.result ?? existing.patResult;
        if (!result) {
          reply.code(400).send({
            error: 'This is an electrical item. Record the PAT test result before you mark it as fixed.',
            code: 'pat/required',
          });
          return;
        }
        if (result === 'fail') {
          reply.code(400).send({
            error: 'This item failed its PAT test, so it cannot be marked as fixed. Choose "Could not fix", or test it again.',
            code: 'pat/failed',
          });
          return;
        }
      }
    }

    // Work the saving out from the kind of thing it is. A number typed in by
    // hand always wins: whoever did that has looked at the actual item.
    const factorId =
      body.co2FactorId !== undefined ? body.co2FactorId : existing.co2FactorId ?? null;
    const manualKg =
      body.environmentalSavingKg !== undefined && body.environmentalSavingKg !== null
        ? body.environmentalSavingKg
        : null;
    const saving = await resolveSaving({ factorId, manualKg });

    const [updated] = await db
      .update(repairJobs)
      .set({
        status: body.outcome,
        ...(isOffsite ? { ...visitor, repairerId: offsiteRepairerId } : {}),
        outcomeNotes: body.outcomeNotes ?? existing.outcomeNotes ?? null,
        partsUsed: body.partsUsed ?? existing.partsUsed ?? null,
        co2FactorId: factorId,
        co2SavingKg: saving.savingKg === null ? null : String(saving.savingKg),
        co2SavingSource: saving.source,
        environmentalSavingKg:
          body.environmentalSavingKg !== undefined && body.environmentalSavingKg !== null
            ? String(body.environmentalSavingKg)
            : existing.environmentalSavingKg,
        completedAt: isPaused ? null : new Date(),
        ...(pat
          ? { patResult: pat.result, patNotes: pat.notes, patTestedAt: new Date(), patTestedBy: me.sub }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(repairJobs.id, id))
      .returning();

    // Count a repair once, when it is first finished. Saving a finished repair
    // again, to correct a note, must not add to the repairer's total.
    const wasFinished = existing.status === 'completed' || existing.status === 'cannot_repair';
    if (existing.repairerId && !isPaused && !wasFinished) {
      await db.run(
        sql`UPDATE users SET repair_count_cache = repair_count_cache + 1 WHERE id = ${existing.repairerId}`
      );
    }

    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: `repair.${body.outcome}`,
      entityType: 'repair_job',
      entityId: id,
    });
    return withoutVisitorToken(updated);
  });

  // The visitor's own verdict, recorded at the exit. Optional: a cafe that does
  // not ask simply never calls this. Sending `satisfaction: null` clears an
  // answer given by mistake.
  app.patch('/api/repairer/jobs/:id/feedback', async (request, reply) => {
    const { id } = request.params as { id: string };
    const me = request.auth!;
    if (!(await cafeFeatures()).askSatisfactionEnabled) {
      reply.code(404).send({ error: 'The exit question is switched off', code: 'feedback/off' });
      return;
    }
    const parsed = jobFeedbackSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400).send(validationFailed(parsed.error));
      return;
    }
    const [existing] = await db.select({ id: repairJobs.id }).from(repairJobs).where(eq(repairJobs.id, id)).limit(1);
    if (!existing) {
      reply.code(404).send({ error: 'Job not found', code: 'job/not_found' });
      return;
    }
    const { satisfaction, satisfactionComment } = parsed.data;
    const [updated] = await db
      .update(repairJobs)
      .set({
        satisfaction,
        satisfactionComment: satisfactionComment ?? null,
        updatedAt: new Date(),
      })
      .where(eq(repairJobs.id, id))
      .returning();
    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: 'repair.feedback',
      entityType: 'repair_job',
      entityId: id,
      metadata: { satisfaction },
    });
    return withoutVisitorToken(updated);
  });

  app.post('/api/repairer/jobs/:id/image', async (request, reply) => {
    const { id } = request.params as { id: string };
    const me = request.auth!;
    const stageQuery = (request.query as { stage?: string }).stage;
    const stage =
      stageQuery === 'completed'
        ? 'completed'
        : stageQuery === 'check_in'
          ? 'check_in'
          : 'during_repair';
    const file = await request.file();
    if (!file) {
      reply.code(400).send({ error: 'No file provided', code: 'upload/missing' });
      return;
    }
    const [job] = await db.select().from(repairJobs).where(eq(repairJobs.id, id)).limit(1);
    if (!job) {
      reply.code(404).send({ error: 'Job not found', code: 'job/not_found' });
      return;
    }
    const buf = await file.toBuffer();
    try {
      const saved = await saveValidatedImage(buf, file.mimetype, `repairs/${id}`, {
        maxLongestEdge: 2000,
        quality: 0.82,
      });
      const [img] = await db
        .insert(repairImages)
        .values({
          repairJobId: id,
          filePath: saved.relativePath,
          fileSizeBytes: saved.size,
          mimeType: saved.mimeType,
          stage,
          takenBy: me.sub,
        })
        .returning();
      return { id: img.id, url: saved.url, stage };
    } catch (err) {
      request.log.warn({ err }, 'image upload failed');
      reply.code(400).send({ error: 'Could not process image', code: 'upload/invalid' });
    }
  });

  app.get('/api/repairer/history', async (request) => {
    const me = request.auth!;
    const q = request.query as { page?: string; perPage?: string };
    const page = Math.max(1, Number(q.page ?? 1));
    const perPage = Math.min(100, Number(q.perPage ?? 25));
    const offset = (page - 1) * perPage;

    const [{ total }] = await db
      .select({ total: count() })
      .from(repairJobs)
      .where(eq(repairJobs.repairerId, me.sub));

    const rows = await db
      .select({
        id: repairJobs.id,
        jobNumber: repairJobs.jobNumber,
        itemDescription: repairJobs.itemDescription,
        status: repairJobs.status,
        completedAt: repairJobs.completedAt,
        createdAt: repairJobs.createdAt,
        category: skillCategories.name,
        eventDate: events.date,
        eventName: events.name,
      })
      .from(repairJobs)
      .leftJoin(skillCategories, eq(skillCategories.id, repairJobs.itemCategoryId))
      .innerJoin(events, eq(events.id, repairJobs.eventId))
      .where(eq(repairJobs.repairerId, me.sub))
      .orderBy(desc(repairJobs.createdAt))
      .limit(perPage)
      .offset(offset);

    return {
      data: rows,
      meta: { page, perPage, total: Number(total), totalPages: Math.ceil(Number(total) / perPage) },
    };
  });

  // Your own totals. Null when the cafe does not show figures for each repairer.
  app.get('/api/repairer/stats', async (request) => {
    const me = request.auth!;
    if (!(await repairerStatsOn())) return null;
    const allJobs = await db
      .select({ status: repairJobs.status, category: skillCategories.name })
      .from(repairJobs)
      .leftJoin(skillCategories, eq(skillCategories.id, repairJobs.itemCategoryId))
      .where(eq(repairJobs.repairerId, me.sub));
    const completed = allJobs.filter((j) => j.status === 'completed').length;
    const closed = allJobs.filter((j) => ['completed', 'cannot_repair'].includes(j.status)).length;
    const successRate = closed > 0 ? Math.round((completed / closed) * 100) : 0;
    const counts: Record<string, number> = {};
    for (const j of allJobs) {
      const k = j.category ?? 'Other';
      counts[k] = (counts[k] ?? 0) + 1;
    }
    const busiest = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return {
      total: allJobs.length,
      successRate,
      busiestCategory: busiest,
    };
  });
}
