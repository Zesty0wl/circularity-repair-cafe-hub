// Changes from a cafe's first test runs at the desk (version 1.19.0):
//   - social media links and the phone number in Settings are saved,
//   - an admin can record the kind of thing, and the carbon totals follow,
//   - an item can go "offsite" with a repairer, once there is a way to reach
//     the visitor,
//   - the desk can give a repair to someone, and see who is free,
//   - the list of repairs can be sorted, and
//   - a form the server cannot accept says which box is wrong.
import { beforeAll, describe, expect, it } from 'vitest';
import { call, freshHub, setUpHub } from './helpers.js';

beforeAll(freshHub);

let admin = '';
let ada = '';
let adaId = '';
let ben = '';
let benId = '';
let venueId = '';
let checkInToken = '';

async function makeRepairer(email: string, displayName: string): Promise<{ token: string; id: string }> {
  const user = await call('/api/admin/users', { token: admin, json: { email, displayName, role: 'repairer' } });
  const signedIn = await call(`/api/auth/reset/${user.body.resetToken}`, { json: { password: 'Soldering1Iron' } });
  return { token: signedIn.body.accessToken, id: user.body.user.id };
}

async function checkIn(item: string, contact: string | null = null): Promise<string> {
  const res = await call(`/api/checkin/${checkInToken}/jobs`, {
    json: { customerName: 'Sam', customerContact: contact, gdprConsent: true, itemDescription: item, faultDescription: 'Broken' },
  });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.id;
}

beforeAll(async () => {
  admin = (await setUpHub()).token;
  venueId = (await call('/api/admin/venues', { token: admin })).body[0].id;
  ({ token: ada, id: adaId } = await makeRepairer('ada@fix.example', 'Ada Fixwell'));
  ({ token: ben, id: benId } = await makeRepairer('ben@fix.example', 'Ben Bodge'));
  const today = new Date().toISOString().slice(0, 10);
  const event = await call('/api/admin/events', {
    token: admin,
    json: { name: 'Session', venueId, date: today, startTime: '10:00', endTime: '13:00', isPublished: true },
  });
  expect(event.status, JSON.stringify(event.body)).toBe(200);
  checkInToken = event.body.checkInToken;
  await call(`/api/admin/events/${event.body.id}/activate`, { method: 'POST', token: admin });
});

describe('cafe profile', () => {
  it('saves social media links and the phone number, and shows them', async () => {
    const res = await call('/api/admin/settings', {
      method: 'PATCH',
      token: admin,
      json: { socialLinks: { facebook: 'https://facebook.com/tinkerton', instagram: 'https://instagram.com/tinkerton' }, contactPhone: '01234 567890' },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const cafe = (await call('/api/public/cafe')).body;
    expect(cafe.socialLinks).toEqual({ facebook: 'https://facebook.com/tinkerton', instagram: 'https://instagram.com/tinkerton' });
    expect(cafe.contactPhone).toBe('01234 567890');
  });

  it('only takes web addresses for social media, and says why', async () => {
    const res = await call('/api/admin/settings', {
      method: 'PATCH',
      token: admin,
      json: { socialLinks: { facebook: 'javascript:alert(1)' } },
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Social media links: Social media links must be web addresses that start with https://');
  });
});

describe('saying which box is wrong', () => {
  it('names the field and the problem', async () => {
    const res = await call('/api/admin/settings', { method: 'PATCH', token: admin, json: { websiteUrl: 'www.tinkerton.org' } });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('validation/failed');
    expect(res.body.error).toBe('Website: Enter a full web address that starts with https://');
    expect(res.body.field).toBe('Website');
    expect(res.body.problem).toBe('Enter a full web address that starts with https://');
    // The old details are still there for anything that reads them.
    expect(res.body.details.fieldErrors.websiteUrl).toBeTruthy();
  });

  it('fills in numbers', async () => {
    const id = await checkIn('Kettle');
    const res = await call(`/api/admin/repairs/${id}`, { method: 'PATCH', token: admin, json: { environmentalSavingKg: -5 } });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Carbon saving: Use a number of 0 or more.');
    expect(res.body.problemParams).toEqual({ n: 0 });
  });
});

describe('carbon saving from the admin page', () => {
  it('records the kind of thing and works the saving out again', async () => {
    const factors = (await call('/api/public/co2-factors')).body;
    const toaster = factors.factors.find((f: any) => f.co2eKg > 0);
    const id = await checkIn('Toaster');

    const picked = await call(`/api/admin/repairs/${id}`, { method: 'PATCH', token: admin, json: { co2FactorId: toaster.id } });
    expect(picked.status, JSON.stringify(picked.body)).toBe(200);
    expect(picked.body.co2FactorId).toBe(toaster.id);
    expect(picked.body.co2SavingSource).toBe('calculated');
    expect(Number(picked.body.co2SavingKg)).toBeCloseTo(toaster.co2eKg * factors.displacementRate, 2);

    // A figure typed in wins, as it does for a repairer.
    const typed = await call(`/api/admin/repairs/${id}`, { method: 'PATCH', token: admin, json: { environmentalSavingKg: 3.5 } });
    expect(typed.body.co2SavingSource).toBe('manual');
    expect(Number(typed.body.co2SavingKg)).toBe(3.5);

    // Saving other changes leaves the figure alone.
    const notes = await call(`/api/admin/repairs/${id}`, {
      method: 'PATCH',
      token: admin,
      json: { outcomeNotes: 'New element', environmentalSavingKg: 3.5, co2FactorId: toaster.id },
    });
    expect(Number(notes.body.co2SavingKg)).toBe(3.5);

    // Clearing the typed figure goes back to the worked-out one.
    const cleared = await call(`/api/admin/repairs/${id}`, { method: 'PATCH', token: admin, json: { environmentalSavingKg: null } });
    expect(cleared.body.co2SavingSource).toBe('calculated');
  });
});

describe('offsite', () => {
  it('needs a repairer and a way to reach the visitor', async () => {
    const id = await checkIn('Lamp');
    const noRepairer = await call(`/api/admin/repairs/${id}`, { method: 'PATCH', token: admin, json: { status: 'offsite' } });
    expect(noRepairer.status).toBe(400);
    expect(noRepairer.body.code).toBe('offsite/repairer_required');

    const noContact = await call(`/api/admin/repairs/${id}`, { method: 'PATCH', token: admin, json: { status: 'offsite', repairerId: adaId } });
    expect(noContact.status).toBe(400);
    expect(noContact.body.code).toBe('offsite/contact_required');

    const ok = await call(`/api/admin/repairs/${id}`, {
      method: 'PATCH',
      token: admin,
      json: { status: 'offsite', repairerId: adaId, customerContact: '07700 900123' },
    });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect(ok.body.status).toBe('offsite');
    expect(ok.body.completedAt).toBeNull();

    const dashboard = (await call('/api/admin/dashboard', { token: admin })).body;
    expect(dashboard.offsite.map((j: any) => j.id)).toContain(id);
    expect(dashboard.offsite.find((j: any) => j.id === id).repairerName).toBe('Ada Fixwell');
  });

  it('lets a repairer take an item home, with the details they checked', async () => {
    const id = await checkIn('Clock');
    await call(`/api/repairer/jobs/${id}/accept`, { method: 'PATCH', token: ben });

    const without = await call(`/api/repairer/jobs/${id}/complete`, { method: 'PATCH', token: ben, json: { outcome: 'offsite' } });
    expect(without.status).toBe(400);
    expect(without.body.code).toBe('offsite/contact_required');

    const res = await call(`/api/repairer/jobs/${id}/complete`, {
      method: 'PATCH',
      token: ben,
      json: { outcome: 'offsite', customerName: ' Sam Jones ', customerContact: ' 07700 900456 ', outcomeNotes: 'Needs a new spring' },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.status).toBe('offsite');
    expect(res.body.repairerId).toBe(benId);
    expect(res.body.customerName).toBe('Sam Jones');
    expect(res.body.customerContact).toBe('07700 900456');
    expect(res.body.completedAt).toBeNull();

    // Not counted as a repair yet.
    const users = (await call('/api/admin/users', { token: admin })).body as any[];
    expect(users.find((u) => u.id === benId).repairCountCache).toBe(0);

    // Back at the cafe, it carries on as an open repair.
    const back = await call(`/api/repairer/jobs/${id}/accept`, { method: 'PATCH', token: ben });
    expect(back.body.status).toBe('in_progress');
  });
});

describe('the desk', () => {
  it('shows who is here, who is busy and who is free', async () => {
    const id = await checkIn('Radio');
    await call(`/api/repairer/jobs/${id}/accept`, { method: 'PATCH', token: ada });

    const data = (await call('/api/repairer/active-event', { token: admin })).body;
    const adaRow = data.repairers.find((r: any) => r.id === adaId);
    expect(adaRow.here).toBe(true);
    expect(adaRow.busyWith.map((b: any) => b.id)).toContain(id);

    // Starting a repair marks you as here. Finishing it leaves you free.
    await call(`/api/repairer/jobs/${id}/complete`, { method: 'PATCH', token: ada, json: { outcome: 'completed' } });
    const after = (await call('/api/repairer/active-event', { token: admin })).body;
    const adaAfter = after.repairers.find((r: any) => r.id === adaId);
    expect(adaAfter.here).toBe(true);
    expect(adaAfter.busyWith).toEqual([]);
    expect(adaAfter.lastFinishedAt).toBeTruthy();
  });

  it('lets an admin mark people as here, and a repairer only themselves', async () => {
    const gone = await call('/api/repairer/active-event/here', { method: 'PUT', token: admin, json: { userId: adaId, here: false } });
    expect(gone.status).toBe(200);
    let data = (await call('/api/repairer/active-event', { token: admin })).body;
    expect(data.repairers.find((r: any) => r.id === adaId).here).toBe(false);

    const notAllowed = await call('/api/repairer/active-event/here', { method: 'PUT', token: ben, json: { userId: adaId, here: true } });
    expect(notAllowed.status).toBe(403);

    const self = await call('/api/repairer/active-event/here', { method: 'PUT', token: ada, json: { userId: adaId, here: true } });
    expect(self.status).toBe(200);
    data = (await call('/api/repairer/active-event', { token: admin })).body;
    expect(data.repairers.find((r: any) => r.id === adaId).here).toBe(true);
  });

  it('gives a waiting repair to a repairer', async () => {
    const id = await checkIn('Hairdryer');
    const byRepairer = await call(`/api/repairer/jobs/${id}/assign`, { method: 'PATCH', token: ben, json: { userId: adaId } });
    expect(byRepairer.status).toBe(403);

    const res = await call(`/api/repairer/jobs/${id}/assign`, { method: 'PATCH', token: admin, json: { userId: adaId } });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.status).toBe('in_progress');
    expect(res.body.repairerId).toBe(adaId);
    expect(res.body.acceptedAt).toBeTruthy();

    // Ada sees it as hers.
    const mine = (await call('/api/repairer/active-event', { token: ada })).body.myJobs;
    expect(mine.map((j: any) => j.id)).toContain(id);
  });
});

describe('sorting the list of repairs', () => {
  it('puts whoever has waited longest first, or sorts by job number', async () => {
    const newest = (await call('/api/admin/repairs', { token: admin })).body.data.map((r: any) => r.jobNumber);
    const oldest = (await call('/api/admin/repairs?sort=oldest', { token: admin })).body.data.map((r: any) => r.jobNumber);
    expect(oldest).toEqual([...newest].reverse());
    const byJob = (await call('/api/admin/repairs?sort=job_asc', { token: admin })).body.data.map((r: any) => r.jobNumber);
    expect(byJob).toEqual([...byJob].sort());
    const byJobDesc = (await call('/api/admin/repairs?sort=job_desc', { token: admin })).body.data.map((r: any) => r.jobNumber);
    expect(byJobDesc).toEqual([...byJob].reverse());
  });
});
