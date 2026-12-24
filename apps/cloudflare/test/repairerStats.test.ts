// An admin can hide the figures for each repairer. See services/repairerStats.ts.
import { beforeAll, describe, expect, it } from 'vitest';
import { call, freshHub, setUpHub } from './helpers.js';

beforeAll(freshHub);

describe('figures for each repairer', () => {
  let admin = '';
  let eventId = '';
  const people: Record<string, { id: string; token: string }> = {};

  const setting = (on: boolean) =>
    call('/api/admin/settings/preferences', { method: 'PATCH', token: admin, json: { repairerStatsEnabled: on } });
  const session = async () => (await call(`/api/admin/stats/events/${eventId}`, { token: admin })).body;
  const listed = async (id: string) =>
    ((await call('/api/admin/users', { token: admin })).body as any[]).find((u) => u.id === id);

  async function repair(token: string, itemDescription: string) {
    const job = await call('/api/repairer/checkin', { token, json: { itemDescription, faultDescription: 'Dead' } });
    await call(`/api/repairer/jobs/${job.body.id}/accept`, { method: 'PATCH', token });
    const done = await call(`/api/repairer/jobs/${job.body.id}/complete`, {
      method: 'PATCH',
      token,
      json: { outcome: 'completed' },
    });
    expect(done.status, JSON.stringify(done.body)).toBe(200);
  }

  beforeAll(async () => {
    admin = (await setUpHub()).token;
    const venueId = (await call('/api/admin/venues', { token: admin })).body[0].id;
    const event = await call('/api/admin/events', {
      token: admin,
      json: {
        name: 'Saturday session',
        venueId,
        date: new Date().toISOString().slice(0, 10),
        startTime: '10:00',
        endTime: '13:00',
        isPublished: true,
      },
    });
    eventId = event.body.id;
    await call(`/api/admin/events/${eventId}/activate`, { method: 'POST', token: admin });
    for (const name of ['Zoe', 'Ben']) {
      const user = await call('/api/admin/users', {
        token: admin,
        json: { email: `${name.toLowerCase()}@example.org`, displayName: name, role: 'repairer' },
      });
      const login = await call(`/api/auth/reset/${user.body.resetToken}`, { json: { password: 'Soldering1Iron' } });
      people[name] = { id: user.body.user.id, token: login.body.accessToken };
      await call('/api/repairer/me', { method: 'PATCH', token: login.body.accessToken, json: { showOnPublicPage: true } });
    }
    // Zoe does more than Ben, so she comes first when the figures are shown.
    await repair(people.Zoe!.token, 'Kettle');
    await repair(people.Zoe!.token, 'Lamp');
    await repair(people.Ben!.token, 'Radio');
  });

  it('shows them until an admin turns them off', async () => {
    const { id, token } = people.Zoe!;
    expect((await call('/api/public/cafe')).body.repairerStatsEnabled).toBe(true);
    expect((await call('/api/repairer/stats', { token })).body.total).toBe(2);
    expect((await call(`/api/public/repairers/${id}`)).body.repairCount).toBe(2);
    expect((await listed(id)).repairCountCache).toBe(2);
    expect((await session()).repairers.map((r: any) => [r.displayName, r.count])).toEqual([['Zoe', 2], ['Ben', 1]]);
  });

  it('sends no figures for one person while off, and keeps the totals', async () => {
    const { id, token } = people.Zoe!;
    expect((await setting(false)).status).toBe(200);

    expect((await call('/api/public/cafe')).body.repairerStatsEnabled).toBe(false);
    expect((await call('/api/repairer/stats', { token })).body).toBeNull();
    expect((await call('/api/repairer/me', { token })).body.repairCountCache).toBeNull();
    const profile = await call(`/api/public/repairers/${id}`);
    expect(profile.status).toBe(200);
    expect(profile.body.repairCount).toBeNull();
    expect((await listed(id)).repairCountCache).toBeNull();
    expect((await call(`/api/admin/users/${id}`, { token: admin })).body.repairCountCache).toBeNull();

    const detail = await session();
    expect(detail.totals.completedCount).toBe(3);
    const none = { count: null, completedCount: null, avgDurationMin: null };
    // In alphabetical order, so the order does not give the figures away.
    expect(detail.repairers).toEqual([
      { id: people.Ben!.id, displayName: 'Ben', ...none },
      { id, displayName: 'Zoe', ...none },
    ]);

    // The repairer can still look back at their own repairs.
    expect((await call('/api/repairer/history', { token })).body.data).toHaveLength(2);
  });

  it('leaves volunteers out of the Linux report while off', async () => {
    const page = await call('/api/admin/settings/linux', { method: 'PATCH', token: admin, json: { linuxEnabled: true } });
    expect(page.status, JSON.stringify(page.body)).toBe(200);
    expect((await call('/api/admin/linux/stats', { token: admin })).body.byVolunteer).toBeNull();
    await setting(true);
    expect((await call('/api/admin/linux/stats', { token: admin })).body.byVolunteer).toEqual([]);
  });

  it('brings the figures back when turned on again', async () => {
    expect((await call('/api/repairer/stats', { token: people.Zoe!.token })).body.total).toBe(2);
  });
});
