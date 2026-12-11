// =============================================================================
//  Saying what is wrong with a form
//  ---------------------------------------------------------------------------
//  When the server cannot accept what a form sent, it used to answer only
//  "Validation failed". That told nobody which box to fix. A cafe setting up
//  its hub saw it, tried again, and could not tell what had changed.
//
//  This names the first field that is wrong and says what is wrong with it,
//  in plain words. The field name and the problem are also sent on their own,
//  so the website can show them in the visitor's language (lib/api.ts).
//  A schema that already gives its own message, such as "Use the 3-letter
//  country code", keeps it.
// =============================================================================
import { zodDefaultMessage, type ZodError, type ZodIssue } from '@circularity/shared';

/** Plain names for the fields our forms send, by path or by last key. */
const FIELD_LABELS: Record<string, string> = {
  'admin.displayName': 'Your name',
  'admin.email': 'Your email',
  'admin.password': 'Password',
  'cafe.name': 'Cafe name',
  'venue.name': 'Venue name',
  'venue.address': 'Venue address',
  'venue.postcode': 'Postcode',
  'venue.notes': 'Venue notes',
  displayName: 'Name',
  email: 'Email',
  password: 'Password',
  name: 'Name',
  tagline: 'Tagline',
  description: 'Description',
  contactEmail: 'Contact email',
  contactPhone: 'Phone',
  websiteUrl: 'Website',
  publicUrl: 'Public URL',
  donateUrl: 'Donate link',
  socialLinks: 'Social media links',
  address: 'Address',
  postcode: 'Postcode',
  notes: 'Notes',
  primaryColor: 'Brand colour',
  accentColor: 'Accent colour',
  headingFont: 'Heading font',
  bodyFont: 'Body font',
  ordsCountry: 'Country',
  googleReview: 'Google reviews',
  customerName: 'Visitor’s name',
  customerContact: 'Phone number or email',
  itemDescription: 'Item',
  faultDescription: 'Fault',
  itemBrand: 'Brand',
  itemCategoryId: 'Category',
  co2FactorId: 'Kind of thing',
  environmentalSavingKg: 'Carbon saving',
  weightKg: 'Weight',
  cardNumber: 'Card number',
  outcomeNotes: 'Repair notes',
  partsUsed: 'Parts used',
  satisfactionComment: 'Comment',
  date: 'Date',
  startTime: 'Start time',
  endTime: 'End time',
  venueId: 'Venue',
  status: 'Status',
  role: 'Role',
};

/** The name to show for an issue's field, or null for the form as a whole. */
function fieldLabel(path: Array<string | number>): string | null {
  const keys = path.filter((p): p is string => typeof p === 'string');
  if (keys.length === 0) return null;
  const full = keys.join('.');
  if (FIELD_LABELS[full]) return FIELD_LABELS[full];
  for (let i = keys.length - 1; i >= 0; i--) {
    if (FIELD_LABELS[keys[i]]) return FIELD_LABELS[keys[i]];
  }
  // A key we have no name for: "someField" reads as "Some field".
  const words = keys[keys.length - 1].replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Whether a schema gave this issue its own message, rather than Zod's. */
function hasOwnMessage(issue: ZodIssue): boolean {
  return issue.message !== zodDefaultMessage(issue);
}

/** What is wrong, as a sentence with {placeholders}, and their values. */
function describe(issue: ZodIssue): { problem: string; params?: Record<string, string | number> } {
  if (hasOwnMessage(issue)) return { problem: issue.message };
  switch (issue.code) {
    case 'invalid_type':
      return issue.received === 'undefined' || issue.received === 'null'
        ? { problem: 'Fill this in.' }
        : { problem: 'This is not the right kind of answer.' };
    case 'invalid_string':
      if (issue.validation === 'url') return { problem: 'Enter a full web address that starts with https://' };
      if (issue.validation === 'email') return { problem: 'Enter a valid email address.' };
      if (issue.validation === 'uuid') return { problem: 'Choose one from the list.' };
      return { problem: 'This is not in the right format.' };
    case 'too_small':
      if (issue.type === 'string') {
        return Number(issue.minimum) <= 1
          ? { problem: 'Fill this in.' }
          : { problem: 'Use at least {n} characters.', params: { n: Number(issue.minimum) } };
      }
      if (issue.type === 'number') return { problem: 'Use a number of {n} or more.', params: { n: Number(issue.minimum) } };
      return { problem: 'Add at least {n}.', params: { n: Number(issue.minimum) } };
    case 'too_big':
      if (issue.type === 'string') return { problem: 'Use at most {n} characters.', params: { n: Number(issue.maximum) } };
      if (issue.type === 'number') return { problem: 'Use a number of {n} or less.', params: { n: Number(issue.maximum) } };
      return { problem: 'Use at most {n}.', params: { n: Number(issue.maximum) } };
    case 'invalid_enum_value':
      return { problem: 'Choose one from the list.' };
    default:
      return { problem: 'This is not right. Check it and try again.' };
  }
}

/**
 * The reply when a form's data does not pass its schema. `details` is kept,
 * as before, for anything that reads it.
 */
export function validationFailed(error: ZodError) {
  const issue = error.issues[0];
  const details = error.flatten();
  if (!issue) return { error: 'Validation failed', code: 'validation/failed', details };
  const field = fieldLabel(issue.path);
  const { problem, params } = describe(issue);
  const filled = problem.replace(/\{(\w+)\}/g, (_, k: string) => String(params?.[k] ?? `{${k}}`));
  return {
    error: field ? `${field}: ${filled}` : filled,
    code: 'validation/failed',
    details,
    field,
    problem,
    problemParams: params ?? null,
  };
}
