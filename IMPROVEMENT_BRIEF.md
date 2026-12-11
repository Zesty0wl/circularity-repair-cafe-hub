# Improvement brief: Circularity Repair Cafe Hub

## What it is
Free, open-source software that runs a repair cafe. Each cafe installs its own
copy on a free Cloudflare account. It has four parts that share one SvelteKit
web app and one Worker API:

- a **public website** (next session, what we repair, team, guides, contact);
- **check-in** for visitors, by QR code on their own phone or at the desk;
- a **repair queue** for volunteers on the day (take an item, record the
  outcome, PAT tests, items taken home), plus a waiting-room screen for a TV;
- an **admin area** (dashboard, sessions, all repairs, volunteers, statistics,
  settings).

The core task is a session day: visitors check in, the desk keeps the queue
moving, repairers take items and record what happened, and the numbers add up
afterwards.

## Who it is for
**Most users are retired, and technology is not something they enjoy.** That
is the main design principle for this run: simplicity and clarity come before
features, density or cleverness. In practice:

- fewer choices on each screen, with one obvious main action;
- large, readable text and big buttons with words on them, not icons alone;
- plain words for everything, and no hidden gestures, hover-only controls or
  tiny links;
- the same thing always looks and works the same way;
- forgiving: easy to undo, hard to make a mistake, clear about what happened.

- **Visitors**: members of the public, any age, often on a phone, often not
  confident with technology. They care about knowing when the session is,
  checking in quickly and knowing how long they will wait.
- **Repairers**: volunteers, many retired, using their own phone with greasy
  or busy hands. They care about seeing what is next and recording an outcome
  in a few taps.
- **Desk volunteers and organisers**: on a laptop or tablet at a busy table.
  They care about seeing the whole room at a glance, fixing mistakes quickly,
  and trusting that what they typed was saved.
- **Cafe admins** setting up and running the site, usually not technical.

The hub is in English and French.

## Benchmark
- Public site and check-in: the clarity of GOV.UK service pages, and the ease
  of a good event site (Eventbrite, Meetup).
- Staff screens: well made small-business tools such as Square, a restaurant
  order screen, or Linear for density and speed.

## Known weaknesses
From testers' feedback (December 2026), mostly now addressed in 1.19.0:
people were unsure whether changes saved, could not see who was free, and
found sorting and assigning slow. Other likely gaps: consistency between
screens built at different times, small tap targets on phones, empty and
error states, and 14 old svelte-check type errors.

## Focus areas
0. Simplicity and clarity for older, non-technical users, on every screen
   below. Remove or hide what is rarely needed before adding anything new.
1. The session-day flows: visitor check-in, the Repair queue and job page on a
   phone, the desk and admin repair screens on a laptop.
2. Clarity at a glance: status, waiting times, who is doing what.
3. Phone layouts and tap targets for repairers and visitors.
4. The public home page and event pages: finding the next session and what to
   bring.
5. Admin screens: consistency, feedback after saving, empty states.

## Constraints
- Stack stays as it is: SvelteKit, Tailwind 3.4, lucide-svelte, chart.js, the
  Worker API. No component library swap in this run (the projects guide
  suggests shadcn-svelte later, which needs a Tailwind v4 upgrade first: that
  is a separate decision for the developer).
- No new runtime dependencies unless there is a strong, logged reason.
- House style in `CLAUDE.md`: plain English, no em dashes, every string in
  `$t()`/`tNow()` with French in `packages/shared/src/i18n/fr.ts`, no
  coloured stripe along any edge of a card, row, banner or panel.
- Cafes choose their own brand colour and fonts, so designs must work with any
  brand colour. Use the Circularity brand pack only as the default.
- Database migrations must be safe on any older hub. Avoid schema changes
  unless a UX change really needs one.
- No tracking, analytics, paid services or new accounts.
- Do not touch deployment settings, wrangler config for live hubs, or the
  demo reset workflow.
- Nothing is pushed or released without the developer's go-ahead. Work stays
  on the `ux-refinement` branch, committed locally after each pass.
- Observation runs on a local hub (`wrangler dev --local`) filled by
  `demo/seed.py`, in Chrome at phone (390 px), tablet (820 px) and desktop
  (1280 px+) widths.

## Rubric
0. **Simplicity for non-technical users**: a retired volunteer who dislikes
   technology can use each screen without help or fear; one main action per
   screen; nothing unexplained. (This area carries the most weight.)
1. **Session-day speed**: check in, take an item and record an outcome in the
   fewest, most obvious steps; no dead ends.
2. **Clarity of wording and UI**: every screen says what it is for and what to
   do next, in plain English, with no jargon.
3. **Information at a glance**: queue, status, waits and who is doing what
   are readable from across a table, by older eyes; numbers are labelled.
4. **Navigation and structure**: people always know where they are and how
   to get back; menus match how cafes think.
5. **Phone and tablet layouts**: nothing overflows or is cramped at 390 px;
   tap targets at least 44 px; the TV screen reads from a distance.
6. **Accessibility (WCAG 2.2 AA)**: contrast, labels, focus order and
   visible focus, keyboard use, announced status changes, reduced motion.
7. **Visual design and consistency**: one system of spacing, type, buttons,
   cards and badges across public, staff and admin screens; looks good in any
   brand colour.
8. **Feedback, errors and empty states**: every save, failure and empty list
   tells people what happened and what to do.
9. **Public site**: the next session, where, what to bring and how to check in
   are clear within five seconds on a phone.
10. **First run and setup**: a new cafe gets from setup to a working first
    session without help.
11. **Performance**: pages feel instant on a mid-range phone; Lighthouse
    performance 90+ on key public pages.
12. **Reliability**: no console errors, broken links or layout glitches in the
    main flows; build, typecheck and tests clean.
