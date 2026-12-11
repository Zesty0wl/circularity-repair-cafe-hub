// A cafe that moves between venues can say so in the setup wizard. Its first
// venue is saved, but not as its home venue.
import { beforeAll, describe, expect, it } from 'vitest';
import { ADMIN, call, freshHub } from './helpers.js';

beforeAll(freshHub);

describe('setting up without a home venue', () => {
  it('keeps the venue but does not make it home', async () => {
    const res = await call('/api/setup/complete', {
      json: {
        admin: ADMIN,
        cafe: { name: 'Roaming Repair Café' },
        venue: { name: 'Church Hall', isHomeVenue: false },
        publicUrl: 'https://hub.test',
        telemetry: { level: 'none' },
      },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const venues = (await call('/api/admin/venues', { token: res.body.accessToken })).body;
    expect(venues).toHaveLength(1);
    expect(venues[0].isHomeVenue).toBe(false);
    expect((await call('/api/public/venue')).body).toBeNull();
  });
});
