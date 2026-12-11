# Repairer guide

A short, friendly guide for the volunteers doing the actual fixing.
Print this and stick it on the wall, or send the link to new starters.

## Signing in

1. Go to your cafe's website (e.g. `https://repaircafe.example.org`).
2. Click **Sign in** in the top right.
3. Enter your email + password.

If you've never signed in before, the cafe organiser will have sent you
a **one-time setup link** (`/reset/<token>`). Click it, choose a password,
and you're in.

If you've forgotten your password, ask an organiser to **send you a new
reset link**. There's no self-service password reset.

## What you see

Once you're signed in you land on **`/repairer`** — your dashboard for
the day.

### Top of the page

- **Active event card** — name of the event, venue, time, and four big
  numbers: **Waiting**, **In progress**, **Done**, **Couldn't repair**.
- **My stats card** — your lifetime totals. Number of repairs you've
  done, your success rate, and the category you've worked on most.

If the card says *No active event*, it just means an organiser hasn't
flipped today's event to `active` yet. Grab a brew.

### My active repairs

Anything **you** have already accepted but not yet completed. Click any
card to jump back into it.

### The queue

Below that, the list of jobs at this event. Use the buttons at the top
to filter:

- **Waiting** (default) — jobs nobody's accepted yet. This is your
  shopping list.
- **In progress** — currently being worked on (yours and other people's).
- **Completed** / **Couldn't repair** — already done, for reference.

The list refreshes itself every minute. New jobs are also highlighted
yellow on the **live board** (`/admin/board`) — that's the big screen
in the room.

## Working a job

### 1. Accept

When you spot a `waiting` job you can fix, click **Accept**. That:

- Moves the job to `in_progress`.
- Records your name as the repairer.
- Drops you straight onto the job's detail page.

It also vanishes from everyone else's *Waiting* tab so two people don't
both rush at the same kettle.

### 2. The job page

You'll see:

- **Header** — job number, item description, brand, customer name,
  optional contact.
- **Fault** — what the customer told us was wrong.
- **Photos** — at minimum the customer's "before" photo. **Add photo**
  lets you add a *during* or *completed* shot from your phone or
  webcam — really useful for documenting tricky repairs and for the
  cafe's stats reports.
- **Repair details** — notes, parts used, environmental saving, outcome.

### 3. Fix it

Do the actual repair. Take an *during* photo if it's interesting.

If you can't fix it after all — say a part is needed that you don't
have, or a customer wandered off — click **Return to queue**. The job
goes back to `waiting` and another volunteer (or you, after lunch) can
pick it up.

### 4. Mark complete

Fill in:

- **Repair notes** — what was wrong, what you did. The customer might
  see this later. Be kind, be specific.
- **Parts used** — anything you swapped in (capacitor, fuse, button cell,
  thread). Optional but nice.
- **Environmental saving (kg)** — your best estimate of the kg of CO₂
  the customer just *didn't* emit by not buying a new one. Optional.
  Even rough estimates feed into the cafe's stats — see your organiser
  for typical values.
- **Outcome**: pick **Fixed**, **Could not fix**, **Coming back** (the
  visitor will bring a part) or **Taking it home**.

Click **Mark as complete**. Confirm. Done. Move to the next one.

### Taking an item home

If you need more time, choose **Taking it home**. Before you leave with the
item:

1. Read the visitor's name and phone number (or email) back to them.
2. Correct anything that is wrong.
3. Tick the box to say the details are correct.
4. In **What is left to do?**, write a short note. The visitor sees it.
5. Press **Save: I am taking it home**.

The item then shows in the **Taken home** tab. Bring it to a later session.
Open it and press **It is back: carry on** to finish it as normal.

### Letting the desk know you are here

The Repair queue has a **Repairers free** tab, so the desk can see who is
free. You are marked as here when you start your first repair. You can also
press **I am here** when you arrive. The desk can give you an item from the
queue. It then shows under *Being repaired* with your name.

### PAT tests on electrical items

Your cafe may ask for a PAT test (a safety check) on electrical items. If it
does, electrical items have a **PAT test needed** label. Before you can mark one
as **Fixed**, choose the result: **Passed**, **Failed** or **Not needed** (for
example, an item that only uses batteries). Your name and the time are saved
with the result.

- If the label is wrong for an item, use the **This is an electrical item** tick
  box on the repair's page. For a pre-registered item, you can also do this
  before the day, on the item's page.
- An item that **failed** cannot be marked as fixed. Mark it as **Could not
  fix**, or test it again after more work.

## Pre-registered items

Your cafe may let visitors pre-register their items before a session. If it
does, you see **Pre-registered items** in the menu.

1. Open the list. Items are grouped by session, soonest first.
2. Press **Take this item** to look into it before the day.
3. Write what you find out in **Your notes**: the model, a link to the manual
   or a diagram, parts to bring. Press **Save notes**. The visitor does not see
   your notes.
4. On the day, the item is checked in when the visitor arrives. It then comes
   straight to you in **You are working on**, and the repair time starts. Your
   notes are on the repair's page.

If you cannot do it after all, press **Give it back for someone else to take**.

### Adding an item for a visitor

A visitor may phone, email or ask in person instead of filling in the form
themselves. You can add their item for them:

1. In **Pre-registered items**, press **Add an item for a visitor**.
2. Choose the session. You can choose any session that is published and has
   not started yet.
3. Enter the visitor's first name, and their phone or email if they want a
   repairer to be able to contact them. Ask the visitor if they are happy for
   their details to be stored, then tick the box.
4. Describe the item and what is wrong with it.
5. Tick **I will look into this item** if you want to take it straight away.
6. Press **Add the item**.

You then see the visitor's tracking link. Give it to them if you can, for
example in a text message or an email. It shows their items, and they can
cancel an item there. To add another item for the same visitor, press
**Another item for {name}**. On the day, the visitor can give their name at the
welcome desk, so the link is not needed to check in.

If your cafe does PAT tests, the item's page also has a **This is an electrical
item** tick box. Untick it if the item does not need a PAT test, for example a
games controller that only uses batteries. Take the item first. Admins can
change it without taking the item. The repair keeps your choice when the item
is checked in.

## Etiquette

- **Pick from Waiting before grabbing something else's In progress.**
  If a job is already accepted, the named repairer is on it.
- **Photos help**. Even a quick "here's the inside of the toaster" gives
  the next person a head start when they get a similar one.
- **Be honest about CO₂ savings.** If you've no idea, leave it blank —
  it's better than wild guesses.
- **Use Return to queue freely.** If you're stuck, someone else might
  not be. There's no penalty.
- **Notes are kind, not snarky.** The customer might read them later.

## My history

Click **My history** on the dashboard to see every repair you've ever
done at this cafe. Useful for end-of-year reporting, CV padding, or
just reminiscing.

## When the event ends

The organiser will mark the event `completed`. From that moment:

- The customer check-in QR stops accepting new items.
- The active event vanishes from your dashboard.
- Anything you'd already accepted is **still editable** — finish writing
  up your jobs, add late photos, etc.

Then go put the kettle on. You've earned it.
