# 7. Settings reference

Every tab on `/admin/settings`, every field, every "what does that do?"
question, in one place. Skim the whole thing once so you know what's
where; come back later when you need a specific setting.

## Tab: Cafe profile

The basics. Used everywhere — header, hero, footer, emails, QR codes.

| Field             | Used for                                                      |
| ----------------- | ------------------------------------------------------------- |
| Cafe name         | Header logo text, browser tab, hero, OG title                 |
| Tagline           | Hero subtitle, default page title for SEO                     |
| Short description | Below hero on the home page; default meta description         |
| Contact email     | Footer, contact section                                       |
| Phone             | Footer and Contact page. On a phone, visitors can tap it to call (optional). |
| Public URL        | **Encoded into every QR code.** Match your reverse-proxy domain. |
| Donate link       | Shown to visitors after they check in and on their live tracker (optional). |
| Google reviews    | A link to your cafe from Google Maps, or its Google Place ID (optional). Adds a "Write a review" button to the live tracker and lets you print review cards. See "Google reviews" below. |
| Your page on repaircafe.org | Your cafe's listing on repaircafe.org (optional). It picks you out on the Worldwide map, and "Repair Cafes near us" is measured from it. Paste the page's address. |
| Country code      | Your country as 3 letters, such as GBR or FRA. Used in the Open Repair export (optional). |
| Primary colour    | Buttons, links, accents across the public + admin UI          |
| Facebook URL      | Footer and Contact page icon link (optional). See the note below. |
| Twitter / X URL   | Footer and Contact page icon link (optional). See the note below. |
| Instagram URL     | Footer and Contact page icon link (optional). See the note below. |
| Logo              | Header + hero. Square, JPEG/PNG/WebP. Auto-resized.           |
| Banner            | Hero background. Wide (~1600×600). Auto-resized.              |

Social media links must be web addresses, such as
`https://facebook.com/yourcafe`. If you leave out `https://`, the hub adds it
when you save. To remove a link, empty the box and save.

**Save changes** at the bottom commits this tab. *(Other tabs save
separately.)*

### Google reviews

Reviews on Google help people find your cafe. Fill in **Google reviews** and
the hub asks visitors for one in two ways:

- **On the live tracker.** Once one of a visitor's items is finished, their
  tracker shows "How did we do?" with a **Write a review** button.
- **On printed cards.** Press **Print review cards** for an A4 sheet of
  eight cards to cut out. Each has your logo, a thank-you, a QR code and
  your own short address, such as `repair.example.org/review`. Hand one to
  each visitor with their item.

The QR code and the short address go to your hub first, and the hub sends
the visitor on to Google. So if you change the setting later, the cards you
have already handed out still work.

**How to set it up.** You do not need to manage your Google listing. It
takes about a minute:

1. Open Google Maps, on your phone or computer, and find your cafe.
2. Press **Share**, then **Copy link**.
3. In the hub, go to **Settings**, **Cafe profile**. Paste the link into
   **Google reviews** and press **Save changes**.
4. Press **Test the link**. Google should open a "write a review" box for
   your cafe. Close it without posting.
5. To hand out cards, press **Print review cards**.

When you save, the hub finds your cafe's Place ID in the link (a code that
usually starts with `ChIJ`) and keeps that instead. So after saving, the
field shows the Place ID, not your link. This is expected.

**If it does not work:**

- *"Paste a link from Google Maps…"*: the field does not hold a Google
  link. Copy the link again from the **Share** button in Google Maps.
- *"This opens your Google listing"*: the hub could not find the Place ID
  in your link. It still works, but visitors have to press **Write a
  review** themselves. This happens with links shared from Google
  **Search** (they start `share.google`). Use a link from Google **Maps**
  instead, or use the Place ID Finder below.
- **Test the link** opens a different place: clear the field, save, and
  copy the link again from your cafe's page in Google Maps.

**Using the Place ID Finder instead.** Open Google's
[Place ID Finder](https://developers.google.com/maps/documentation/javascript/examples/places-placeid-finder),
press **Try Sample**, search for your cafe on the map, then copy the code
after "Place ID" into **Google reviews**.

**Ask everyone.** The button and the cards are for every visitor, whether or
not their item was fixed. Google's rules do not allow asking only the people
who were happy, and reviews that break the rules can be removed. Hand the
cards out to take home, too: reviews written on one shared phone or tablet
at the venue are more likely to be filtered out by Google.

## Tab: Home page

The editable body content of `/`. Each section is optional — leave blank
to hide.

- **Intro / About** — heading + body. The "What & Who" paragraph at the
  top of the home page.
- **How it works** — ordered list of steps (title + body each). Use the
  **Add step** button to add more. Bin icon removes one.
- **What to bring** — heading + body. Use bullet points (start each line
  with `• `).
- **FAQs** — question + answer pairs displayed as an accordion. **Add
  FAQ** to add more.

Stored as a JSONB blob on the cafe row — so flexible structure without
DB migrations.

**Save home page** commits this tab.

## Tab: Linux Repair Cafe

Optional, and **off until you turn it on**. Helps people move an ageing
computer to Linux instead of throwing it away.

- **We are a Linux Repair Cafe**. The master switch. On, it adds a menu
  item, a public page, a card on your home page and a Linux section in
  the admin sidebar. Off, none of that exists. Switching it off hides
  everything but deletes nothing.
- **Menu item**. What the public menu link is called.
- **Top of the page**. The big heading and the line under it.
- **Card on your home page**. Heading, body and button label for the
  card that explains what this is and links to the page.
- **What a Linux Repair Cafe is**. The opening explanation. Blank lines
  start a new paragraph.
- **How it works**. Numbered steps, same editor as the home page.
- **What to bring**. Bullet points. **Keep the warning that installing
  Linux erases the computer.**
- **FAQs**. Question and answer pairs.
- **Our numbers**. Show how many computers you have saved.

Stored the same way as the home page: a JSONB blob on the cafe row, so
sections can change without a database migration.

**Save Linux settings** commits this tab. **Preview the page** opens the
public page in a new tab.

Two things live outside this tab: ticking **Linux help at this session**
on your events, and ticking **Helps at Linux sessions** on your
volunteers. See the
[Linux Repair Cafe guide](./08-linux-repair-cafe.md).

## Tab: Gallery

Photo grid that appears on the home page. Each photo:

- Is uploaded immediately on file-pick (no separate save button).
- Auto-resized to 1800px longest edge, JPEG, ~85% quality.
- Has an **optional caption** (saved on blur).
- Can be reordered with the up/down arrows.
- Can be deleted with the bin (asks for confirmation).

Multiple files at once supported. There's no save button on this tab —
all changes are immediate.

## Tab: Repair guides

Adds a **Repair guides** page to your website, with thousands of free
step-by-step guides from [iFixit](https://www.ifixit.com). It is off until you
turn it on and add a key.

**Why a key?** From 1 January 2027, iFixit asks every website that shows its
guides to use a key. It is free for repair cafes. Each cafe needs its own.

**How to set it up:**

1. Open <https://www.ifixit.com/User/api_keys> and sign in, or make a free
   account. Use an account that belongs to your cafe if you can.
2. Create a new key and give it a name, such as "Repair Cafe Hub". Choose a
   key that can only read.
3. In the hub, go to **Settings**, **Repair guides**. Tick **Show repair
   guides from iFixit**, paste the key and press **Save**. The hub checks the
   key with iFixit before it saves it.

| Setting | What it does |
| --- | --- |
| **Show repair guides from iFixit** | Shows or hides the page and its links in the menu and footer. While it is off, an old link to a guide takes the visitor to that guide on iFixit. |
| **iFixit key** | Your key. The hub never shows it again after you save it. It is not in your backups, so add it again if you move to a new hub. |
| **The day the key runs out** | Optional. A key lasts up to a year. Your dashboard reminds you two weeks before this day. |
| **Remove the key** | Deletes the key from the hub and switches guides off. |

**If the key stops working,** your dashboard says so. Until you add a new key,
a link to a guide takes the visitor to iFixit.

**How many guides?** A free key allows 1,000 guides and 10,000 searches a
month. The hub remembers each guide for most of a day, so ten people who read
the same guide usually count once. If you reach the limit, guides come back by
themselves when iFixit allows it.

## Tab: Local cafes

Pick up to ten nearby Repair Cafes you know and want to support. They show on
your home page as a small map beside a numbered list, so a visitor you cannot
help can find someone who can.

If your hub does not know your repaircafe.org page yet, the dashboard asks
once after each update: **Is your cafe on repaircafe.org?** It suggests
listings that match your cafe's name and home venue. Choose **This is us**,
**We're not listed** (it stops asking), or **Not now** (it asks again after the
next update).

Search by name or town. Once your own repaircafe.org page is set under Cafe
profile, the list starts with your closest neighbours. Only the repaircafe.org
slug is stored, so names, addresses and pins are read fresh from the directory
and never go stale.

**Save local cafes** commits the list.

## Maps

There is nothing to set up for the maps. The map of nearby cafes on your home
page and the map on the Worldwide page use free map tiles from
[OpenFreeMap](https://openfreemap.org/). OpenFreeMap needs no key and no
account.

The OpenFreeMap and OpenStreetMap credits in the corner of each map must stay
visible. The hub shows them for you.

Hubs before version 1.13.0 had a Maps tab for a CARTO key. That tab has gone,
and any key you saved there is no longer used.

## Tab: Check-in & preferences

Three controls that change the customer check-in flow.

| Setting                           | What it does                                                |
| --------------------------------- | ----------------------------------------------------------- |
| Allow customers to skip "before" photo | Adds a Skip button on step 4 of check-in. Useful at busy events or for items that look unremarkable. |
| Show optional contact field       | Whether step 2 of check-in includes a phone/email field. Off by default — many cafes don't need it. |
| Data retention period (days)      | How long after the event date customer name/contact is kept. Default 365. Used by the GDPR purge. |
| PAT testing                       | Off by default. When it is on, electrical items need a PAT test before they can be marked as fixed. See below. |
| Pre-registration                  | Off by default. When it is on, visitors can tell you about an item before a session. See below. |
| Ask for the item's weight         | Off by default. Adds an optional weight field to check-in. See below. |
| Ask whether this is the visitor's first visit | Off by default. Adds an optional Yes or No question to check-in. See below. |
| Ask visitors if they are satisfied | Off by default. Adds a question to a finished repair's page, for when the visitor collects their item. See below. |
| Show how many repairs each person has done | On by default. Turn it off to hide the figures for each repairer. See below. |
| Give each visitor a numbered card | Off by default. Lets volunteers hand out reusable numbered cards and call visitors by them. See below. |

**Save preferences** commits this tab.

### PAT testing

A PAT test (portable appliance test) is a safety check on an electrical item.
When you turn on **Ask repairers for a PAT test on electrical items**:

- Electrical items have a **PAT test needed** label in the repair queue and on
  the repair's page.
- Before a repairer can mark an electrical item as **Fixed**, they must choose a
  result: **Passed**, **Failed** or **Not needed** (for example, a toy that only
  uses batteries). They can add a short note.
- The hub saves the result, the time and the name of the repairer who recorded
  it. Admins see this on the repair's page, and the CSV export gets three extra
  columns: `patResult`, `patTestedAt` and `patTestedBy`.
- An item that **failed** its PAT test cannot be marked as fixed. The repairer
  can mark it as **Could not fix**, or test it again after more work.
- A PAT result is not needed for **Could not fix** or **Coming back**, but the
  repairer can still record one.
- An admin can record or change a PAT result on any repair, at any time. Open
  the repair from **Repairs** in the admin area. In the **PAT test** box,
  choose **Passed**, **Failed** or **Not needed**, add a note if you want, and
  press **Save PAT result**. The hub saves your name and the time with it. This
  works after the repair is finished too, so you can fill in results after the
  session.
- An admin cannot set an electrical item's status to **Completed** until it
  has a PAT result, and not at all if it failed. Choose **Cannot repair**
  instead.

Which items are electrical? Each skill category has an **Electrical** label on
the **Skills** page. New hubs start with **Electronics** and **Small
appliances** marked as electrical. A repairer can also change it for a single
item, with the **This is an electrical item** tick box on the repair's page. A
pre-registered item has the same tick box on its page, so the repairer who took
it, or an admin, can change it before the day. The repair keeps that choice
when the item is checked in.

When PAT testing is off, nothing about it appears anywhere, and repairs work
exactly as before.

### Extra questions at check-in

Two optional questions, each with its own switch. They appear on the visitor's
check-in form and on the **Check in a visitor** page. Nobody has to answer.

- **Ask for the item's weight.** Some cafes weigh what comes in, so they can
  report how much was kept out of the bin. Funders and councils often ask for
  this. Type the weight in kilograms. "1,5" and "1.5" both work. The
  **Statistics** page shows the total weight of the items that were fixed.
- **Ask whether this is the visitor's first visit.** The answer is Yes, No, or
  not answered. Not answering is kept apart from No, so your figures only count
  the people who answered.

Admins can change both answers on a repair's page. Both are in the CSV export,
as `weightKg` and `isFirstVisit`.

### Question at the exit

When you turn on **Ask visitors if they are satisfied when they collect their
item**, a finished repair's page has two buttons, **Satisfied** and **Not
satisfied**, and a box for a comment. Any volunteer can record the answer, so
the person at the door does not have to be the repairer who did the work. A
wrong answer can be changed or cleared.

The **Statistics** page shows the share of visitors who said they were
satisfied, counting only the visitors who answered. Admins can change the
answer on a repair's page, and the CSV export has `satisfaction` and
`satisfactionComment` columns.

People often put a name or a phone number in a comment. So the comment is
removed with the visitor's other personal details at the end of the data
retention period. The answer itself stays, for the statistics.

### Numbered cards

Some cafes keep a set of numbered cards, from 1 to 50 or fewer. A volunteer
hands one to each visitor at check-in, and calls them by that number. When
you turn on **Give each visitor a numbered card at check-in**:

- The **Check in a visitor** page shows the numbers 1 to 50. Tap the number on
  the card you handed out. Numbers already with a visitor are greyed out.
- The waiting-room screen shows the card number instead of the job number.
- A number is free again once the item leaves: fixed, could not be fixed, or
  collected. So the same cards can be used all session, and in every session.
- If two volunteers pick the same number at the same moment, the second is told
  the number is taken and can pick another.

Admins can change a repair's card number on its page. The hub will not let two
open repairs in the same session have the same number. The CSV export has a
`cardNumber` column.

### Figures for each repairer

Some people enjoy seeing how many repairs they have done. For others it can
feel like a competition. Untick **Show how many repairs each person has done**
to hide these figures for everyone, admins included:

- The totals at the top of a repairer's **My repairs** page. The list of their
  repairs stays.
- The number of repairs on a person's public team page.
- The **Repairs** column on the **Volunteers** page.
- The figures next to each name on a session's statistics page. The names stay,
  in alphabetical order.
- The **Who did them** box on the **Linux Repair Cafe** page.

Figures for the whole cafe do not change. Each repair still shows who worked on
it, and so do the CSV exports. Nothing is deleted, so the figures come back if
you turn this on again.

### Pre-registration

When you turn on **Let visitors pre-register their items before a session**:

- Each upcoming, published session has a **Pre-register your item** button on
  its page. The visitor gives their first name, an optional phone or email (if
  the contact field is on), the item and what is wrong with it. They get a
  tracking link, and they can cancel an item there.
- Repairers and admins can also add an item for a visitor who phones, emails
  or asks in person. In **Pre-registered items**, press **Add an item for a
  visitor**. The same rules apply as for the visitor's own form, and the
  visitor gets the same tracking link. See the
  [repairer guide](./repairer-guide.md#adding-an-item-for-a-visitor).
- Repairers see the items under **Pre-registered items** in the menu. A
  repairer can **take** an item and write notes before the day, for example a
  link to the manual or a list of parts to bring. Only the repairer who took it
  (or an admin) can write the notes. The visitor does not see them.
- A pre-registered item is **not a repair yet**. It is not in the queue, the
  statistics or the live board. It becomes a repair, with a job number, when it
  is **checked in on the day**. The repair time starts then.
- The visitor can check in by scanning the QR code with the same phone they
  used to pre-register. Or a volunteer can find them under **Pre-registered for
  today** on the **Check in a visitor** page.
- If a repairer took the item, it goes straight to them as **Being repaired**.
  If nobody took it, it joins the queue like any other item.
- Pre-registration closes when the session starts. If a session has a limit on
  items, the same limit applies to pre-registrations.
- A session with pre-registered items cannot be deleted. Cancel it instead, so
  the visitors see that it is called off on their tracking page.
- Admins can cancel a pre-registered item, for example a duplicate.

When pre-registration is off, the button and the menu item disappear, and
check-in works exactly as before.

## Tab: SEO & analytics

How your home page appears in search engines, social shares, and (optionally) what
analytics service collects pageviews.

### Search engine listing

| Field            | Notes                                                            |
| ---------------- | ---------------------------------------------------------------- |
| Page title       | What shows in browser tabs and Google. Blank → auto from name + tagline. ~60 chars works best. |
| Meta description | Snippet under the title in search results. Blank → uses Short description. ~150 chars works best. |

### Icons & share image

| Field             | Notes                                                          |
| ----------------- | -------------------------------------------------------------- |
| Favicon           | Tab icon. PNG / JPEG / WebP / SVG. Square, 32–256px.            |
| Open Graph image  | What previews in WhatsApp, Facebook, Slack, X, etc. ~1200×630. Falls back to your banner if blank. |

Both are uploaded immediately when you choose a file (no separate save).

### Analytics (optional)

Count your visitors with a privacy-friendly service. Choose one:

- **None**: no analytics tag is added to any page.
- **Plausible**: [plausible.io](https://plausible.io), or your own copy.
- **Quick Web Analytics (QWA)**: a cookie-free tracker that can also count
  events.

Only one service runs at a time. If you switch, the other service's settings
are kept, so you can switch back without typing them again. Neither service
sets cookies, so you do not need a cookie banner. A hub set up before this
choice existed keeps using Plausible if both Plausible fields are filled in.

#### Plausible

Both fields must be filled in.

| Field        | Notes                                                                  |
| ------------ | ---------------------------------------------------------------------- |
| Site domain  | The domain you registered in Plausible (e.g. `repaircafe.example.org`).|
| Script URL   | `https://plausible.io/js/script.js` for managed Plausible. Self-hosted? Use your own URL. The per-site `/js/pa-XXXX.js` address also works. |

#### Quick Web Analytics

Both fields must be filled in. Copy them from the tag in your QWA dashboard,
which looks like
`<script defer src="https://analytics.example.org/t.js" data-site="repaircafe.example.org"></script>`.

| Field        | Notes                                                                  |
| ------------ | ---------------------------------------------------------------------- |
| Site domain  | The `data-site` value: the site name you added in QWA. If you paste a whole address, the hub keeps only the domain. |
| Script URL   | The `src` value. It must start with `https://` and usually ends in `/t.js`. |

**Events to count.** As well as page views, QWA can count these actions.
They are all ticked when you turn QWA on. Untick any you do not want.

| Event               | Name in QWA             | Counted when                                          |
| ------------------- | ----------------------- | ----------------------------------------------------- |
| Item checked in     | `Item Check-in`         | A visitor finishes checking in an item. Records the kind of item and whether it is their second item or more. |
| Donate link         | `Donate`                | Someone opens your donation page. Records where the link was. |
| Google review link  | `Google Review`         | A visitor opens your Google review link from their live tracker. |
| Add to calendar     | `Add to Calendar`       | Someone saves a session to their calendar.            |
| Directions and maps | `Get Directions`        | Someone opens directions, a map or a what3words link. |
| Contact email       | `Contact Email`         | Someone clicks your contact email address.            |
| App installed       | `Install App`           | Someone adds your site to their home screen.          |
| Links to other sites| `Outbound Link: Click`  | Someone follows a link to another website.            |
| File downloads      | `File Download`         | Someone downloads a file, such as a PDF.              |

No names, contact details or anything a visitor types are sent. Some pages
have a secret code in their address (a visitor's tracking page, the check-in
page, the waiting-room screen and password reset links). The hub replaces
that code with `_` before QWA counts the page view.

The content security policy already allows any `https://` script and
connection, so you do not need to change anything else.

**Save SEO & analytics** commits this tab.

## Tab: GDPR

One button: **Purge expired PII now**. Finds every job whose retention
date has passed and blanks out the customer name + contact fields. If you
run a [Linux Repair Cafe](./08-linux-repair-cafe.md), it clears the same
fields on expired Linux install records too, so both are forgotten on the
same day.

Run this on a schedule that matches your retention promise — monthly is
a sensible default for most cafes. Logged in the audit log with the row
count.

See [Reports & GDPR](./06-reports-and-gdpr.md) for the full GDPR story.

## Tab: Sharing our numbers

Whether this cafe sends the project a short daily summary of what it has done.
Nothing is sent until somebody chooses to, and you can change your mind at any
time.

| Setting | What it does |
| --- | --- |
| **Share our numbers** | Sends counts only: repairs done, sessions held, which version you run. No names, no text anybody typed, nothing about visitors or volunteers. |
| **Show us on the community map** | Also sends your cafe's name and web address, so you appear on the public map of repair cafes with your figures beside you. |
| **See exactly what would be sent** | Shows the real message, built from your own data. Not an example. |
| **Delete everything you hold about us** | Asks the project to delete its copy, and stops sending. |

The summary goes once a day and always carries running totals, so a session
offline changes nothing: the next message carries the full picture.

To check your hub is real, the project reads `/api/public/telemetry` on your
own web address. Only the figures it reads there are published, never the ones
in the message. On the map you appear with the name your site shows, a link to
your site, and a pin from your repaircafe.org listing (set it under Cafe
profile).

Your hub also makes a secret of its own and sends it with each message. Only a
scrambled version of it (a hash) appears on `/api/public/telemetry`. This stops
anybody who copies your hub's details from pretending to be you. If that ever
happened, your hub would take its place back by itself.

Someone running this server can rule it out entirely with `TELEMETRY_DISABLED=true`
in the environment, in which case this tab says so and the choices do nothing.

## Tab: About

Just version / source info. No settings.

## Top right: Users…

Shortcut to `/admin/repairers` — see [Skills & repairers](./03-skills-and-repairers.md).

## What's *not* on Settings

A few admin areas live in their own pages in the sidebar instead of in
Settings:

- **Skills** — `/admin/skills`
- **Venues** — `/admin/venues`
- **Repairers** (users) — `/admin/repairers`
- **Events** — `/admin/events`
- **Live board** — `/admin/board`
- **Statistics** — `/admin/stats`
- **Repairs** (history + CSV) — `/admin/repairs`

This is intentional — those things are big enough to deserve their own
spaces, not buried under Settings tabs.
