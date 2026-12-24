// Repair guides and the cafe's iFixit key: off by default, asked in the setup
// wizard, asked once on the dashboard after an update, and never leaking the
// key. See routes/admin/ifixit.ts and services/ifixitKey.ts.
import { env } from 'cloudflare:workers';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN, call, freshHub, setUpHub } from './helpers.js';
import { expiresSoon } from '../src/services/ifixitKey.js';

const GOOD = 'good-key-1234567890';
const db = () => (env as unknown as { DB: D1Database }).DB;

/** What the pretend iFixit answers, and what it was asked. */
let guideStatus = 200;
let userStatus: number | null = null;
let asked: Array<{ path: string; auth: string | null }> = [];

const guide = (id: number) => ({
  guideid: id,
  title: 'Toaster Lever Replacement',
  url: `https://www.ifixit.com/Guide/Toaster/${id}`,
  author: { userid: 42, username: 'Kim Fixer' },
  tools: [{ text: 'Spudger', url: 'https://www.ifixit.com/products/spudger' }, { text: 'Rag', url: 'javascript:alert(1)' }],
  parts: [{ text: 'Lever', url: null, wiki_url: '/Item/Lever' }],
  steps: [{ title: '', lines: [{ text_raw: 'Unplug it.', bullet: 'red' }] }],
});

beforeEach(() => {
  guideStatus = 200;
  userStatus = null;
  asked = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any, init?: any) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    if (url.hostname !== 'www.ifixit.com') return new Response('{}', { status: 503 });
    const path = url.pathname.replace('/api/2.0', '');
    const auth = new Headers(init?.headers).get('authorization');
    asked.push({ path, auth });
    if (path === '/user') return Response.json({}, { status: userStatus ?? (auth === `Bearer ${GOOD}` ? 200 : 401) });
    if (guideStatus !== 200) return Response.json({}, { status: guideStatus });
    if (path === '/guides') return Response.json([]);
    return Response.json(guide(Number(path.split('/').pop())));
  });
});
afterEach(() => vi.restoreAllMocks());

const settings = (token: string) => call('/api/admin/ifixit', { token });
const save = (token: string, json: unknown) => call('/api/admin/ifixit', { method: 'PATCH', token, json });
const cafe = async () => (await call('/api/public/cafe')).body;

const wizard = (guides?: unknown) =>
  call('/api/setup/complete', {
    json: {
      admin: ADMIN,
      cafe: { name: 'Tinkerton Repair Café' },
      venue: { name: 'Village Hall' },
      publicUrl: 'https://hub.test',
      guides,
    },
  });

/** Back to a brand new hub, the way the demo does it. freshHub works once per file. */
async function newHub() {
  const { wipeEverything } = await import('../src/routes/admin/backup.js');
  const { seed } = await import('../src/db/migrate.js');
  const { forgetSetUp, resetCafeCache } = await import('../src/services/cafeCache.js');
  await call('/api/setup/status'); // makes sure the tables are there
  await wipeEverything();
  await db().prepare("DELETE FROM hub_meta WHERE key = 'ifixit_key'").run();
  await forgetSetUp();
  await seed(db(), { force: true });
  resetCafeCache();
}

beforeAll(freshHub);

describe('the setup wizard', () => {
  beforeEach(newHub);

  it('checks a key before setup is finished, and not after', async () => {
    const check = (key: string) => call('/api/setup/ifixit-key', { json: { key } });
    expect((await check(GOOD)).status).toBe(200);
    expect((await check('a-wrong-key-123')).body.code).toBe('ifixit/key_rejected');
    userStatus = 500;
    expect((await check(GOOD)).status).toBe(503);
    userStatus = null;
    await wizard({ key: null });
    expect((await check(GOOD)).status).toBe(404);
  });

  it('turns guides on with a working key', async () => {
    const token = (await wizard({ key: GOOD, expiresOn: '2099-01-01' })).body.accessToken;
    expect((await settings(token)).body).toMatchObject({ enabled: true, hasKey: true, expiresOn: '2099-01-01', shouldPrompt: false });
    expect((await cafe()).guidesEnabled).toBe(true);
  });

  it('leaves guides off, and does not ask again, when the answer is no', async () => {
    const token = (await wizard({ key: null })).body.accessToken;
    expect((await settings(token)).body).toMatchObject({ enabled: false, hasKey: false, shouldPrompt: false });
    expect((await cafe()).guidesEnabled).toBe(false);
  });

  it('still finishes setup when the key does not work, and asks later', async () => {
    const res = await wizard({ key: 'a-wrong-key-123' });
    expect(res.status).toBe(200);
    expect((await settings(res.body.accessToken)).body).toMatchObject({ enabled: false, hasKey: false, shouldPrompt: true });
  });
});

describe('a hub that has just updated', () => {
  let admin = '';
  beforeAll(async () => {
    await newHub();
    // This setup sends no answer about guides, which leaves the hub as an
    // update does: off, and nobody told.
    admin = (await setUpHub()).token;
  });

  it('has guides off, and never calls iFixit', async () => {
    expect((await settings(admin)).body).toMatchObject({ enabled: false, shouldPrompt: true, problem: null });
    expect((await call('/api/public/guides/recent')).status).toBe(404);
    expect((await call('/api/public/guides?q=toaster')).status).toBe(404);
    expect((await call('/api/public/guides/7')).status).toBe(404);
    expect(asked).toEqual([]);
    expect(await (await call('/sitemap.xml')).raw.text()).not.toContain('/guides');
  });

  it('asks once: "no thanks" is remembered', async () => {
    await call('/api/admin/ifixit/dismiss', { method: 'POST', token: admin, json: {} });
    expect((await settings(admin)).body).toMatchObject({ enabled: false, shouldPrompt: false });
  });

  it('is only for admins', async () => {
    expect((await call('/api/admin/ifixit')).status).toBe(401);
  });

  it('will not turn on without a key, or with a bad one', async () => {
    expect((await save(admin, { enabled: true })).body.code).toBe('ifixit/key_missing');
    expect((await save(admin, { enabled: true, key: 'a-wrong-key-123' })).body.code).toBe('ifixit/key_rejected');
    expect((await save(admin, { enabled: true, key: 'two words\nhere' })).body.code).toBe('ifixit/key_rejected');
    expect((await save(admin, { enabled: true, key: GOOD, expiresOn: '2027-02-31' })).body.code).toBe('ifixit/bad_date');
    expect((await settings(admin)).body).toMatchObject({ enabled: false, hasKey: false });
  });

  it('shows guides once a key is saved, and sends the key to iFixit', async () => {
    const res = await save(admin, { enabled: true, key: ` ${GOOD} ` });
    expect(res.body).toMatchObject({ enabled: true, hasKey: true, problem: null });
    asked = [];
    const shown = await call('/api/public/guides/101');
    expect(asked).toEqual([{ path: '/guides/101', auth: `Bearer ${GOOD}` }]);
    expect(shown.body.author).toEqual({ name: 'Kim Fixer', url: 'https://www.ifixit.com/User/42' });
    expect(shown.body.parts).toEqual([{ name: 'Lever', url: 'https://www.ifixit.com/Item/Lever' }]);
    expect(shown.body.tools).toEqual([
      { name: 'Spudger', url: 'https://www.ifixit.com/products/spudger' },
      { name: 'Rag', url: null },
    ]);
    // The sitemap's data is remembered for a minute.
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 61_000);
    expect(await (await call('/sitemap.xml')).raw.text()).toContain('https://hub.test/guides<');
    expect(await (await call('/robots.txt')).raw.text()).toContain('Disallow: /guides/');
  });

  it('never gives the key away: not to browsers, the audit log or a backup', async () => {
    for (const path of ['/api/admin/ifixit', '/api/admin/settings', '/api/public/cafe']) {
      expect(await (await call(path, { token: admin })).raw.text()).not.toContain(GOOD);
    }
    const log = await db().prepare('SELECT * FROM audit_log').all();
    expect(JSON.stringify(log.results)).not.toContain(GOOD);
    const row = await db().prepare('SELECT * FROM cafes').all();
    expect(JSON.stringify(row.results)).not.toContain(GOOD);
    const { TABLES } = await import('../src/services/portable.js');
    expect(TABLES.map((t) => t.name)).not.toContain('hub_meta');
  });

  it('tells a missing guide from a fault, and warns the admin until it works again', async () => {
    guideStatus = 404;
    expect((await call('/api/public/guides/102')).status).toBe(404);
    expect((await settings(admin)).body.problem).toBe(null);
    guideStatus = 401;
    expect((await call('/api/public/guides/102')).status).toBe(503);
    expect((await settings(admin)).body.problem).toBe('rejected');
    guideStatus = 429;
    expect((await call('/api/public/guides/102')).status).toBe(503);
    expect((await settings(admin)).body.problem).toBe('limited');
    guideStatus = 200;
    expect((await call('/api/public/guides/102')).status).toBe(200);
    expect((await settings(admin)).body.problem).toBe(null);
  });

  it('can be switched off and on again without pasting the key', async () => {
    expect((await save(admin, { enabled: false })).body).toMatchObject({ enabled: false, hasKey: true });
    expect((await cafe()).guidesEnabled).toBe(false);
    expect((await save(admin, { enabled: true })).body).toMatchObject({ enabled: true, hasKey: true });
  });

  it('asks for the key again after a restore onto a new hub, which brings only the switch', async () => {
    await db().prepare("DELETE FROM hub_meta WHERE key = 'ifixit_key'").run();
    expect((await settings(admin)).body).toMatchObject({ enabled: true, hasKey: false, problem: 'missing' });
    expect((await cafe()).guidesEnabled).toBe(false);
  });

  it('removes the key and turns guides off', async () => {
    await save(admin, { enabled: true, key: GOOD });
    expect((await save(admin, { key: null })).body).toMatchObject({ enabled: false, hasKey: false, shouldPrompt: false });
  });
});

it('warns two weeks before a key runs out', () => {
  const now = Date.parse('2027-12-01T12:00:00Z');
  expect(expiresSoon('2027-12-15', now)).toBe(true);
  expect(expiresSoon('2027-12-16', now)).toBe(false);
  expect(expiresSoon('2027-11-30', now)).toBe(true);
  expect(expiresSoon(null, now)).toBe(false);
});
