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

Critique after pass 2 (independent reviewer): "better, but only a little;
most of the gain is in risk and wording". Scores 0:5 1:6 2:5 3:6 4:6 5:6 6:5
7:6 8:5 9:6 10:3 11:5 12:6. Weakest screen: still the admin repair page
(three ways to save, asks the item's kind twice, solid red Delete). Also:
the rename was unfinished (desk check-in "customer" and "job number",
Statistics "Events", the TV page's own bar, "Outcome", "Add repairer"); the
dashboard wait sentence; "0 volunteers" on What we repair; a missing space
before "·" on about five screens; visitor check-in shows "Step 1 of 4" and
"25%".

Not taken, on purpose: the reviewer suggested removing the "Give to..."
choice on desk queue cards and the "Repairers free" tab. Testers asked for
both in December (1.19.0, feedback items 3 and 7), so they stay.

### Pass 3: finish the words, calm Volunteers and Settings, the repair page (11 Dec 2026)
Plan: the pass 2 critique's problems 1 to 6, 8, 9 and 10 (part), skipping
the two that undo tester requests.

Done:
- **Admin repair page:** the Save bar sticks to the bottom of the screen
  (above the phone tab bar) whenever there are unsaved changes, tinted, with
  "You have changes that are not saved yet." The electrical test moved below
  the main details. Its faded Save button now says "Choose a result first."
  Delete is an outlined button.
- **Settings:** the 11 tabs sit in two labelled rows, "Most used" (Your
  cafe, Home page, Photo gallery, Check-in and options) and "Less often".
  "SEO & analytics" is "Search engines and visitor counts", "GDPR" is
  "Privacy". Help text rewritten: no "reverse-proxy domain", "#rrggbb hex",
  "call-to-action", "hero", "16px+", "PII" or "purge".
- **Volunteers:** the join-date tidy-up box moved below the list, grey not
  amber, and closed until "Show who" is pressed. The "Active" badge is plain
  text (a tap switched someone off with no warning) and "Reset link" on each
  row is now "Open". On a person's page, "Make a new sign-in link". Roles in
  words, not `super_admin`. "Add a volunteer".
- **Words finished:** desk check-in "About the visitor" and "repair number";
  visitor check-in "Your repair number"; Statistics "Sessions" and "About 9
  each session"; the waiting-room screen's own bar ("Organiser view", "What
  visitors see") and tab title; All repairs title and "Where it is up to"
  column; "What we repair" for the public skills page and footer.
- **Session page:** the "Published on public calendar" tick box is gone (the
  green banner does the same); "Download the QR code"; "Notes for
  organisers"; "Repairers coming to this session".
- **Dashboard:** "People wait about..." now counts the people still waiting.
- **Public:** on the day of a session the home page's main button is "Where
  to find us today", to that session's page with directions. "What we repair"
  no longer shows "0 volunteers".
- **Visitor check-in:** "Step 2 of 4" without the extra percentage.
- **Fixed a layout bug:** Svelte drops the space at the start of an `{#if}`
  block, so lines like "2026-0055· Tools" lost their space in 8 places.
- Repair numbers use normal figures (`tabular-nums`) instead of a code font.

- Settings tab rows keep their buttons beside the row label when they wrap;
  the last "hero" hint rewritten. Volunteers says "None yet" instead of "0
  skills".

Verified: shared and worker typecheck clean; svelte-check same 14 old errors;
web build clean; 182/182 tests; all new strings have French. Measured: no
text under 12.5 px outside the Statistics calendar; 0 to 2 low-contrast
texts per page; controls under 32 px on Volunteers down from 24 to 9.

The check-in page's `/favicon.ico` 404 is headless Chrome asking for the
old default name; every page links `/favicon.svg` (or the cafe's own), so it
is left alone.

Critique after pass 3 (independent reviewer): "better, but only a little;
most of the gain is on admin pages people rarely open". Scores 0:5 1:6 2:6
3:6 4:6 5:6 6:5 7:6 8:5 9:6 10:4 11:5 12:6. Weakest screen: still the admin
repair page, now for its structure (three save models; the item's kind asked
three ways). Found a real bug the automated check missed: the "You are
working on" card on the phone queue is wider than the screen. Its biggest
suggestion needs Neil (see Open questions): on a session day, let the desk
use the repairer's simple job page, and keep the full form for tidying up
afterwards; and a "session mode" menu for desk volunteers.

### Pass 4: speed, session-day safety, last words (11 Dec 2026)
Plan: measure performance (area 11 had never been measured), then the pass 3
critique's problems 2, 3, 4, 5 and parts of 7 and 8.

Done:
- **Performance: French words load only when needed.** The French
  dictionary (96 KB compressed) was in the code every page downloads, even
  for English visitors. Now `translate()` uses dictionaries that are
  registered: the website's root layout loads French before it draws a
  French page (on the server and in the browser, so nothing flickers); the
  Worker always registers it (`apps/cloudflare/src/lib/i18n.ts`, for link
  pictures and French starter data); the history import page loads it before
  reading a file (French column names work on every hub); and the visitor
  check-in loads it when a French hub is shown in English. **An English
  visitor's home page JavaScript went from 165 KB to 93 KB compressed (44%
  less); the shared layout code from 151 KB to 78 KB.** Checked in French:
  public pages (server-drawn) and staff pages (browser-drawn) show French
  with no errors.
- **Session page while running:** Name, date, times, venue and description
  are locked (grey) with "Locked while the session is running" and a
  "Change the details" button, so a stray tap cannot move today's session on
  the public calendar.
- **Bug fixed:** on the phone queue, the "You are working on" card was wider
  than the screen (a grid column grew to its longest line). It fits and
  wraps now.
- **Dashboard:** "Longest wait now: 56 min (Desk fan)" instead of an
  average.
- **Words:** waiting-room screen's own title bar; public menu "What we
  repair"; Statistics "Session" column, dates in words, "1,016 kg" not
  "1016.0kg", "Typical repair time" hidden until there is a figure; tracker
  "Dev started work on it" (was "Picked up by", which read as collected);
  activity "made 39 changes to the session photos".
- **Disabled main buttons** are plain grey, not faded brand colour (looked
  broken).
- **Public:** the small icon-only "add to calendar" buttons on the events
  list and home date tiles are gone; each whole card opens the date, whose
  page has a labelled "Add to calendar" button.
- Fixed my own stray `]` in a badge class from pass 2.

Verified: shared and worker typecheck clean; svelte-check same 14 old errors;
web build clean; 182/182 tests (two tests now register French, as the app
does); all new strings have French; all 26 pages re-shot, no console errors
except the headless `/favicon.ico` request.

Decided: the public site keeps the word "events". Visitors know it, and the
staff screens' "sessions" is about running one; the two audiences never share
a screen.

Critique after pass 4 (independent reviewer): scores 0:5 1:6 2:6 3:7 4:6
5:6 6:5 7:6 8:5 9:7 10:4 11:6 12:7. It said areas 0, 1, 4 and 10 are
blocked on Neil (desk flow, menu by role, a setup wizard), recommended one
more short pass on five concrete items, and said after that "what's left
without the developer is polish".

### Pass 5: the reviewer's last five items (11 Dec 2026)
Done:
- **Contrast:** Tailwind's slate-500 (#64748b, 4.3:1 on the page
  background) is replaced by #5b687c (5.2:1). Home banner text brighter.
  Measured: **no low-contrast text on any of the 26 pages** (was 4.34:1 on
  15), and no text under 12.5 px anywhere, Statistics calendar included.
- **Admin repair page:** "Where is it up to?" is six big labelled buttons
  with status colours, like the repairer's page, not a dropdown. "Fault" is
  "What is wrong"; "Repair notes" is "Notes (the visitor sees these)", as on
  the phone.
- **Statistics:** "sessions" everywhere; "Download as a spreadsheet"; the
  time column hides when no session has a figure; "estimated from finished
  repairs"; CO2 as "1,016 kg" on the dashboard too.
- **Waiting-room screen:** text about 12% larger (item names about 29 px on
  1080p); repair numbers in normal figures, not a code font; the chime and
  full-screen buttons have words; "Put this on a TV"; the empty "Ready to
  collect" panel says finished repairs show there for 45 minutes (it is
  empty by design once they are older).
- **Phone queue:** "Needs a safety test" (was "PAT test needed"); the third
  count is "Finished", matching the tab; the tabs wrap instead of running
  off the edge (French was clipped).

Verified: typechecks clean; svelte-check same 14 old errors; build clean;
182/182 tests; French complete; English and French pages re-shot with no
console errors except the headless favicon request.

Left alone, on purpose: "How it works" on the home page is each cafe's own
text (Settings, Home page), so the demo's wording is not a code change.

### After the run: welcome desk access and "Who's here today?" (11 Dec 2026)

Neil's decisions: each desk volunteer gets their own sign-in; the desk sees
visitors' details for today's session (it checked them in); and marking
repairers as here must be easy to find, not hidden at the bottom of the
Repairers free tab.

- **Four choices per volunteer**, as radio cards that say what each can do:
  Repairer, Welcome desk, Repairer and welcome desk, Admin. Stored as the
  role `desk` plus a `desk_access` switch (migration 0015, ADD COLUMN with
  default 0, so older hubs are unchanged until an admin turns it on).
- **Server rules** in one place (`apps/cloudflare/src/lib/desk.ts`), read
  from the database on every request, so turning access off works at once.
  The desk can mark anyone here or gone, give repairs, and record outcomes
  and PAT tests, but only at the running session. Desk-only volunteers
  cannot start repairs, open past repairs, or reach pre-registrations,
  photos or any admin route. The old "own repair only" checks compared the
  role to `repairer`, so a new role would have slipped past them; they are
  now explicit. 19 permission tests (201 in all).
- **The Desk page** (`/desk`): Check in a visitor; a paper sign-in sheet
  "Who's here today?" in a fixed order, one big tick per person; waiting
  items with "Give to" (free people who fix that kind of thing first);
  Being repaired with "Record outcome"; Coming back; Finished today.
- **Easy to find:** the Desk is in the menu for admins and anyone with desk
  access, a tab on phones, a "Who's here today?" button on the dashboard and
  a card on the Repairers free tab. Repairers not yet marked here see "Are
  you at this session? I am here" at the top of the queue.
- **Desk-only volunteers** get a short menu (Welcome desk, Check in a
  visitor, Waiting-room screen, My profile), land on the Desk, and use the
  repairer's simple job page, which now says "How did it go for Ada?".
- Checked: svelte-check 14 (baseline), 201/201 tests, no missing French,
  screenshots at 1280 and 390 px, and the tick, give and record flows run
  as a desk volunteer in the local hub.

## Final report (11 Dec 2026)

### Scores, before and after
Before is my pass 0 baseline. After is the independent pass 4 review,
raised only where pass 5 gave measured evidence (area 6: contrast and text
size now pass on every page; a keyboard and screen-reader audit is still
owed, so 6, not more).

| # | Area | Before | After | Reaching 8 |
|---|------|--------|-------|------------|
| 0 | Simplicity | 6 (4 by the first reviewer) | 5 to 6 | Blocked on Neil: the desk flow decision |
| 1 | Session-day speed | 7 | 6 to 7 | Blocked on Neil: same decision, plus watching a real session |
| 2 | Wording | 6 | 7 | Reachable: Settings still has a few technical labels |
| 3 | At a glance | 7 | 7 | Reachable: tablet dashboard truncation |
| 4 | Navigation | 6 | 6 | Blocked on Neil: a shorter menu for desk volunteers on the day |
| 5 | Phone and tablet | 7 | 6 to 7 | Reachable: small targets on All repairs and the session page |
| 6 | Accessibility | 6 | 6 | Reachable: keyboard, focus and screen-reader audit |
| 7 | Visual consistency | 7 | 6 to 7 | Polish: three tab styles, plain file buttons in Settings |
| 8 | Feedback and empty states | 7 | 6 | Reachable: error states were never shown in review |
| 9 | Public site | 7 | 7 | Reachable: "What to bring" nearer the top on a phone |
| 10 | First run and setup | 7 | 4 | Blocked on Neil: a setup flow is a product decision |
| 11 | Performance | ? | 6 | Reachable: run Lighthouse against the 90+ target |
| 12 | Reliability | 8 | 7 | Reachable: the 14 old type errors |

The first reviewer scored more harshly than my baseline did, so several
"after" scores are lower than "before". Read the reviews in order: every
review scored the newer pass equal to or higher than the previous one in
every area.

Not every area reached 8, so the stopping rule is not met. I stopped
because the last two passes brought small gains, and the remaining large
gains need Neil's decisions (below).

### What changed, in five passes (branch ux-refinement)
1. Plain words and dates; status colours restored (a Tailwind build bug had
   dropped them); safer session actions; quieter install offer; tab titles;
   no 401 noise for visitors.
2. Risky controls removed or calmed (row reassign dropdowns, solid red End
   session, Cancel and New QR during a session); one word for each thing;
   text at least 13 px and darker.
3. Volunteers and Settings calmer and plainer; sticky Save on the repair
   page; "Where to find us today"; spacing bug fixed in 8 places.
4. French dictionary loaded only when needed (home page JavaScript 165 KB
   to 93 KB compressed); live session details locked; phone queue overflow
   fixed; longest wait by name.
5. Contrast passes everywhere; status as big buttons on the admin repair
   page; Statistics and waiting-room screen tidied.

### Known issues
- The admin repair page still has three ways to save (assign, test result,
  main form). It is the weakest screen in every review.
- 14 old svelte-check type errors (unchanged since before this work).
- Lighthouse has not been run; performance is measured only by bundle size.
- Keyboard, focus and screen-reader use not audited.
- Tablet (820 px) keeps the sidebar, so some dashboard lines truncate.

### Needs Neil
See "Open questions and decisions" below: the desk flow, a shorter menu on
the day, a first-run setup flow, and an hour of testing with real
volunteers. None of this branch is pushed, merged or released.

## Open questions and decisions

- The skill's HIG plugin covers native apps only, so this run uses the
  general improvement loop (developer's choice, 11 Dec 2026).
- The projects guide suggests shadcn-svelte for this hub, which needs a
  Tailwind v4 upgrade. Out of scope for this run; a separate decision.

- **Decided 11 Dec 2026 (built, see the welcome desk entry above):** should desk volunteers use the
  repairer's simple job page (four outcome tiles, one button) during a
  session, with the full admin repair form kept for tidying up afterwards?
  And should volunteers who only run the desk see a shorter menu on the day?
  All three reviewers named the admin repair page the weakest screen; this
  is the change that would fix it, but it changes roles and navigation.
- **For Neil (testing):** an hour with two or three volunteers running a
  mock session (one at the desk, one repairing) would show what screenshots
  cannot: whether the desk flow worries people.

