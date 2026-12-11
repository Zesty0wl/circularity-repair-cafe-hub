// Welcome desk access. A volunteer on the welcome desk checks visitors in,
// marks who is here and gives repairs to repairers, without being an admin.
// Two kinds of volunteer have it:
//   - "Welcome desk" (role desk): runs the desk and does not repair.
//   - "Repairer and welcome desk" (a repairer with deskAccess on).
// It covers the session that is running, and nothing an admin runs the cafe
// with: no settings, volunteers, statistics, downloads or past sessions.
import { beforeAll, describe, expect, it } from 'vitest';
import { call, freshHub, setUpHub } from './helpers.js';

beforeAll(freshHub);

let admin = '';
let venueId = '';
let checkInToken = '';
let pastJobId = '';
const people: Record<string, { token: string; id: string }> = {};

async function makeVolunteer(email: string, displayName: string, role: string, deskAccess = false) {
  const user = await call('/api/admin/users', { token: admin, json: { email, displayName, role, deskAccess } });
  expect(user.status, JSON.stringify(user.body)).toBe(200);
  const signedIn = await call(`/api/auth/reset/${user.body.resetToken}`, { json: { password: 'Soldering1Iron' } });
  expect(signedIn.status, JSON.stringify(signedIn.body)).toBe(200);
  return { token: signedIn.body.accessToken as string, id: user.body.user.id as string, signedIn };
}

async function startSession(name: string): Promise<{ id: string; token: string }> {
  const today = new Date().toISOString().slice(0, 10);
  const event = await call('/api/admin/events', {
    token: admin,
    json: { name, venueId, date: today, startTime: '10:00', endTime: '13:00', isPublished: true },
  });
  expect(event.status, JSON.stringify(event.body)).toBe(200);
  await call(`/api/admin/events/${event.body.id}/activate`, { method: 'POST', token: admin });
  return { id: event.body.id, token: event.body.checkInToken };
}

async function checkIn(item: string, token = checkInToken): Promise<string> {
  const res = await call(`/api/checkin/${token}/jobs`, {
    json: { customerName: 'Sam', customerContact: '07700 900123', gdprConsent: true, itemDescription: item, faultDescription: 'Broken' },
  });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.id;
}

beforeAll(async () => {
  admin = (await setUpHub()).token;
  venueId = (await call('/api/admin/venues', { token: admin })).body[0].id;

  // A session from earlier, now finished, with a repair in it.
  const past = await startSession('Last month');
  pastJobId = await checkIn('Old lamp', past.token);
  const done = await call(`/api/admin/events/${past.id}/complete`, { method: 'POST', token: admin, json: {} });
  expect(done.status, JSON.stringify(done.body)).toBe(200);

  checkInToken = (await startSession('Today')).token;

  people.desk = await makeVolunteer('greeter@fix.example', 'Gwen Greeter', 'desk');
  people.both = await makeVolunteer('both@fix.example', 'Bo Both', 'repairer', true);
  people.ada = await makeVolunteer('ada@fix.example', 'Ada Fixwell', 'repairer');
  people.ben = await makeVolunteer('ben@fix.example', 'Ben Bodge', 'repairer');
});

describe('signing in', () => {
  it('says who can run the welcome desk, so the menu can show it', async () => {
    const desk = await call('/api/auth/login', { json: { email: 'greeter@fix.example', password: 'Soldering1Iron' } });
    expect(desk.body.user.role).toBe('desk');
    expect(desk.body.user.deskAccess).toBe(true);
    const both = await call('/api/auth/login', { json: { email: 'both@fix.example', password: 'Soldering1Iron' } });
    expect(both.body.user.deskAccess).toBe(true);
    const ada = await call('/api/auth/login', { json: { email: 'ada@fix.example', password: 'Soldering1Iron' } });
    expect(ada.body.user.deskAccess).toBe(false);
    const me = await call('/api/repairer/me', { token: people.desk.token });
    expect(me.body.deskAccess).toBe(true);
  });

  it('keeps desk access off for every volunteer an older hub already had', async () => {
    const list = (await call('/api/admin/users', { token: admin })).body as any[];
    expect(list.find((u) => u.email === 'ada@fix.example').deskAccess).toBe(false);
  });
});

describe('what the welcome desk can do at today’s session', () => {
  it('checks a visitor in', async () => {
    const res = await call('/api/repairer/checkin', {
      token: people.desk.token,
      json: { customerName: 'Pat', customerContact: 'pat@example.com', gdprConsent: true, itemDescription: 'Radio', faultDescription: 'No sound' },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  });

  it('marks repairers as here, and as gone home', async () => {
    for (const who of [people.desk, people.both]) {
      const here = await call('/api/repairer/active-event/here', { method: 'PUT', token: who.token, json: { userId: people.ada.id, here: true } });
      expect(here.status, JSON.stringify(here.body)).toBe(200);
    }
    const gone = await call('/api/repairer/active-event/here', { method: 'PUT', token: people.desk.token, json: { userId: people.ada.id, here: false } });
    expect(gone.status).toBe(200);
  });

  it('lists the repairers but never the desk volunteer', async () => {
    const session = await call('/api/repairer/active-event', { token: people.desk.token });
    const names = session.body.repairers.map((r: any) => r.displayName);
    expect(names).toContain('Ada Fixwell');
    expect(names).toContain('Bo Both');
    expect(names).not.toContain('Gwen Greeter');
  });

  it('gives a repair to a repairer, and moves it to someone else', async () => {
    const job = await checkIn('Toaster');
    const given = await call(`/api/repairer/jobs/${job}/assign`, { method: 'PATCH', token: people.desk.token, json: { userId: people.ada.id } });
    expect(given.status, JSON.stringify(given.body)).toBe(200);
    expect(given.body.repairerId).toBe(people.ada.id);
    const moved = await call(`/api/repairer/jobs/${job}/assign`, { method: 'PATCH', token: people.both.token, json: { userId: people.ben.id } });
    expect(moved.status).toBe(200);
    expect(moved.body.repairerId).toBe(people.ben.id);
  });

  it('does not give a repair to the desk volunteer', async () => {
    const job = await checkIn('Hairdryer');
    const res = await call(`/api/repairer/jobs/${job}/assign`, { method: 'PATCH', token: admin, json: { userId: people.desk.id } });
    expect(res.status).toBe(404);
  });

  it('opens a repair, with the visitor’s contact details', async () => {
    const job = await checkIn('Kettle');
    const res = await call(`/api/repairer/jobs/${job}`, { token: people.desk.token });
    expect(res.status).toBe(200);
    expect(res.body.job.customerContact).toBe('07700 900123');
    expect(res.body.job.customerToken).toBeUndefined();
  });

  it('records the outcome of someone else’s repair', async () => {
    const job = await checkIn('Lamp');
    await call(`/api/repairer/jobs/${job}/assign`, { method: 'PATCH', token: people.desk.token, json: { userId: people.ada.id } });
    const res = await call(`/api/repairer/jobs/${job}/complete`, { method: 'PATCH', token: people.desk.token, json: { outcome: 'completed' } });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.status).toBe('completed');
    expect(res.body.repairerId).toBe(people.ada.id);
  });

  it('puts a repair back in the queue', async () => {
    const job = await checkIn('Clock');
    await call(`/api/repairer/jobs/${job}/assign`, { method: 'PATCH', token: admin, json: { userId: people.ben.id } });
    const res = await call(`/api/repairer/jobs/${job}/release`, { method: 'PATCH', token: people.both.token });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('waiting');
  });

  it('cannot send an item offsite without a repairer to take it', async () => {
    const job = await checkIn('Sewing machine');
    const res = await call(`/api/repairer/jobs/${job}/complete`, { method: 'PATCH', token: people.desk.token, json: { outcome: 'offsite' } });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('offsite/repairer_required');
  });

  it('does not start repairs itself, when it does not repair', async () => {
    const job = await checkIn('Fan');
    const desk = await call(`/api/repairer/jobs/${job}/accept`, { method: 'PATCH', token: people.desk.token });
    expect(desk.status).toBe(403);
    // A repairer who also runs the desk still repairs.
    const both = await call(`/api/repairer/jobs/${job}/accept`, { method: 'PATCH', token: people.both.token });
    expect(both.status).toBe(200);
  });

  it('sees today’s pre-registered items and checks them in', async () => {
    // Pre-registration is switched off on a new hub, so these answer 404 (not
    // 403): the desk is let through to them.
    const today = await call('/api/repairer/pre-registrations-today', { token: people.desk.token });
    expect([200, 404]).toContain(today.status);
    const arrive = await call('/api/repairer/pre-registrations/00000000-0000-4000-8000-000000000000/check-in', { method: 'POST', token: people.desk.token, json: {} });
    expect(arrive.status).not.toBe(403);
  });

  it('gets the link for the waiting-room screen', async () => {
    const res = await call('/api/repairer/display-link', { token: people.desk.token });
    expect(res.status).toBe(200);
    expect(res.body.path).toMatch(/^\/display\//);
  });
});

describe('what the welcome desk cannot do', () => {
  it('cannot change a repair from a past session', async () => {
    for (const who of [people.desk, people.both]) {
      const give = await call(`/api/repairer/jobs/${pastJobId}/assign`, { method: 'PATCH', token: who.token, json: { userId: people.ada.id } });
      expect(give.status).toBe(403);
      const finish = await call(`/api/repairer/jobs/${pastJobId}/complete`, { method: 'PATCH', token: who.token, json: { outcome: 'completed' } });
      expect(finish.status).toBe(403);
    }
  });

  it('cannot open a repair from a past session, when it does not repair', async () => {
    const res = await call(`/api/repairer/jobs/${pastJobId}`, { token: people.desk.token });
    expect(res.status).toBe(403);
  });

  it('cannot reach the pages for running the cafe', async () => {
    for (const path of ['/api/admin/dashboard', '/api/admin/users', '/api/admin/settings', '/api/admin/repairs', '/api/admin/stats/overview', '/api/admin/repairs/export.csv', '/api/admin/board', '/api/admin/display-link']) {
      const res = await call(path, { token: people.desk.token });
      expect(res.status, path).toBe(403);
      const both = await call(path, { token: people.both.token });
      expect(both.status, path).toBe(403);
    }
  });

  it('cannot reach pre-registrations or session photos, when it does not repair', async () => {
    expect((await call('/api/repairer/pre-registrations', { token: people.desk.token })).status).toBe(403);
    expect((await call('/api/repairer/pre-registrations/00000000-0000-4000-8000-000000000000', { token: people.desk.token })).status).toBe(403);
    expect((await call('/api/event-gallery/events', { token: people.desk.token })).status).toBe(403);
  });
});

describe('repairers without desk access', () => {
  it('still cannot give repairs, change other people’s, or mark others as here', async () => {
    const job = await checkIn('Blender');
    await call(`/api/repairer/jobs/${job}/assign`, { method: 'PATCH', token: admin, json: { userId: people.ben.id } });
    const give = await call(`/api/repairer/jobs/${job}/assign`, { method: 'PATCH', token: people.ada.token, json: { userId: people.ada.id } });
    expect(give.status).toBe(403);
    const finish = await call(`/api/repairer/jobs/${job}/complete`, { method: 'PATCH', token: people.ada.token, json: { outcome: 'completed' } });
    expect(finish.status).toBe(403);
    const release = await call(`/api/repairer/jobs/${job}/release`, { method: 'PATCH', token: people.ada.token });
    expect(release.status).toBe(403);
    const here = await call('/api/repairer/active-event/here', { method: 'PUT', token: people.ada.token, json: { userId: people.ben.id, here: true } });
    expect(here.status).toBe(403);
    const link = await call('/api/repairer/display-link', { token: people.ada.token });
    expect(link.status).toBe(403);
  });

  it('loses desk access at once when an admin turns it off', async () => {
    const off = await call(`/api/admin/users/${people.both.id}`, { method: 'PATCH', token: admin, json: { deskAccess: false } });
    expect(off.status).toBe(200);
    const job = await checkIn('Iron');
    // The same sign-in token as before: access is read from the volunteer each time.
    const give = await call(`/api/repairer/jobs/${job}/assign`, { method: 'PATCH', token: people.both.token, json: { userId: people.ada.id } });
    expect(give.status).toBe(403);
  });
});
