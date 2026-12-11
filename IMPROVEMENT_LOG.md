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

Baseline (pass 0, 11 Dec 2026). Evidence from the pass 0 screenshots.

| # | Area | Score | Evidence |
|---|------|-------|----------|
| 0 | Simplicity | 6 | Visitor and repairer flows are simple (big worded buttons, one main action). Admin screens are not: 14 sidebar links, 7 filters on All repairs, 6 buttons in the session header, 3 separate save buttons on a repair. |
| 1 | Session-day speed | 7 | Check-in is 4 short steps; "Start this repair" is one tap; desk check-in and the queue work. Repairer's top button is "Check in a visitor", not the next item. |
| 2 | Wording | 6 | Raw codes on screen ("in_progress", "cannot_repair", "scheduled", "active"); ISO dates ("2026-12-11"); "job", "repair", "event" and "session" mixed; "Open Repair export"; "Use in-page camera preview"; "Install". |
| 3 | At a glance | 7 | Dashboard and queue are clear. Many labels are 12 px and pale grey. |
| 4 | Navigation | 6 | 14 sidebar links; "Live board" and "Show on a screen" look like the same thing; every admin tab is titled just "Tinkerton Repair Café". |
| 5 | Phone layouts | 7 | No sideways scrolling at 390 px. Session name cut off on the queue. Install bar covers the bottom of every public page. |
| 6 | Accessibility | 6 | Much 11 to 12 px text in pale grey; up to 24 controls under 32 px tall on admin lists; page titles not unique. No console errors. |
| 7 | Visual consistency | 7 | One coherent look. Status shown as a badge on some screens and plain tiny text on others. |
| 8 | Feedback and empty states | 7 | Repair page now confirms saves. Activity feed repeats "added a photo" ten times. Three save buttons on one page. |
| 9 | Public site | 7 | Next session is prominent. Today's session is not called "Today"; "0 volunteers" under every type of item; install bar on first visit. |
| 10 | First run | 7 | Setup checked earlier today: works first time, names the wrong field. The repaircafe.org question then sits on top of the dashboard even during a session. |
| 11 | Performance | ? | Not measured yet. |
| 12 | Reliability | 8 | No JavaScript errors on 25 pages. Every signed-out page logs a 401 from `/api/auth/refresh`; check-in page asks for a missing `/favicon.ico`; 14 old svelte-check errors. |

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

## Open questions and decisions

- The skill's HIG plugin covers native apps only, so this run uses the
  general improvement loop (developer's choice, 11 Dec 2026).
- The projects guide suggests shadcn-svelte for this hub, which needs a
  Tailwind v4 upgrade. Out of scope for this run; a separate decision.
