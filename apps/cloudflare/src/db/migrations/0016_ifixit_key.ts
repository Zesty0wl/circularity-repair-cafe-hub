// Repair guides need a free iFixit key from January 2027, so they are off
// until an admin adds one.
//
// guides_enabled: show the Repair guides section. Off on every hub, new or
// updated, until somebody turns it on.
// guides_prompted_version: the hub version at which we told the admins about
// it. Empty means nobody has been told yet, so the dashboard does it once.
//
// The key itself is not here. The cafe row travels with backups, and a key
// must not. See services/ifixitKey.ts.
export default `ALTER TABLE cafes ADD COLUMN guides_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE cafes ADD COLUMN guides_prompted_version TEXT;`;
