# Changelog

Notable changes to the Repair Café Hub. Newest first.

## 1.22.0 (24 December 2026)

### Added

- **You can hide the figures for each repairer.** Some repairers feel bad when
  they compare their numbers with other people's. In Settings, **Check-in
  and options**, untick **Show how many repairs each person has done**. Nobody
  then sees totals, success rates or repair times for one person. Figures for
  the whole cafe stay. This is on until you turn it off, so nothing changes when
  you update.

## 1.21.0 (24 December 2026)

**Please read this if your website shows Repair guides.** iFixit, who make the
guides, need every website to use a key from 1 January 2027. The key is free
for repair cafes. After this update, Repair guides are **off** until you add
one. Your dashboard tells you about it and shows you how. If you do not update,
Repair guides stop working on 1 January.

### Added

- **Settings, Repair guides.** Turn guides on, with short steps for getting
  your free iFixit key. The hub checks the key before it saves it. The key is
  never shown again, and it is not in your backups.
- **A question in the setup wizard.** New hubs can turn on repair guides and
  add a key while setting up, or leave it for later.
- **A reminder when the key needs attention.** Your dashboard says so if the
  key stops working, is about to run out, or has reached its monthly limit.
- **Links to parts and tools.** Each part and tool in a guide now links to its
  page, as iFixit asks. The guide also names the person who wrote it.

### Changed

- **Old links to a guide still work.** If your hub cannot show a guide, the
  visitor goes to the same guide on iFixit. Before, a problem at iFixit looked
  like a missing guide.
- **Fewer requests to iFixit.** Guides are remembered for longer, are no longer
  fetched when the pointer passes over a card, and search engines are asked
  not to open each one.

## 1.20.1 (11 December 2026)

### Changed

- **Clearer repair guide cards.** Every guide on the Repair guides page now
  uses the same card: a sharper picture, the thing it is for, the title in
  your heading font, a short summary, and how hard it is as a word with a
  row of five dots. The recently updated guides had no spacing before.

## 1.20.0 (11 December 2026)

This release is about the session day: the person on the welcome desk,
clearer screens for repairers, and plainer words everywhere.

### Added

- **Welcome desk access.** At most cafes one volunteer greets visitors,
  checks them in and decides who fixes what. That person no longer needs
  to be an admin. In **Volunteers**, each person now has one of four
  choices: **Repairer**, **Welcome desk**, **Repairer and welcome desk**
  or **Admin**. Each person signs in with their own email address.
- **The Desk page.** Everyone with welcome desk access, and every admin,
  has **Welcome desk** in the menu. It shows:
  - **Check in a visitor**, the main button.
  - **Who's here today?**, a sign-in sheet of your repairers. Tick a
    name when someone arrives. Each line says whether they are free or
    what they are fixing.
  - **Waiting for a repairer.** Press **Give to** on an item. People who
    are free and fix that kind of thing are listed first.
  - **Being repaired.** Press **Record outcome** when a repairer tells
    you how it went, including the electrical safety test.
  - **Coming back with a part** and **Finished today**.
- **What the welcome desk cannot do.** Volunteers with welcome desk
  access only work on today's running session. Those with **Welcome
  desk** alone cannot start repairs or open past sessions, Settings,
  Volunteers, Statistics, downloads or session photos. Turning their
  access off works straight away.
- **Easy to find.** The dashboard has a **Who's here today?** button,
  and **Repairers free** links to the sign-in sheet. A repairer who is
  not marked as here sees **Are you at this session? I am here** at the
  top of the Repair queue.
- **Give to on All repairs.** Waiting items can be given to a repairer
  from **All repairs** again: choose a name, then press **Give**.
- **A cat on the waiting-room screen.** Every minute or two a black cat
  walks along the bottom of the screen. It may stop to watch the room,
  rub against a panel or curl up for a nap. It only stops where there
  is empty space. Turn it off with the **Cat** button on the screen.

### Changed

- **Repairs look like tickets.** The Repair queue, the repairer's job
  page and the dashboard show each repair as a paper ticket. The stub
  holds the number visitors are called by, the same number as on the
  waiting-room screen.
- **Repair queue.** The counts and the tabs are now one row: each count
  is also a tab.
- **Repairers free** shows each volunteer's photo or initials, a green
  ring when free and a blue ring when busy, how long they have been
  free, and the kinds of things they fix.
- **Pre-registered items** show who is looking into each one, or **Not
  taken**, and whether notes have been written.
- **Safer session page.** **End session** is no longer a solid red
  button. **Cancel** and **Delete** are in their own panel and hidden
  while a session runs. The details are locked during a session until
  you press **Change the details**. **New QR code** warns you that old
  posters will stop working.
- **The admin repair page.** **Where is it up to?** is a row of six
  labelled buttons. **Save** stays at the bottom of the screen while you
  have changes that are not saved.
- **Settings** has its tabs in two rows, **Most used** and **Less
  often**, and help text without technical words.
- **Easier to read.** Text is larger and darker on every staff page,
  dates are in words ("Today", "Fri 11 Dec 2026"), and each thing has
  one name everywhere (visitor, repair number, session, waiting-room
  screen).
- **Faster home page.** French loads only when a page shows French, so
  the home page downloads about 70 KB less.

### Fixed

- Status badges had lost their colours. They show them again.
- On a phone, the **You are working on** card on the Repair queue could
  run off the screen.

### Updating

The update adds one column to the database (welcome desk access). It runs
by itself the first time the hub starts. Nobody gets welcome desk access
until an admin gives it to them.

## 1.19.0 (11 December 2026)

This release comes from testers' feedback.

### Added

- **Items taken home.** A repairer can now take an item home to finish it.
  Choose **Taking it home** on the job page, or **Offsite** in the status
  list on the admin repair page. Before the item leaves, the hub asks you to
  read the visitor's name and phone number or email back to them, and to
  tick a box to say they are correct. Items taken home have their own
  **Taken home** tab on the Repair queue and a card on the dashboard. They
  are not counted as fixed or not fixed until they come back. The visitor's
  tracker says a repairer has taken the item home. When it comes back,
  press **It is back: carry on**.
- **See who is free.** The Repair queue has a new **Repairers free** tab. It
  shows who is free now and for how long, who is busy and with what, and
  each person's skills. Repairers are marked as here when they start a
  repair, or with **I am here**. Admins can mark people as here or gone
  home.
- **Give a repair to someone from the queue.** Admins can choose a repairer
  from **Give to…** on any waiting item. Free repairers are listed first.
- **Sort All repairs** by job number (up or down), by check-in time, or by
  how long items have waited. Waiting items show how long they have waited
  so far. The list updates itself during a session.
- **Carbon saving on the admin repair page.** Choose what kind of thing an
  item is and the hub works out its carbon saving, as it does on the
  repairer's page. A typed figure is still used instead.
- **Your phone number** now shows in the footer and on the Contact page.

### Changed

- **Saving an item shows that it saved.** The admin repair page shows
  "Saved at" with the time and a short **Changes saved** message. It warns
  you if you try to leave with changes that are not saved.
- **Date cards on the home page** now open that session's page, not the
  full list of events.
- **Setup no longer needs a home venue.** Tick **We move between different
  venues** and the venue you enter is saved without being your home venue.
- **Clearer error messages.** "Validation failed" now says which field is
  wrong and what to do, for example "Website: Enter a full web address that
  starts with https://". The setup wizard checks each step before moving on,
  and adds `https://` to a website if you leave it out.

### Fixed

- Facebook, Instagram and X links, and the phone number, in **Settings**,
  **Cafe profile** were not saved. They now save, and `https://` is added
  to a link if you leave it out.
- A carbon saving can no longer be less than 0 kg.

### Updating

The update adds one column to the database (the cafe's phone number). It
runs by itself the first time the hub starts.

## 1.18.2 (16 November 2026)

### Changed

- **Clearer steps for Google reviews.** **Settings**, **Cafe profile**,
  **Google reviews** now lists the steps to follow, and says what to do
  next at each stage. The docs explain what to do if the link does not
  work.

## 1.18.1 (16 November 2026)

### Changed

- **Google reviews is easier to set up.** Find your cafe in Google Maps,
  press **Share** and paste the link into **Settings**, **Cafe profile**,
  **Google reviews**. The hub finds your cafe's Place ID from the link, so
  visitors go straight to Google's "write a review" box. You no longer need
  Google's Place ID Finder.

## 1.18.0 (16 November 2026)

### Added

- **Ask visitors for a Google review.** In **Settings**, **Cafe profile**,
  enter your Google Place ID (or a link to your Google listing) under
  **Google reviews**. You do not need to manage your Google listing. Then:
  - A visitor's live tracker shows "How did we do?" with a **Write a
    review** button once one of their items is finished.
  - **Print review cards** gives an A4 sheet of eight cards to hand out
    with finished items. Each has a QR code and your own short address
    (`/review`), which sends people on to Google. Cards already handed out
    keep working if you change the setting.

  Everyone is asked, whether or not their item was fixed, because Google
  does not allow asking only happy visitors. See "Google reviews" in
  `docs/07-settings-reference.md`.

## 1.17.0 (15 November 2026)

### Added

- **Add past sessions from a spreadsheet.** A cafe that ran before it used
  the hub can now add its history, so its totals, charts and exports show
  how long it has really been running. In **Events**, press **Add past
  sessions**, download the sample file, fill it in and upload it. You can
  list each item, or just give a tally such as "Fixed, 14". The hub checks
  the file and shows a preview before anything is saved. Each file you add
  can be removed again in one step. See "Adding past sessions" in
  `docs/04-venues-and-events.md`.
- **Set the date a volunteer joined.** A volunteer's page now has a
  **Joined the cafe** date, so you can set it to before the cafe used the
  hub. The Volunteers list shows it. When a volunteer's first recorded
  repair is earlier than the date they joined, the hub offers to move the
  date back.
- **"Repairing since" on the home page.** The "Our numbers" section now
  starts with the year of the cafe's first session. Past sessions you add
  from a spreadsheet count, so it shows how long the cafe has really been
  running.

## 1.16.1 (8 November 2026)

### Fixed

- **Starting a session now asks first.** Some admins pressed **Activate**
  when they only meant to put a session on their website. The session then
  started, stopped taking pre-registrations, and showed as happening now.
  Ending it marked it as finished, so it could not be planned again. Now:
  - The button is called **Start session**, and it only stands out on the
    day of the session.
  - Before a session starts, a box explains what starting does. It warns you
    if the session is not today, and offers to publish the session on your
    website instead.
  - The top of a session's page says whether it is on your website, with a
    **Publish on the website** button.
  - **Undo start** puts a session started by mistake back to planned, as
    long as nothing has been recorded at it. It is on the session's page and
    on the dashboard. A session that was started and then ended by mistake
    shows **Set back to planned** on its page.

## 1.16.0 (7 November 2026)

### Added

- **Add a pre-registered item for a visitor.** Before, only a visitor could
  pre-register an item, using the form on the session's page. Now repairers
  and admins can add one for a visitor who phones, emails or asks in person.
  In **Pre-registered items**, press **Add an item for a visitor**, choose the
  session, and enter the visitor's name and the item. You can take the item to
  look into at the same time. The visitor gets the same tracking link as from
  their own form, and you can copy it to send to them. The same rules apply as
  for the visitor's own form: the session must be published and not started,
  the session's limit on items still counts, and the visitor must agree to
  their details being stored.

## 1.15.1 (6 November 2026)

### Fixed

- **Admins can record a PAT test result.** An admin could see a repair's PAT
  test on its page in the admin area, but could not record one. The only way
  was to take the repair over and finish it in the volunteer area, which did
  not work for a repair that was already finished. The **PAT test** box on a
  repair's admin page now lets you choose **Passed**, **Failed** or **Not
  needed**, add a note and save it, at any time. It also has the **This is an
  electrical item** tick box. Your name and the time are saved with the
  result.
- **The PAT rule now applies to admins too.** The status list on a repair's
  admin page could set an electrical item to **Completed** with no PAT result,
  or after it failed. It now asks for a result first, just like a repairer's
  page. Repairs finished before PAT testing was switched on can still be
  edited as before.

## 1.15.0 (26 October 2026)

### Added

- **The hub is in French.** Every page now comes in English and French: the
  public website, check-in and tracking for visitors, the volunteer area, the
  whole admin area and the setup wizard. Page titles for search engines,
  dates, messages from the hub and the pictures shown when a link is shared
  are in French too. Thank you to Florian Chazal of the Repair Café in
  Villeneuve-Loubet, who built the translation system and translated the
  visitor and volunteer pages (#11).
- **A new `LANGUAGE` setting.** Leave it out, or set it to `auto`, and each
  visitor sees the hub in their browser's language, English or French. Set it
  to `fr` or `en` to always use one language. A cafe in France should choose
  `fr`, so that link-sharing pictures are in French as well. See "Settings"
  in [docs/running-your-hub.md](./docs/running-your-hub.md).
- **French starting content.** A new hub set to `fr` starts with its home
  page, Linux page and skill categories in French. On any hub, starting text
  that the cafe has not changed is shown in the visitor's language. Text you
  wrote yourself is shown as you wrote it.

### Changed

- Nothing changes for an English hub. Every English page reads exactly as
  before.

## 1.14.0 (23 October 2026)

### Added

- **Change whether a pre-registered item needs a PAT test.** A pre-registered
  item took its PAT test label from its category, and nobody could change it
  until the item arrived. So a games controller that only uses batteries showed
  **PAT test needed** because it was listed under small electricals. The item's
  page now has a **This is an electrical item** tick box, like a repair's page.
  The repairer who took the item, or an admin, can untick it before the day.
  The repair keeps that choice when the item is checked in.

### Changed

- **You can install the hub with only a free Cloudflare account.** The install
  guide no longer starts with a domain name. Your hub starts on its free
  `workers.dev` address, and every part of it works there. Moving a domain's
  DNS to Cloudflare worried some cafes, so it is now an optional last section,
  "Later: add your own web address". It covers buying a new domain from
  Cloudflare (nothing moves), moving an existing domain safely without losing
  your website or email, and what to change in the hub afterwards.

## 1.13.2 (22 October 2026)

### Security

- **Nobody can pass as your hub on the community map.** Your hub's install
  id is public, because the project reads it from your site to check your hub
  is real. Somebody could copy it and register as your hub before it did, then
  show your cafe on the map with their own link and lock your hub out. Your hub
  now makes a secret of its own, sends it with each message, and publishes only
  its hash. The project, from collector 3.2.0, refuses anybody whose secret does
  not match, and your hub takes its place back by itself if it is ever refused.

## 1.13.1 (22 October 2026)

### Security

**Please update.** These come from a security review of the hub.

- **A hub could be taken over during a restore.** While a super admin restored
  a backup, the hub looked brand new for a few minutes. Anyone who noticed
  could finish setup and get a super admin account, or start a restore of
  their own. The hub now remembers that it has been set up, somewhere a restore
  does not wipe, and refuses both.
- **An admin could take over a super admin account.** An admin could make a
  password reset link for a super admin, which signs whoever uses it in as
  them. An admin could also demote, lock out or change the email of a super
  admin. Only a super admin can do these things now.
- **A visitor's name could be read by anyone.** With a session's check-in link
  and the address of a published repair photo, anyone could read the name of
  the visitor who brought the item in, and add photos to it. Both now need the
  visitor's own tracking token, which only they are given. A visitor can add up
  to 3 photos, and only while the item is waiting.
- **Volunteers were sent visitors' tracking tokens.** Some pages for
  volunteers received a visitor's tracking token, which a volunteer could use
  to cancel the visitor's pre-registered items. Volunteers no longer receive it.
- **A volunteer could save any CO2 figure, and count a repair many times.**
  The CO2 saving must now be between 0 and 10,000 kg, and saving a finished
  repair again no longer adds to the repairer's total.

### Fixed

- **The CSV exports work again.** The Export CSV buttons on the Repairs and
  Statistics pages, the Open Repair export, and the Linux installs export all
  failed with "Authentication required". They now download properly.
- **Exports are safe to open in a spreadsheet.** Text that a spreadsheet would
  run as a formula, such as a name that starts with "=", is now saved as plain
  text.

## 1.13.0 (22 October 2026)

### Added

- **Find your cafe on repaircafe.org.** The setup wizard now asks which
  repaircafe.org listing is your cafe's own, and suggests likely matches from
  your cafe's name, town and postcode. Hubs that are already running are asked
  once on the dashboard after updating, while no listing is linked. Linking it
  picks your cafe out on the Worldwide map and centres "Repair Cafes near us"
  on you. "We're not listed" stops the question.
- **Two optional questions at check-in.** Under Settings, Check-in &
  preferences, you can now ask for the item's weight, and whether this is the
  visitor's first visit. Each has its own switch, and both are off by default.
  The Statistics page shows the total weight of the items that were fixed, and
  both answers are in the repairs export. Thanks to Florian Chazal of the
  Repair Café in Villeneuve-Loubet (#7).
- **A question at the exit.** A new switch under Settings, Check-in &
  preferences. When it is on, a volunteer can record whether the visitor was
  satisfied when they collected their item, with an optional comment. The
  Statistics page shows the share who were satisfied. The comment is removed
  with the visitor's other personal details. Off by default. Thanks again to
  Florian Chazal (#8).
- **Numbered cards.** A new switch under Settings, Check-in & preferences.
  When it is on, a volunteer picks the number of the card they handed to the
  visitor, and the waiting-room screen calls them by it. A number is free again
  once the item leaves, so the same cards can be used all session. Off by
  default. Thanks again to Florian Chazal (#9).
- **An Open Repair export.** A new button on the Repairs page downloads every
  finished repair in the Open Repair Data Standard, so you can share your
  results with the Open Repair Alliance. Set your country under Settings, Cafe
  profile. Thanks again to Florian Chazal (#10).

### Changed

- **The maps no longer need a key.** The map of nearby cafes on the home page
  and the Worldwide map now use free map tiles from
  [OpenFreeMap](https://openfreemap.org/), drawn with MapLibre GL. OpenFreeMap
  needs no key, no account and no sign-up, so the maps work as soon as the hub
  is installed, with no "API key required" watermark.
- The Maps tab under Settings has gone, because there is nothing left to set
  up. A CARTO key saved there before is no longer used. The database keeps the
  old column, so older backups still load.

### Fixed

- **Average repair times on the Statistics page.** A repair that was taken on
  at one session and only marked as finished at the next one counted the weeks
  in between. One such repair turned a session's average of 83 minutes into
  420 hours. Statistics now leave out any repair that took 4 hours or more, the
  same rule the live board already used, and the session's page shows it as
  "Finished later".

## 1.12.1 (15 October 2026)

### Fixed

- **A security fix. Please update.** A repair's page sent the whole account
  record of the repairer working on it, including their password hash. Any
  signed-in volunteer could see another volunteer's hash. The admin pages for
  a single user did the same. They now send only what the page shows, such
  as the name and photo, and never the hash. A password hash cannot be used
  to sign in. But someone could try to guess a weak password from it, so
  volunteers with a short or common password should change it.
- The demo seeder's log now counts only the pre-registered items a repairer
  actually took.

## 1.12.0 (15 October 2026)

### Added

- **PAT testing.** A new switch under Settings, Check-in & preferences. When
  it is on, electrical items have a "PAT test needed" label, and a repairer
  must record a PAT result (passed, failed or not needed) before marking one
  as fixed. The hub saves the result, the time and who recorded it. An item
  that failed cannot be marked as fixed. Admins choose which categories are
  electrical on the Skills page, and a repairer can change it for one item.
  Electronics and Small appliances start as electrical. Off by default.
- **Pre-registration.** A new switch under Settings, Check-in & preferences.
  When it is on, visitors can pre-register an item from a session's page.
  Repairers see the items under "Pre-registered items", and can take one and
  write notes before the day. The item becomes a repair only when it is
  checked in at the session, by the visitor scanning the QR code or by a
  volunteer, and the repair time starts then. An item a repairer took goes
  straight to them. Visitors can cancel an item from their tracking page.
  Off by default.
- **Quick Web Analytics (QWA).** Under Settings, SEO & analytics, you can now
  choose None, Plausible or Quick Web Analytics. Only one runs at a time.
  Plausible works exactly as before, and a hub that already uses it stays on
  it. QWA is a cookie-free tracker. Give it the site domain and the script
  URL from your QWA dashboard.
- **QWA events.** As well as page views, QWA can count what visitors do: an
  item checked in (with the kind of item), the donate link, adding a session
  to a calendar, directions and maps, the contact email, installing the app,
  links to other sites and file downloads. They are all ticked when you turn
  QWA on, and you can turn any of them off. No names or contact details are
  sent.
- With QWA, the secret part of private links (a visitor's tracking page, the
  check-in page, the waiting-room screen and password reset links) is hidden
  before a page view is counted.
- The demo seeder can turn on QWA for the demo site. Set `DEMO_QWA_SITE` and
  `DEMO_QWA_SRC` as Actions variables. See `docs/demo.md`.
- The demo site now shows PAT testing and pre-registration. The seeder turns
  both on, records PAT results on fixed electrical items, and pre-registers
  items for today's session and the next one. Some are taken by a repairer,
  with notes.

### Changed

- The README explains how updates reach a cafe, and how to update.
  `docs/how-it-works.md` explains how to make a release.
- The README has screenshots of the demo cafe: the dashboard, the
  waiting-room screen, checking in and the repair queue on a phone, the
  website and the statistics.

### Fixed

- Times inside sentences read properly when they are under a minute. The
  dashboard said "People wait about just now to be seen", and the repair
  queue said "started just now ago".
- The waiting-room screen's heading lost the space before the dot between the
  session's name and its times.

## 1.11.0 (7 October 2026)

### The hub now runs on Cloudflare only

The hub runs on a free Cloudflare account: the website and API on Workers,
the database on D1 and photos on R2. There is no server to rent or look after.
The Docker edition has been removed. Its last images stay on GHCR, and its code
is in the git history. Repair Café Woodville moved across in October 2026.

- **A step-by-step install guide**, [docs/install.md](./docs/install.md),
  written for someone with no technical background. It starts from nothing:
  a Cloudflare account, a domain, photo storage, installing Git, Node.js and
  pnpm on Windows, Mac or Linux, publishing, and the setup wizard. It has a
  table of common problems and a list of the words it uses.
- **New guides:** [running your hub](./docs/running-your-hub.md) (settings,
  updating, limits, logs), [backups and moving a
  hub](./docs/backups-and-moving.md) and [how it works](./docs/how-it-works.md).
- **Moving from an old Docker hub** still works, from the backup a Docker hub
  already makes. Accounts, passwords, sessions, repairs, photos and QR codes
  all come across. See
  [docs/backups-and-moving.md](./docs/backups-and-moving.md#moving-from-the-old-docker-edition).
- **Settings such as the time zone are set in the Cloudflare dashboard**, not
  in a file in the project. They survive updates, and `git pull` never trips
  over them.
- **No cron trigger needed.** The hourly jobs run in the background after a
  visit. Cloudflare's free plan allows only five cron triggers per account.
- **The public demo moved to Cloudflare.** It is reset every hour by GitHub
  Actions running `demo/seed.py`, using a secret key that only the seeder has.
  See [docs/demo.md](./docs/demo.md).
- **Checks on every pull request:** the tests, the type check and a full build.

### Changed

- **One menu for everyone who signs in.** Admins and repairers now share the
  same frame, with a sidebar on a laptop and tabs along the bottom on a phone,
  and the page you are on is highlighted. Admins keep their menu on the
  repairer pages, so "My profile" and "Check in a visitor" no longer strand
  them. Signing in takes you back to the page you were trying to open, a
  session that runs out sends you to sign in rather than leaving a blank page,
  and a repairer who opens an admin link gets a short note instead of being
  bounced to the sign-in page.
- **The repair queue** shows what you are working on first, then the waiting
  list oldest first, with each item's place, how long it has waited (amber
  after half an hour, red after an hour), and a filter for the things you fix.
  Finishing a repair is three big buttons: fixed, could not fix, or coming
  back with a part. A repair waiting for a part can now be picked up again,
  and your history links to each repair.
- **The admin dashboard** is built around the session: the queue at a glance,
  typical wait and repair times, anything waiting too long, who is working on
  what, the next sessions, and repairs waiting for a part.
- **The live board** has a waiting-room view for a screen people can see: big
  type, the queue in order with an estimated wait, what is ready to collect,
  the check-in QR code, and no visitors' names or photos. A private link
  (dashboard, "Show on a screen") opens it on a TV with nobody signed in. The
  admin view keeps the detail and links to every repair.
- Logos, banners, favicons and profile photos are now shrunk in the browser
  before they upload. Logos and favicons keep a see-through background.

### Fixed

- Some valid JPEG photos were refused with "Could not process image". Their
  files have extra padding bytes before a section, which the photo checker
  did not expect.
- After a restore, another copy of the hub could keep saying the hub was set
  up. It now checks again within 30 seconds.
- `pnpm cf:deploy -- --domain ...`, as the old docs said, did not pass the
  domain on. The right form is `pnpm cf:deploy --domain ...`.
- Building the site no longer uses a shell setting that fails in the Windows
  Command Prompt.

## 1.10.0 (4 September 2026)

### Added

- **Linux Repair Cafes.** You can now help people move an ageing computer to
  Linux instead of throwing it away, and keep a record of it. Microsoft stopped
  supporting Windows 10 in October 2025, so a lot of computers that still work
  are being called too old. The
  [Linux Repair Cafe movement](https://www.repaircafe.org/en/linux-repair-cafe/)
  exists to keep them going.

  This is off on every install, new and existing, until an admin turns it on
  under Settings, Linux Repair Cafe. While it is off, nothing about Linux
  appears anywhere: no menu item, no page, no card, no admin section.

  Linux help is an extra you offer at your normal sessions, not a separate kind
  of event. You tick "Linux help at this session" on the sessions where it is
  available, either one at a time or on a repeating event so every date gets
  it. Those sessions say so on your public calendar and on their own page, so
  somebody with an old laptop knows to bring it, and knows to back it up first.

  When you switch it on you get:

  - A menu item of its own on your public site. You can rename it.
  - A public page with the same kind of editable sections as your home page: a
    heading and tagline, an explanation, numbered steps, what to bring, and
    FAQs. It is seeded with plain-English wording you can use as it stands or
    rewrite completely, including the warning that installing Linux erases the
    computer and files must be backed up first.
  - A card on your home page explaining what a Linux Repair Cafe is, with the
    date of your next session that offers it, linking through to the page.
  - Volunteers who can be marked as Linux helpers, listed on the page so
    visitors can see who will help them. This is kept separate from Skills,
    because helping somebody move to Linux is a different job from mending a
    broken item.
  - A Linux section in the admin area for writing up each computer: what it
    was, roughly how old, what it ran before, which Linux went on, how it went,
    and who did it. Visitor details are optional, and are only kept when
    somebody has said they may be.
  - Reporting: how many computers were seen, how many went home running Linux,
    how many people were advised, a breakdown by previous operating system and
    by distribution, per-volunteer and per-session figures, and a CSV export
    for funders. Because Linux help happens at an ordinary session, the figures
    also appear on that session's own report, next to the repairs.
  - CO2 saved, worked out from the same reference data and the same sum as a
    repair, so a cafe can add its Linux total and its repair total together and
    defend the answer. It is only counted for a computer that actually went
    home running Linux.

  Switching the feature off hides everything but deletes nothing. Turn it back
  on and every record is exactly as it was.

- **Your own CARTO map key.** CARTO serves the free map tiles behind the map
  on your home page and the Worldwide map, and now asks every site to use its
  own key. Without one the maps still work, but every tile carries an "API key
  required" watermark. The key is free: fill in a short form at
  [carto.com/basemaps/apikey](https://carto.com/basemaps/apikey/) and CARTO
  emails it straight back. Paste it under Settings, Maps. That tab and
  [the docs](docs/07-settings-reference.md) walk you through it.

### Changed

- The "Purge expired PII now" button under Settings, GDPR now clears visitor
  names and contact details from Linux install records as well as repairs.
  Both are kept for the same retention period and are now forgotten on the
  same day.

## 1.9.1 (4 August 2026)

### Fixed

- Public pages no longer turn dark after someone opens the live repairs
  board. The board painted the whole browser window dark, and that style
  stayed active when an admin left the board without a full page reload. On
  the home page, the "What & Who" section and every second section after it
  then sat on a near-black background instead of cream. A refresh always
  cured it, which is what made it look random. The board now darkens the
  window only while it is on screen, and puts the normal background back
  when it closes. Visitors never saw this: it took a visit to the board in
  the same tab to trigger it.
- The print QR page had the same kind of fault with a white background, so
  it could quietly swap the site's cream background for white for the rest
  of the visit. Fixed the same way. Printed posters are unchanged.

## 1.9.0 (4 August 2026)

### Added

- Repairers can now invite people to the next session from their own profile.
  The My profile page has a new "Share my profile" button. It opens a menu
  with a picture card drawn just for them: their photo, their name, what they
  fix, what else people can bring, and the date and venue of the next
  session. They can pick one of three styles (Classic, Bold or Photo), share
  straight to Facebook, X, Bluesky or WhatsApp, copy the link, or download
  the picture to post it themselves.
- Anyone can share a volunteer from the public team page too. Each profile
  has a "Share this profile" button with the same menu, and the suggested
  wording speaks about the volunteer rather than as them.
- Sharing a link to any volunteer's public profile now shows the same card in
  the link preview, so the next session travels with every share. Before, the
  preview showed only their photo.
- A volunteer's public profile now shows the next session as a card of its
  own. People who arrive from a shared card can click it to reach the event
  page, with the time, the venue and how to get there.
- Volunteers who have hidden themselves from the public team page get no
  card, matching their public profile.

## 1.8.4 (29 July 2026)

### Fixed

- You can now correct a session after creating it. The event page only ever
  offered the venue, the admin notes and whether it was published, so a session
  entered with the wrong date, the wrong time or a typo in its name could not
  be put right at all. Name, date, start and end times, venue and description
  are all editable now.
- You can delete a session. There was no way to remove one, so a duplicate or
  one entered by mistake stayed on the calendar for good.

### About deleting

- A session with repairs recorded against it cannot be deleted, and says so.
  Cancel it instead, which keeps the record of what happened. The database
  refused this all along, but as an unexplained error; now it explains.
- Deleting a session does remove its photographs and the list of who was
  coming. The confirmation says so first.

## 1.8.3 (28 July 2026)

### Fixed

- Repeating events are now described in words. The events page used to print
  the pattern as raw code, so an organiser saw
  `{"frequency":"monthly","byWeekday":"SA","bySetPos":2}` where it should have
  said "Second Saturday of the month".
- You can now edit and delete a repeating event. The buttons were simply never
  built, although the server has always been able to do both, so a pattern set
  up once could not be changed or removed from the admin area at all.
- Deleting one asks first, and says plainly what happens: sessions it has
  already created stay exactly as they are, repairs and all. They stop being
  linked to the pattern, and no new ones are added.
- Rows in the events table are no longer half as tall again wherever an
  Activate button appears. The button was using a size meant for toolbars, not
  for sitting inside a line of table text.
- The repeating events list now shows the venue, which it was never given.

## 1.8.2 (28 July 2026)

### Changed

- The footer credits Circularity again, and links back to them. This is a
  Circularity project, and removing that in 1.6.0 went too far. What was
  actually wrong was the picture being used, not the credit itself.
- It uses the real wordmark this time, drawn as shapes, and the words
  "Supported by" are ordinary text on the page rather than part of the image.
  The artwork that had those words built into it relies on a font being
  installed, so it came out in whatever the machine happened to have.
- The footer now reads: supported by Circularity, powered by Repair Cafe Hub
  with the version, and a link to the source.

### Removed

- Four logo files that were never right. Two drew "Circularity.org" in a serif
  face, when the real wordmark is a bold sans. Two others were live text rather
  than shapes, so they changed appearance depending on the machine. Nothing
  used any of them.

## 1.8.1 (28 July 2026)

### Fixed

- There is now a way back to your own site from the admin area. On a phone
  there always was, in the header, but on a laptop the only way out was the
  browser's back button. "View site" now sits at the bottom of the menu on
  both.

### Added

- The version you are running is shown at the bottom of the admin menu, and in
  the footer of your public site. It is the first thing anybody helping you
  will ask for, and until now the only way to find it was to log in to the
  machine. The one in the admin menu links to Settings, About, where the
  update instructions are.

## 1.8.0 (28 July 2026)

### Added

- The hub now tells you when a newer version has been released. A line appears
  in the admin area saying which version is out and how to get it. Until now, a
  hub sitting on a shelf would stay on whatever version it was installed with
  for years, including through fixes, because nobody watches a code repository
  for releases.
- It never updates itself. Someone has to choose the moment, because updating
  restarts the site and the middle of a session is the wrong time.
- Hide the notice and it stays hidden until the version after next, so saying
  "not now" once does not mean never hearing about it again.
- **Settings → About** now has the instructions to copy, and says what to
  expect: about 30 seconds of downtime, your data untouched, and `./doctor.sh`
  to check afterwards.

### What it sends

- Nothing about your cafe. No version, no counts, no identifier. Once a day the
  hub asks GitHub which versions exist, which is an ordinary request for a
  public page. GitHub sees an IP address and nothing else, exactly as if you
  opened the repository in a browser.
- To stop it entirely, set `UPDATE_CHECK_DISABLED=true`, and no request is ever
  made. The admin page then says the check is switched off, rather than leaving
  you to assume you are up to date.
- A hub with no internet access, or one that cannot reach GitHub, says nothing
  and carries on. A version check is never worth an error a volunteer has to
  think about.

## 1.7.0 (28 July 2026)

### Added

- There is now a demo site you can try without installing anything. It is a
  made-up repair cafe with real sessions, repairs, volunteers and photographs,
  and it is wiped and rebuilt from nothing every hour, so you can click
  anything you like. The address and the logins are in the README.
- A new `DEMO_MODE` setting, which is what makes running such a site sensible.
  A demo publishes its own password, so anyone can sign in as an administrator.
  When it is on, no file can be uploaded by anybody, search engines are told to
  stay out of the whole site, passwords cannot be changed and accounts cannot
  be removed, and nothing is ever sent to the telemetry collector.
- It is switched off unless you turn it on, and a normal cafe is unaffected. If
  you are running a cafe for real, you never need to think about it.

### Why it works this way

- Uploads are refused for everyone rather than for certain accounts. The
  check-in flow deliberately has no login, because visitors reach it by
  scanning a QR code on a poster, so the thing most worth preventing on a
  public demo cannot be handled by limiting what a signed-in account may do.

## 1.6.0 (28 July 2026)

### Changed

- The installer now works on a plain VPS. It used to refuse to run as root,
  which is exactly how most rented servers hand you your machine, so the
  one-line install in our own README could not work. It now runs either as
  root or as a user with sudo.
- Because of that, the old detour is gone. On a machine where you are root,
  the installer no longer has to install Docker, stop, ask you to log out and
  back in, and have you run it a second time. It goes from start to finish in
  one pass.
- It checks the machine before it changes anything: enough memory and disk, a
  free port, that it can reach the places it downloads from, and, most
  usefully, that your domain really is on Cloudflare. That last check is where
  most installs used to fail, several minutes in, with a message that meant
  nothing. It now happens in the first ten seconds and says what to do.
- `./install.sh --check` runs those checks and stops, so you can find out
  whether a machine is suitable without committing to anything.
- Everything it needs to ask you now happens at the start. You answer two
  questions, approve one thing in your browser, and then it runs on its own.
  Before, it asked for something, worked for several minutes, then needed you
  again.
- The questions look like questions. Each one is set apart, numbered, and has
  a cursor on its own line, so it is obvious the installer is waiting for you
  rather than stuck.
- The link for approving Cloudflare access is shown as a square you can scan
  with your phone. Copying a very long link out of a terminal, over SSH, is
  unreliable.
- The installer asks where your cafe is, and suggests the machine's own
  setting. Times used to default to London for everybody. A cafe anywhere else
  had every event time, session date and report an hour or more out, with
  nothing to explain why.
- If port 5026 is already taken, it offers a free one instead of giving up.
  Set `HUB_PORT` in your `.env` to choose your own.
- Each tunnel is now named after your web address, so two cafes using one
  Cloudflare account cannot clash over a shared name.

### Added

- `./doctor.sh` checks a running hub and says in plain English what is fine and
  what is not: the container, the database, the tunnel, your web address, disk
  space, and whether a newer version is out. If you need help, run it and send
  us what it prints.

### Fixed

- The very first start of a new hub no longer prints a red `FATAL` about a lock
  file. Nothing was broken, and the database always came up, but the first
  thing a new cafe saw in the logs looked like a crash.
- The cause was a start-up ordering bug. The database service was starting at
  the same moment as the script that creates the database, rather than waiting
  for it. The two then fought over the same data folder. The database service
  now waits for the setup scripts to finish.
- This also closes a rarer problem the same race could have caused. The app
  waits for a database to answer before it starts, and during setup the answer
  could come from the temporary database the setup script runs, which is shut
  down moments later. The app can no longer see that one.
- The setup wizard, the admin About page, the printable event poster and the
  public site footer no longer carry the Circularity logo. This is software any
  repair cafe can run, so those places now simply say "Repair Cafe Hub" in
  words. On your poster and your footer, the only branding that should compete
  for a visitor's attention is your own. The footer still links back to the
  project.
- The logo those pages used was the wrong one anyway. It drew "Circularity.org"
  in a serif face, while the real wordmark is a bold sans. The footer had the
  right one, so the same site disagreed with itself.
- The default icon shown in the browser tab is no longer the Circularity mark.
  It is a plain cup and nut. This only applies until you upload your own
  favicon under Settings, which still replaces it.

## 1.5.0 (28 July 2026)

### Changed

- We now build the container for you and publish it, so your server does not
  have to. GitHub builds one image for 64-bit Intel/AMD machines and 64-bit Arm
  machines (a Raspberry Pi 4 or 5), and Docker picks the right one when you
  install. Nothing is compiled on your machine any more.
- This halves what hosting costs. Compiling the front end needed about 4 GB of
  memory, which forced people onto a 4 GB server at roughly £5 a month. Running
  the finished image needs 2 GB, at roughly £2.50 a month.
- Installing on a Raspberry Pi now takes minutes instead of the best part of an
  hour. The Pi downloads the image rather than building it.
- To install, run `docker compose pull` then `docker compose up -d`. To update,
  run `git pull`, then those same two commands. The old
  `docker compose up -d --build` is no longer the normal path.
- You no longer need the source code at all. `docker-compose.yml` stands on its
  own, so you can drop it in an empty folder, write a `.env` beside it and
  start. It is now commented throughout, and it explains the port binding, the
  folder to back up, and how to pin a version.
- If `SECRET_KEY` is missing, Compose now stops and tells you how to make one,
  instead of starting a container that cannot boot.
- `latest` now means the newest release, not the newest commit. Set
  `HUB_VERSION` in your `.env` to stay on one version, for example
  `HUB_VERSION=1.5.0`.
- You can still build the image yourself. Use
  `docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build`,
  or run `./rebuild.sh`. You need this if you have changed the code, or if you
  are on 32-bit Raspberry Pi OS, which has no ready-made image because
  PostgreSQL does not publish 32-bit Arm packages. The Pi installer spots that
  case and builds for you.

## 1.4.1 (27 July 2026)

### Changed

- The Worldwide map now uses the OpenStreetMap look: real roads, parks, rivers
  and place names in colour, instead of the near-black style it inherited from
  the globe. It is easier to tell where a café actually is.
- The map, the panel beside it and the band they sit in are now light, to match
  the rest of the site. The dark backdrop was there to make the globe look like
  a planet in space, which no longer means anything.
- Cafés are green pins and groups are green circles. Our own café is orange, so
  it stands out from the rest without needing a different shape.
- The tiles come from CARTO rather than from OpenStreetMap's own servers. Those
  servers run on donated capacity, and the people who look after them ask that
  software handed out to other people does not point at them. Any café can
  install this hub, so every copy would have been doing exactly that.

## 1.4.0 (27 July 2026)

### Changed

- The Worldwide page now shows a flat map instead of a 3D globe. The globe was a
  nice idea but it did not load reliably. It needed WebGL, a 14 MB runtime, its
  own background workers, and a looser security policy than the rest of the
  site. When any one of those was missing, visitors got an empty box. The flat
  map is drawn with Leaflet, which the home page already uses, and it needs none
  of those things.
- Everything the globe could do, the map still does. Cafés that sit close
  together are grouped into one numbered circle, clicking a circle zooms in and
  splits it up, search and "Find cafés near me" move the map, and your own café
  is marked with a white pin.
- Cafés that sit close together are grouped a little more loosely than before,
  so the circles no longer overlap each other across western Europe.
- Only the café you have picked keeps its name on screen. Showing every name at
  once made a busy town unreadable.
- The site now runs under one strict security policy, with no exceptions. The
  Worldwide page used to be allowed to run code built from strings, because the
  globe could not work without it. Nothing on the site needs that any more.

### Added

- The Worldwide page links to the shared figures for this software, so visitors
  can see how many other Repair Cafés use it and what they have repaired
  between them.

### Removed

- CesiumJS, and the 14 MB of runtime files that were copied into the site at
  build time.

## 1.3.0 (27 July 2026)

### Added

- The Repair guides page now opens with something on it. It shows nine guides
  the repair community has just finished or updated, so the page looks ready
  rather than empty, and there is something to browse for anyone who does not
  yet know what to search for. They are fetched when the page is built, so they
  are there the moment it loads and a search engine can see them too.

### Notes for people running this

- The newest guides on iFixit are not all fit to show. Of the fifty most
  recently updated, thirty-two were unfinished drafts, over half had no
  photograph, and two were flagged by iFixit as describing something improper.
  So the list is filtered: no drafts, nothing marked for deletion or improper,
  nothing missing a picture, English only. One page of fifty reliably yields
  more than the nine needed, and the result is cached for a day, so the page
  costs one call to iFixit however many people visit it.

## 1.2.0 (27 July 2026)

### Added

- **Settings now tells you whether your numbers are actually being counted.**
  The project checks each hub by fetching its public address, and a hub whose
  address is wrong would otherwise send happily for months while its figures
  never appeared anywhere. Sharing our numbers now shows either "your numbers
  are counted" or the reason they are not, along with the address it tried.
  The commonest cause is a public address saved as `http://127.0.0.1:5026`,
  because setup was done down an SSH tunnel.
- Your hub can now prove it is real. It serves a small public endpoint,
  `/api/public/telemetry`, carrying the install id the collector already knows
  plus the same counts your site publishes anyway. The collector fetches it and
  checks the id matches, so only a hub genuinely running at your address is
  counted in the community figures. Nothing new leaves your building: the id
  identifies an install to us and means nothing to anybody else, and every
  figure is already on `/api/public/stats`.
- The endpoint answers `404` when you have not agreed to share, so switching
  telemetry off also stops it answering.

## 1.1.0 (27 July 2026)

### Added

- Your hub can now send the project a short summary of what you have achieved,
  once a day, if you choose to. It is how we can finally show what community
  repair adds up to across every cafe running this. The setup wizard asks, with
  the offer already ticked, and shows you the exact message it would send,
  built from your own data rather than an example.
- Counts only: repairs done, sessions held, which version you run. No names, no
  text anybody typed, nothing at all about visitors or volunteers. There is no
  field for free text anywhere in the message, so nothing personal can travel
  even by accident.
- You can also choose to appear on a public map of repair cafes with your
  figures beside you. That one is a separate tick, and starts unticked, because
  it puts your cafe's name on a page we run.
- A new "Sharing our numbers" tab in Settings to change your mind, see the exact
  message, or ask us to delete everything we hold about you.

### Notes for people running this

- **Nothing is sent until somebody says yes.** Upgrading an existing cafe sends
  nothing: a quiet card appears on the dashboard offering the choice, and it can
  be dismissed. It comes back once after each upgrade, never more often.
- `TELEMETRY_DISABLED=true` in the environment rules it out for the whole
  install before anyone is asked, for anyone running this on someone else's
  behalf.
- Summaries go to `repaircafetelemetry.bzwrd.co.uk`, changeable with
  `TELEMETRY_ENDPOINT`. The collector is MIT-licensed and holds no personal data.
- Six additive columns on `cafes`, all defaulting to off. The install id is a
  random UUID that identifies nothing but the install.
- The collector is a separate open-source project:
  [circularity-repair-cafe-collector](https://github.com/Zesty0wl/circularity-repair-cafe-collector).
  Read it before deciding whether to switch this on.

### Fixed

- Every container reported its version as `0.0.0`. The version is read from the
  root `package.json`, which is not copied into the runtime image, so the
  lookup always fell through to its fallback. Backups recorded `0.0.0` in their
  manifest, and the new upgrade prompt could never have noticed an upgrade,
  because the version it compares against never changed. The build now writes
  the version into the image, and `APP_VERSION` in the environment overrides it.

### Notes on releasing

- **Bump the version in `package.json` for every release.** The prompt that
  offers telemetry to an existing cafe fires once per version. A release that
  does not move the number means no cafe is ever asked again.

## 2026-07-26 (later the same day)

A big release in three parts: photos of your sessions, a carbon figure that is
looked up rather than guessed, and a map of the Repair Cafes near you.

### Added

**Photos**

- Every session now has its own photo gallery. Repairers and admins can add
  photos from a phone or a laptop, and they appear on that session's page on the
  public site. Volunteers get a new "Photos" page in their own area: pick the
  session, add the photos, done.
- Photos taken during a repair can now be shown too. They stay private until an
  admin picks them out, one at a time or all at once, because they are pictures
  of someone else's belongings.
- Any photo from a session can be starred to bring it into the main gallery on
  the home page, so the site fills up on its own as volunteers add photos.
- Past events now show what happened at the session: how many items came in, how
  many went home working, what kinds of thing they were, how many volunteers
  helped, and the waste kept out of landfill. No visitor names or item details
  are shown. You can turn this off under Settings, Home page.
- The list of past events now shows a photo and a count for each session.

**Carbon savings**

- The CO2 figure is now worked out rather than guessed. When someone checks an
  item in they say what kind of thing it is, and we look up what it costs the
  planet to make one. Before this, we asked repairers to estimate the carbon
  themselves, which nobody can do at a busy table, so the totals were guesses.
  Repairers can correct the item type, or type a figure over the top if they
  know better.
- New "About" page explaining how the carbon figure is worked out, with the sum
  written out, worked examples, and a plain list of what the number is and is
  not. It also says what share of repairs the total actually covers. More
  sections can be added to this page over time.
- Repairs recorded before any of this get their item type worked out for you, so
  your whole history counts towards the total. It reads what was already written
  down: the description, the brand, and the category the volunteer picked. Where
  that is not clear enough to be sure, the repair is left exactly as it was with
  the figure someone typed at the time. Nobody has to label old records by hand.

**Local cafe community**

- New "Local cafes" tab under Settings. Search the repaircafe.org directory and
  tick up to ten nearby Repair Cafes you know and want to support. With your own
  repaircafe.org page set, the list opens on your closest neighbours and shows
  how far away each one is.
- Those cafes then appear on your home page as a flat map with a numbered list
  beside it. Tap a pin to find that cafe in the list, or tap a number to move
  the map to it. Each one links to its own website and its page on
  repaircafe.org. The card only appears once you have chosen some.

### Changed

- Adding photos is now drag and drop, everywhere. Drop photos onto the page,
  paste one from your clipboard, or browse your device. Each photo has its own
  progress bar, and big photos from a phone are shrunk in your browser first, so
  they upload quickly on a hall's wifi.
- Describing a photo is now a proper job rather than a cramped text box. Click a
  photo to see it large, write the description, then step through the rest with
  Previous and Next. It saves as you go.
- Photos in the gallery can be dragged into the order you want. Keyboard users
  can Tab to a photo's grip and use the arrow keys.

### Fixed

- Plausible recorded nothing when you used the per-site script address, the one
  that looks like `/js/pa-XXXX.js`. That script has your site built into it but
  waits to be told to start, and nothing was telling it, so no visit was ever
  counted and no error said why. We now ask it to start. The classic
  `/js/script.js` starts itself and is unaffected.

### Notes for people running this

- The carbon reference data is seeded on every start, so a corrected figure
  reaches existing installs. Item types you have hidden stay hidden.
- On the first start after this upgrade, older repairs are matched to an item
  type from their description, brand and category, and their figure is worked
  out from the reference data. **Your published total will move**, usually up,
  because the figures it replaces were estimates. Repairs that cannot be matched
  with confidence are left alone. The pass runs once and never again: it writes
  a `co2.backfilled` entry to the audit log and checks for that entry first, so
  a figure a repairer types in from now on is never overwritten.
- Nothing is lost in that pass. The original typed-in number stays in
  `repair_jobs.environmental_saving_kg`, which is never written to, so it can be
  put back with a single UPDATE. See `apps/server/src/db/co2Match.ts` for how a
  type is worked out, and add words to it if your cafe sees things it misses.
- The carbon figures come from The Restart Project's Fixometer reference data,
  shared under CC BY-SA 4.0. See `docs/proposal-co2-savings.md` and
  `apps/server/src/db/co2Factors.ts`.
- The local cafes card stores only the repaircafe.org slug of each cafe you
  pick, in a new `cafes.local_cafe_slugs` column. Names, addresses and pins are
  read from the mirrored directory every time a page is drawn, so nothing here
  can go stale, and a cafe that leaves the directory simply stops appearing.
- The map uses Leaflet over CARTO's light tiles, the same tile source as the
  world globe. It is loaded in the browser only, after the page has rendered, so
  a visitor who never scrolls that far never downloads it.
- Two additive database changes are applied on start-up: a new `event_images`
  table, and two flags on `repair_images` that say who may see each photo. Both
  are idempotent, so restarting an existing install is safe.
- Session photos are written to `uploads/events/<event id>/`. Include it in your
  backups (the built-in backup already covers the whole uploads folder).

## 2026-07-26

### Added

- New "Repair guides" page with thousands of step-by-step guides from iFixit.
  Search by make and model, or start from one of the common things people bring
  in, like a vacuum cleaner or a laptop. A guide opens with its photographs,
  tools, parts and numbered steps, so you can follow it at the table, and links
  back to iFixit. The guides are written by the iFixit community and shared
  under a Creative Commons licence.
- New "Worldwide" page that connects your cafe to repaircafe.org. It shows a 3D
  globe with every Repair Café in the world on it, explains what the Repair Café
  International Foundation is, and links out to their site. You can search by
  name or town, or let the page find the cafes closest to you. Cafes that sit
  close together are grouped into one circle with a count, and clicking it zooms
  in and splits the group up, down to single cafes. Cafe names appear once you
  are close enough to read them.
- New setting under Settings, Profile: your page on repaircafe.org. Paste the
  address of your cafe's page there and your own pin is marked on the globe with
  a white marker and a ring, so visitors can see where you fit in.
- Each part of the site now has its own picture when you share a link. Paste an
  event into a group chat and you see its name, date and venue. Other sections
  get a card in your own colours, and repair guides and volunteer pages show
  their own photograph. Before this, every link looked the same.

### Fixed

- The "Their website" links on the world map went nowhere for many cafes. A lot
  of addresses in the repaircafe.org directory are written without "https://" in
  front, which a browser reads as a page on your own site.
- You could see cafes on the far side of the planet through the globe.

### Notes for people running this

- The globe is drawn with CesiumJS, which needs a looser content security policy
  than the rest of the site: it builds code from text and runs its map workers
  from memory. That looser policy is applied to the /world page only. Every other
  page, including sign-in and the admin area, keeps the strict one. See
  `apps/web/src/hooks.server.ts`.
- The container now installs a font (`fonts-dejavu-core`). Without one, the text
  in the sharing pictures cannot be drawn at all.
- CesiumJS is copied out of `node_modules` during the build rather than kept in
  the repository, so a fresh checkout needs `pnpm install` before `pnpm build`.

## 2026-07-25

### Added

- You can now install the site to a phone home screen or a desktop dock. It
  uses your cafe's own name, colour and logo, and shows a simple "you are
  offline" page when there is no connection.
- New "Our numbers" section on the home page: repairs done, CO2 saved,
  volunteers and sessions held. Turn it on under Settings, Home page. The
  figures come from your own records, and any that are still zero stay
  hidden, so a new cafe never shows a row of noughts.
- New repair status, "Awaiting return", for a visitor who is coming back with
  a part at a later session. The repair stays open, so it does not count as
  finished and does not affect your success rate. Anyone can pick it up when
  the visitor returns.

### Changed

- Redesigned the public pages so they follow one set of rules: one heading
  style, one spacing scale, and colours taken from your cafe's own two
  colours rather than a fixed palette. Every page now opens and closes the
  same way.
- The home page hero shows the next session date, time and venue, so visitors
  see it first instead of scrolling for it.
- Shortened the repeated blocks on the home page: four dates, eight photos
  and six volunteers, each with a link to the full list.
- The photo gallery has a heading and sits higher up the page.
- The events list leads each row with its date instead of repeating the cafe
  name on every line, and each row has an add-to-calendar button.
- The contact page leads with the next session and shows your donation link.
- The footer is now a dark block carrying your contact details, quick links
  and a donation link. The Circularity credit moved out of the header so your
  own name leads.

### Fixed

- "Furniture & wood" showed an empty coloured square, because the icon it
  asked for did not exist.
- Clocks and Musical Instruments both showed a spanner. Icons are now chosen
  from the category name when the stored icon is a generic one.
- The browser tab colour was the old Circularity green for every cafe, no
  matter which colour they had chosen.
- Category tiles used ten strong colours at once. They now share one
  lightness, so a row of them reads as a set.
- A map pin could be left stranded on its own line when an address wrapped,
  and a postcode could break across two lines.
- Told the browser the site only has a light theme, so it does not try to
  darken the pages by itself.

## 2026-07-11

### Fixed

- Signed-in volunteers were sent to the login page on every page refresh.
  The app now waits for the session to restore before it treats a user as
  signed out.
- Opening several tabs at once could log the user out. Refresh tokens now
  rotate at most once a day, and an old token stays valid for a short grace
  window after rotation, so tabs no longer race each other.

### Changed

- Sessions now last 365 days by default (was 30 days), and every visit
  extends them. A volunteer who uses the app at least once a year stays
  signed in. Set the `REFRESH_TOKEN_DAYS` environment variable to change
  this.
- The login page now sends users who are already signed in straight to
  their dashboard.
- Tidied the dashboards: better mobile layout, calmer colours, and a
  readable activity feed.

## 2026-07-04

- Added per-cafe branding. Fixed stats and theming. Tidied the site copy.

## 2026-06-12

- Repairers can now check in walk-in visitors.

## 2026-06-08

- Added server-side rendering and improved SEO across the site.
- Clearer labels on the public-visibility toggle.
- Admins can delete repairs. Photos are removed with them.

## 2026-06-07

- Rethemed the site to the Circularity brand.
- Redesigned the events page: compact cards that expand into a details
  modal, plus an add-to-calendar button.
