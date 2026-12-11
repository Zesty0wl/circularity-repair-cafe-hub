# Improvement log: Circularity Repair Cafe Hub

Brief: `IMPROVEMENT_BRIEF.md`. Main principle: simplicity and clarity for
mostly retired users who do not enjoy technology.

How it is observed: a local hub (`wrangler dev --local --port 8799`, state in
the session scratchpad) filled by `demo/seed.py` (Tinkerton Repair Café, 9
sessions, 52 items, a session running today). Screenshots come from headless
Chrome over the DevTools protocol (`shoot.mjs` in the scratchpad) at 390 px
(phone), 820 px (tablet), 1280 px (desktop) and 1920 px (TV), signed out, as
the repairer and as the admin. The tool also records console errors, sideways
overflow and controls under 32 px tall.

## Current scores

After pass 1 (11 Dec 2026), taking the lower of my score and the independent reviewer's. "was" is the pass 0 baseline.

| # | Area | Score | Evidence |
|---|------|-------|----------|
| 0 | Simplicity | 4 (was 6) | Reviewer: session page 14+ controls; repair page three ways to save. Labels fixed, choices not yet reduced. |
| 1 | Session-day speed | 6 (was 7) | "Start this repair" is one tap, but recording an outcome on the admin repair page means a long form. |
| 2 | Wording | 5 (was 6) | PAT unexplained; "super_admin", "SEO", "reverse-proxy"; customer/visitor and event/session mixed. |
| 3 | At a glance | 6 (was 7) | Dashboard and TV board clear; meta text tiny and pale. |
| 4 | Navigation | 5 (was 6) | 13-item sidebar; "Live board" vs "Show on a screen"; menu "Events" vs "Plan a session". |
| 5 | Phone layouts | 5 (was 7) | No overflow, but small icon-only buttons on public event rows; queue title cut off; tiny meta text. |
| 6 | Accessibility | 5 (was 6) | Measured: 30 to 45% of staff text under 12.5 px; 5 to 12 low-contrast texts per staff page. |
| 7 | Visual consistency | 6 (was 7) | Badges and cards now consistent; monospace numbers look like code. |
| 8 | Feedback and empty states | 5 (was 7) | Mixed save-as-you-go and Save buttons; "(40 changes)"; "Avg repair time -". |
| 9 | Public site | 6 (was 7) | "Today" shown, but the main button during a session is still "See upcoming events". |
| 10 | First run | 4 (was 7) | Settings: 13 tabs of jargon; Volunteers opens on a pre-ticked data-tidy box. |
| 11 | Performance | ? (was ?) | Not measured yet. |
| 12 | Reliability | 7 (was 8) | No JS errors or 401s now; favicon 404 on check-in; 14 old type errors. |

## Backlog

Impact (H/M/L) / effort (S/M/L). Highest value first.

1. **Plain status words everywhere** (H/S): one helper for repair and session
   status; replace raw codes on the session page, repair page, events list.
2. **Friendly dates in staff screens** (H/S): "Fri 11 Dec 2026" instead of
   "2026-12-11" on events, all repairs, repair and session pages.
3. **Install prompt only for staff** (H/S): visitors checking in or tracking
   an item should never see "Install". Plain wording for staff.
4. **"Today" for today's session** (M/S): public home, events list, contact.
5. **Less noise**: hide "0 volunteers"; hide the repaircafe.org question while
   a session is running; group repeated activity lines (M/S).
6. **Unique page titles** for staff and admin pages (M/S).
7. **Safer session header** (H/M): "End session" stays; "Cancel" becomes
   "Cancel this session"; Delete moves to a danger area at the bottom; "Start"
   only for today's session.
8. **Repair page** (M/M): item name as the title; one status badge; fewer
   separate save buttons; explain less.
9. **All repairs filters** (M/M): label the date boxes; keep search, session
   and status visible and put the rest behind "More filters"; item name is a
   link.
10. **Bigger, darker small text** (H/M): raise 11 to 12 px labels to 13 to 14 px
    and darken pale greys in staff screens and the bottom tab bar.
11. **Simpler sidebar** (M/M): one name for sessions; merge "Live board" and
    "Show on a screen"; fewer links.
12. **Desk check-in photo choices** (L/S): two choices, plain words.
13. **No 401 noise for visitors** (L/S): do not try to refresh a session when
    nobody has signed in.
14. **Repairer queue header** (M/S): session name not cut off; for repairers,
    the next item matters more than "Check in a visitor".
15. Measure performance (Lighthouse-style timings) on public pages.

## Pass history

### Pass 0: baseline (11 Dec 2026)
- Seeded a fresh local hub with `demo/seed.py` and captured 25 screens.
- Chrome extension cannot resize the user's window and the hub forbids
  framing (`frame-ancestors 'none'`, correct for production), so phone and
  tablet views use headless Chrome instead.

### Pass 1: plain words, safer actions, less noise (11 Dec 2026)
Plan: backlog items 1 to 6 and 13 (all small), plus anything found on the way.
Verify by re-shooting the changed pages and running all checks.

Done:
- **Found and fixed a real bug:** Tailwind dropped 14 of the 17 status
  badge and dot styles, because their class names are built at runtime
  (`badge-{status}`). Status colours were missing on almost every staff
  screen. Fixed with a safelist in `tailwind.config.js`.
- New `lib/dates.ts`: "Today", "Tomorrow", "Fri 11 Dec 2026" instead of
  "2026-12-11". Used on Events, All repairs, a repair's page and a session's
  page.
- Plain session statuses (Planned, On now, Finished, Cancelled) and plain
  repair statuses wherever raw codes showed ("in_progress", "cannot_repair").
- Events list: "Items" not "Jobs"; the "On the website" badge is no longer a
  hidden switch; "Start" only for sessions due today or overdue.
- Session page: Cancel and Delete moved to a tinted panel at the bottom with
  an explanation; "Clone" is "Make a copy" with a date picker (it asked for a
  typed YYYY-MM-DD date); "Regenerate" is "New QR code" and now warns that
  printed posters stop working; repair list rows link to each item.
- All repairs: filters apply as soon as they change (no Apply button); search,
  session and status shown, the rest behind "More filters"; labelled date
  boxes; item names are links; "Download as a spreadsheet".
- Repair page: the item's name is the title; plain status.
- Install offer only on volunteers' pages, in plain words, with a visible "Not
  now" button.
- Public site: "Today" / "On today" for today's session (home, events,
  contact); no "0 volunteers".
- Dashboard: the repaircafe.org question waits until no session is running;
  repeated activity lines merge ("added or changed session photos (40
  changes)"); activity says "session", not "event".
- Every staff page has its own tab title.
- `/api/auth/refresh` answers 204 when nobody is signed in, so visitors'
  browsers no longer log a failed request on every page.
- French for all 47 new strings.

Verified: worker typecheck clean; svelte-check still the same 14 old errors
and no new ones; web build clean; 182/182 tests (one test updated for the
204); re-shot pages show no console errors except the check-in page's
missing `/favicon.ico`.

Critique after pass 1 (independent reviewer, screenshots only): better, and
a volunteer would notice the plain words, dates and status colours, but
"pass 1 fixed labels; it did not yet reduce choices". Weakest screen: the
admin repair page (PAT jargon first, three ways to save, outcome hidden in a
dropdown at the bottom that says "In progress" while the badge says "Being
repaired"). Other top problems: big red "End session" and "New QR code"
during a live session; live reassign dropdowns on every All repairs row;
event/session, customer/visitor, volunteer/repairer word mix; small pale
text; Settings jargon; Volunteers page opens on a data-tidy box with a
"Reset link" on every row. Two points were seed-data artefacts ("third
Saturday" text; waits all equal because the seeder made every repair at
once), noted but not acted on.

Measured (pass 1, all 25 pages): text under 12.5 px is 30 to 45% of text on
staff screens (dashboard 38 of 91, history 31 of 43); 5 to 12 low-contrast
texts per staff page; up to 34 controls under 32 px on All repairs.

### Pass 2: fewer risky choices, one word for each thing, readable text (11 Dec 2026)
Plan: the reviewer's problems 1, 3 (part), 4, 5, 6 and 8 (part). Verify with
the new text-size and contrast measurements in the screenshot tool.

Done:
- **Session page during a session:** "End session" is an outlined button,
  not solid red. "Cancel this session" only shows for planned sessions. "New
  QR code" and the cancel/delete panel are hidden while a session runs, so
  printed posters cannot be broken by mistake.
- **All repairs:** the live repairer dropdown on every row is gone (one stray
  choice reassigned an item). The name shows as text, or "Not taken yet".
  Assigning stays on the Repair queue and on each repair's page.
- **One word for each thing:** "Sessions" in the menu, page title and
  buttons ("Plan a session", "All sessions"); "Visitor" instead of
  "Customer" (lists, repair page, session page, Settings help text);
  "Volunteers" as the page title. "Live board" and the dashboard's separate
  "Show on a screen" button became one "Waiting-room screen" button.
- **Repair page:** "Where is it up to?" is now the first field, in the same
  words as the badge (it was last, and said "In progress" next to a "Being
  repaired" badge). PAT is "Electrical safety test (PAT)"; "Save test
  result". The assign box says "This saves straight away."
- **Readable text:** the smallest Tailwind size is 13 px (was 12); 77 uses of
  pale `text-slate-400` are now `text-slate-500`; 10 and 11 px labels raised;
  category labels use the darker shade of their colour (pale yellows were
  2.5:1).
- **Repairer queue:** long session names wrap instead of "Tinkerton
  sessi..."; "Check in a visitor" is the main button only for organisers.
- **Photo choices:** the third "Use in-page camera preview" button only shows
  on computers (phones already open the camera from "Take a photo"). Plain
  labels: "Choose a photo you already took", "Use this computer's camera".

Measured, pass 1 to pass 2 (25 pages): text under 12.5 px went from 30 to
45% of staff text to 0 on every page except the Statistics calendar's axis
labels (19); low-contrast texts per staff page went from 5 to 12 to 0 to 2.

Verified: shared and worker typecheck clean; svelte-check same 14 old errors;
web build clean; 182/182 tests; all new strings have French.

Not done yet (next pass): the repair page still has three places that save;
"Published on public calendar" tick box repeats the green banner on the
session page; monospace repair numbers; "Fixed today" vs "Finished" on the
queue; Settings jargon and the Volunteers data-tidy box.

## Open questions and decisions

- The skill's HIG plugin covers native apps only, so this run uses the
  general improvement loop (developer's choice, 11 Dec 2026).
- The projects guide suggests shadcn-svelte for this hub, which needs a
  Tailwind v4 upgrade. Out of scope for this run; a separate decision.
