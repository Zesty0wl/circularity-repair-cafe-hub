// The cafe's phone number, from Settings, Cafe profile. The box was there
// before, but nothing stored what was typed in it. Empty on every hub until an
// admin fills it in, so nothing changes before then.
export default `ALTER TABLE cafes ADD COLUMN contact_phone TEXT;`;
