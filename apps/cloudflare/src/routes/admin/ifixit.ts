import type { App } from '../../lib/router.js';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { cafes } from '../../db/schema.js';
import { audit } from '../../utils/audit.js';
import { APP_VERSION } from '../../version.js';
import { checkKey, KEY_REJECTED, KEY_UNCHECKED } from '../../services/ifixit.js';
import { cleanDay, cleanKey, expiresSoon, removeKey, savedKey, saveKey } from '../../services/ifixitKey.js';

/** Everything the admin pages need. Never the key itself. */
async function view() {
  const [cafe] = await db
    .select({ enabled: cafes.guidesEnabled, prompted: cafes.guidesPromptedVersion })
    .from(cafes)
    .limit(1);
  const saved = await savedKey();
  const enabled = cafe?.enabled ?? false;
  // Something an admin has to put right, while guides are meant to be on.
  let problem: 'missing' | 'rejected' | 'limited' | 'expiring' | null = null;
  if (enabled) {
    if (!saved) problem = 'missing';
    else if (saved.state !== 'ok') problem = saved.state;
    else if (expiresSoon(saved.expiresOn)) problem = 'expiring';
  }
  return {
    enabled,
    hasKey: saved !== null,
    expiresOn: saved?.expiresOn ?? null,
    problem,
    shouldPrompt: Boolean(cafe) && !enabled && !cafe!.prompted,
  };
}

/**
 * Repair guides: the switch, and the cafe's iFixit key.
 *
 * New hubs are asked in the setup wizard. A hub that updates to the version
 * that brought this in is told once on the dashboard, because its guides stop
 * until somebody adds a key.
 */
export async function adminIfixitRoutes(app: App): Promise<void> {
  app.get('/api/admin/ifixit', async () => view());

  /** Leave a field out to keep it as it is. A null key removes the key. */
  app.patch('/api/admin/ifixit', async (request, reply) => {
    const me = request.auth!;
    const body = (request.body ?? {}) as { enabled?: unknown; key?: unknown; expiresOn?: unknown };
    const [cafe] = await db.select({ id: cafes.id, enabled: cafes.guidesEnabled }).from(cafes).limit(1);
    if (!cafe) {
      reply.code(404).send({ error: 'Cafe not initialized', code: 'cafe/missing' });
      return;
    }

    let saved = await savedKey();
    let enabled = typeof body.enabled === 'boolean' ? body.enabled : cafe.enabled;

    let expiresOn = saved?.expiresOn ?? null;
    if (body.expiresOn !== undefined) {
      expiresOn = body.expiresOn ? cleanDay(body.expiresOn) : null;
      if (body.expiresOn && !expiresOn) {
        reply.code(400).send({ error: 'Enter the day the key runs out, or leave it empty.', code: 'ifixit/bad_date' });
        return;
      }
    }

    if (body.key === null) {
      saved = null;
      enabled = false;
    } else if (body.key !== undefined) {
      const key = cleanKey(body.key);
      const answer = key ? await checkKey(key) : 'rejected';
      if (!key || answer === 'rejected') {
        reply.code(400).send({ error: KEY_REJECTED, code: 'ifixit/key_rejected' });
        return;
      }
      if (answer === 'unknown') {
        reply.code(503).send({ error: KEY_UNCHECKED, code: 'ifixit/unavailable' });
        return;
      }
      saved = { key, state: 'ok', expiresOn };
    }

    if (body.enabled === true && !saved) {
      reply.code(400).send({ error: 'Add your iFixit key first.', code: 'ifixit/key_missing' });
      return;
    }

    if (saved) await saveKey({ ...saved, expiresOn });
    else await removeKey();
    await db
      .update(cafes)
      .set({ guidesEnabled: enabled, guidesPromptedVersion: APP_VERSION, updatedAt: new Date() })
      .where(eq(cafes.id, cafe.id));
    await audit({
      request,
      actorId: me.sub,
      actorType: me.role,
      action: 'cafe.guides_updated',
      entityType: 'cafe',
      entityId: cafe.id,
      // What changed, never the key.
      metadata: { enabled, key: body.key === null ? 'removed' : body.key !== undefined ? 'replaced' : 'unchanged' },
    });
    return view();
  });

  /** "Not now". The guides stay off, and we do not ask again. */
  app.post('/api/admin/ifixit/dismiss', async () => {
    await db.update(cafes).set({ guidesPromptedVersion: APP_VERSION, updatedAt: new Date() });
    return { ok: true };
  });
}
