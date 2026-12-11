# 5. Running an event day

The day-of guide. By the time you're here, you should have:

- Set up your branding and home page.
- Added your repairers as users (and sent them their reset links).
- Created the event in `/admin/events`.
- Printed the QR poster from the event detail page.

If anything in that list is missing, jump back a guide.

## Before customers arrive

### 1. Bring up the event

When the doors open, press **Start the session** on the dashboard. You can
also open `/admin/events`, click your event, and press **Start session** in
the top right. The hub asks you to confirm, and tells you what starting does.
The badge then changes from *scheduled* to *active*. From this moment:

- The check-in URL on the QR code starts working.
- The live board (`/admin/board`) shows this event's queue.
- Any logged-in repairer sees this event's jobs on `/repairer`.
- Pre-registration for this session closes. People who pre-registered check
  in at the door instead.
- The session's page on your website says it is happening now.

Only start a session on the day. To put a session on your website so people
know to come, publish it instead: press **Publish on the website** at the top
of the session's page. You do not need to start it.

Start one session at a time. If you forgot to **End session** on the last
one, end it first.

**Started a session by mistake?** While nothing has been recorded at it, the
session's page and the dashboard show **Undo start**. This puts the session
back to *scheduled*, so it takes pre-registrations again and shows as coming
up on your website. If you already ended it, the session's page shows **Set
back to planned** instead (for a session that is today or later). Once a
repair has been recorded, the session really happened, so you can only end
it.

### 2. Stick the QR poster on the door

You printed this at `/admin/events/<id>/print`. Anywhere customers will
see it: the entrance, the welcome desk, near the kettle. Have a few extra
copies handy in case one walks off.

A **fallback URL** is printed under the QR — for people whose phones can't
scan QR codes, they can type it in.

### 3. Open the live board on the big screen

Open `/admin/board` on whatever big screen / TV / projector you have.
This is **the** thing volunteers and customers will look at all day.

The board has a small toolbar at the top — once you've set things how you
want, hide the toolbar to maximise the display:

| Control       | What it does                                                              |
| ------------- | ------------------------------------------------------------------------- |
| **Sound**     | Plays a short chime when a new job arrives. Browsers block sound until you click "Enable" — do this first. |
| **Fullscreen**| Goes proper full-screen, hiding browser chrome. Press **F11** or **Esc** to leave.  |
| **Wake-lock** | Stops the screen going to sleep mid-event. Works on most modern browsers. |
| **Zoom +/−**  | Scale the cards (0.6× – 1.4×). Use to fit "about ten cards" on whatever screen you have. |
| **Auto-page** | If there are more cards than fit, auto-scroll between pages every 10–30 seconds. |

New jobs are highlighted **yellow** for a few seconds when they appear,
so volunteers spot them immediately.

### 4. Open the repairer view (optional)

If you'd like a separate volunteer-facing screen at the welcome desk,
sign in as a repairer and open `/repairer`. This shows just the work
queue with **Accept** buttons — handy as a tablet/phone view at the desk.

## During the event

### What customers do

A customer scans the QR poster (or visits the URL) and walks through
four steps:

1. **Welcome screen** — confirms the event details, name of your cafe,
   venue, date.
2. **Personal details** — name (required), optional contact (only shown
   if you've enabled the contact field in Settings → Check-in &
   preferences), and a **GDPR consent tickbox**.
3. **Item details** — what the item is, what's wrong, brand (optional),
   skill category (optional but very helpful for grouping).
4. **Photo** — they take a "before" photo with their phone camera. If
   you've ticked **Allow customers to skip the "before" photo step** in
   Settings, they get a Skip button.

Then a success screen with their **job number**. They show the job number
to the welcome desk and the desk hands them off to a repairer. The job
appears in *waiting* on the live board immediately.

**Visitors who pre-registered** (only if pre-registration is on). If they
scan the QR code with the phone they used to pre-register, the first screen
lists their items with a **Check in my items** button. If not, find their name
under **Pre-registered for today** on the **Check in a visitor** page and press
**Check in**. Either way, the item gets a job number, and the repair time
starts now. An item a repairer took before the day goes straight to that
repairer.

### What repairers do

When a job appears on the board, a repairer signs into `/repairer` (if
they haven't already) and clicks **Accept** on the job. That:

- Moves it from `waiting` → `in_progress`.
- Records who accepted it.
- Shows them the full job details, photos, and a workspace for notes.

When they're done, they pick one of three outcomes:

- **Completed** — fixed it. They can record optional notes, parts used,
  and an estimated **kg of CO₂ saved** (used in the stats dashboard's
  environmental savings figure).
- **Cannot repair** — diagnosed but not fixable today. Notes explain why
  (e.g. "PSU dead, replacement obsolete").
- **Release back to queue**: they could not get to it, so another
  volunteer can pick it up.
- **Taking it home**: the repairer takes the item home to finish it. See
  "Items taken home" below.

They can also upload a "during" or "after" photo from the job page —
useful for documenting the work or for stats reporting.

### Who is free

The **Repairers free** tab on the Repair queue shows who is at the session
and who is free:

- **Free now**: repairers who are here and not working on anything. It shows
  how long they have been free, how many items they finished today, and
  their skills.
- **Busy**: repairers working on something, with a link to each item.
- **Not marked as here** (admins only): everyone else. Press **Here today**
  when someone arrives.

A repairer is marked as here when they start a repair, when someone gives
them one, or when they press **I am here**. Press **Gone home** when they
leave, so the desk does not send them more work.

### Giving a repair to someone

Admins see a **Give to…** list on each waiting item in the Repair queue.
Free repairers are at the top. Choose a name and press **Give**. The item
moves to *Being repaired* with that repairer, and the activity feed records
who gave it.

### Items taken home

Sometimes a repairer takes an item home to finish it. Mark it **Taking it
home** (on the repairer's job page) or **Offsite** (in the status list on
the admin repair page).

Before the item leaves, the hub asks you to read the visitor's name and
phone number or email back to them, and to tick a box to say they are
correct. You cannot save until the item has a repairer, a phone number or
email, and the box is ticked. A wrong digit is hard to put right later.

Items taken home:

- show in a **Taken home** tab on the Repair queue, and on the dashboard;
- are not counted as fixed or not fixed until they come back;
- tell the visitor, on their tracker page, that a repairer has taken the
  item home and that you will contact them when it is ready.

When the item comes back, open it and press **It is back: carry on**. It
returns to *Being repaired* and can be finished as normal.

### Admin overrides

From `/admin/events/<id>` and `/admin/repairs` an admin can:

- Reassign a job to a different repairer.
- Force a status change (e.g. mark `cannot_repair` if the customer left).
- Edit the customer name / contact (e.g. correct a typo before retention
  expires).
- View the **audit log** entry for any change.
- Choose what kind of thing an item is, so the hub works out its carbon
  saving. A figure you type in is used instead. It cannot be less than 0 kg.

When you save changes on an item, the page says **Saved at** with the time,
and a short **Changes saved** message appears. If you try to leave with
changes that are not saved, the hub asks first.

On **All repairs**, press a column heading to sort the list:

- **Checked in**: newest or oldest first.
- **Job**: by job number, up or down.
- **Waited**: the longest wait first. Items still waiting show how long
  they have waited so far.

The hub remembers your choice. During a session the list updates every 30
seconds.

## After customers leave

### 1. End the event

On the dashboard, or on `/admin/events/<id>`, press **End session**. The
status changes to `completed`.
This:

- Stops the QR check-in URL from accepting new check-ins.
- Removes this event from the live board.
- Allows you to activate the next event when its time comes.

There's no rush — leave it active until you're certain no more items are
being worked on. You can still mark individual jobs complete on a
completed event.

### 2. (Optional) chase up "cannot repair" follow-ups

Look at the repairs list filtered to `status = cannot_repair` for your
event. These customers may want their item back, or be willing to
donate it for parts. Your repairers' notes on the job are the source of
truth.

### 3. Eyeball the numbers

Pop over to `/admin/stats` and filter to today's date. Total jobs,
completion rate, top repairers, environmental savings — useful both for
your own morale and for any funder / council report you have to write.
See [Reports & GDPR](./06-reports-and-gdpr.md) for the full reporting
guide.
