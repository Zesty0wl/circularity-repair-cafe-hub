// Welcome desk access. A volunteer on the welcome desk checks visitors in,
// marks who is here and gives repairs to repairers, without being an admin.
// "Welcome desk" volunteers who do not repair get the new role "desk"; the role
// column is plain text, so that needs no change here. A repairer who also runs
// the desk keeps the role "repairer" and has this switch on. Off for everyone
// until an admin turns it on, so nothing changes before then.
export default `ALTER TABLE users ADD COLUMN desk_access INTEGER NOT NULL DEFAULT 0;`;
