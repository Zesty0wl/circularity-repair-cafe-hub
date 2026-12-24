#!/usr/bin/env python3
"""
Fill an empty hub with a believable repair cafe, for the public demo site.

It drives the same HTTP API the browser uses, rather than writing to the
database directly, for two reasons: it keeps working when the database changes
underneath it, and it fails loudly when a release breaks something. That second
one makes the demo an hourly check on our own code.

On the public demo it runs every hour from GitHub Actions
(.github/workflows/demo-reset.yml), with --reset. That asks the demo whether
anybody has changed anything, and only then wipes it and fills it again. The
demo refuses uploads and password changes from visitors. The seeder is allowed
them because it sends the demo's secret reset key, read from the environment:

    DEMO_RESET_KEY=... python3 demo/seed.py --base-url https://demo.example.org --reset

Against a brand new hub that is not in demo mode, no key is needed:

    python3 demo/seed.py --base-url http://localhost:8787

Only the Python standard library is used, so it runs anywhere Python 3.9 does.
"""
from __future__ import annotations

import argparse
import http.client
import json
import os
import random
import sys
import time
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path

UA = {"User-Agent": "circularity-repair-cafe-hub-demo-seed/1.0"}

# The demo's reset key, if there is one. Sent with every request to the hub, so
# the demo lets the seeder do what it refuses visitors. Never sent anywhere else,
# such as the sites the photographs come from. Read from the environment, so it
# never appears in a command line or a log.
DEMO_KEY = os.environ.get("DEMO_RESET_KEY", "").strip()
# Optional. A free iFixit key, so the demo shows repair guides. Never printed.
IFIXIT_KEY = os.environ.get("DEMO_IFIXIT_KEY", "").strip()
HUB_HEADERS = dict(UA, **({"X-Demo-Key": DEMO_KEY} if DEMO_KEY else {}))

# The cafe is invented. "Tinkerton" is not a real place and TK is not a real UK
# postcode area, so none of this can be mistaken for, or collide with, a repair
# cafe that actually exists.
CAFE_NAME = "Tinkerton Repair Café"
ADMIN_EMAIL = "demo@example.com"
ADMIN_PASSWORD = "DemoDemo123"
REPAIRER_EMAIL = "repairer@example.com"

# example.com is reserved by RFC 2606 and can never belong to anybody, so these
# addresses cannot reach a real person.
REPAIRERS = [
    ("Ada Fixwell", "ada@example.com", "Electricals and anything with a motor. Twenty years in appliance servicing, now mostly kettles and food mixers."),
    ("Bram Sole", "bram@example.com", "Shoes, bags and leather. Believes almost nothing needs throwing away."),
    ("Cleo Marsh", "cleo@example.com", "Textiles, darning and dressmaking. Runs the sewing table."),
    ("Dev Rahman", "dev@example.com", "Laptops, phones and small electronics. Soldering iron always warm."),
    ("Elsie Groat", "elsie@example.com", "Bicycles, mowers and anything mechanical that has seized up."),
    ("Finn Oakley", "finn@example.com", "Woodwork and furniture. Chairs a speciality."),
]

# The third value is the key of a CO2 factor from The Restart Project's
# reference data, which the hub ships with. Setting it is what makes the demo
# show a real carbon saving instead of zero, and it is one of the better things
# to look at, so it is worth getting right rather than leaving blank.
ITEMS = [
    ("Toaster", "Only one side heats up", "toaster"),
    ("Table lamp", "Flickers when the cable moves", "lamp"),
    ("Food mixer", "Motor hums but the paddle does not turn", "small_kitchen_item"),
    ("Kettle", "Trips the socket when switched on", "kettle"),
    ("Vacuum cleaner", "Very little suction", "vacuum"),
    ("Radio", "Crackles and cuts out", "portable_radio"),
    ("Sewing machine", "Thread keeps bunching underneath", "sewing_machine"),
    ("Laptop", "Fan runs constantly and it gets very hot", "laptop_medium"),
    ("Bicycle", "Gears slip on the back three sprockets", "bicycle"),
    ("Wooden chair", "Back leg has come loose", "furniture"),
    ("Desk fan", "Makes a grinding noise", "fan"),
    ("Hairdryer", "No heat, fan still works", "hair_beauty_item"),
    ("Digital radio", "Screen is blank but sound works", "portable_radio"),
    ("Blender", "Leaks from the base", "blender"),
    ("Wall clock", "Loses ten minutes a day", "watch_clock"),
    ("Iron", "Spits water on the cotton setting", "iron"),
    ("Kettle lead", "Frayed near the plug", "battery_charger_adapter"),
    ("Cordless drill", "Battery will not hold a charge", "power_tool"),
    ("Woollen jumper", "Moth holes in one elbow", "clothing_textile"),
    ("Record player", "Turntable runs slow", "hi_fi_integrated"),
]

# Which of the hub's default categories each item belongs to. With PAT testing
# on, the electrical ones need a PAT result before they can be marked as fixed.
ITEM_CATEGORY = {
    "Toaster": "Small appliances", "Table lamp": "Small appliances",
    "Food mixer": "Small appliances", "Kettle": "Small appliances",
    "Vacuum cleaner": "Small appliances", "Radio": "Electronics",
    "Sewing machine": "Small appliances", "Laptop": "Electronics",
    "Bicycle": "Bicycles", "Wooden chair": "Furniture & wood",
    "Desk fan": "Small appliances", "Hairdryer": "Small appliances",
    "Digital radio": "Electronics", "Blender": "Small appliances",
    "Wall clock": "Other", "Iron": "Small appliances",
    "Kettle lead": "Small appliances", "Cordless drill": "Tools",
    "Woollen jumper": "Clothing & textiles", "Record player": "Electronics",
}

# Items visitors told the cafe about before a session. The fifth value is the
# repairer who took the item, and the sixth is what they found out before the
# day. Today's are added before the session opens, because pre-registration
# closes when a session starts.
PRE_REGISTERED_TODAY = [
    ("Coffee machine", "Pump runs but no water comes through", "Small appliances", "Joan",
     "ada@example.com",
     "Probably a blocked brew unit or a stuck valve. I found the service manual and "
     "saved the diagram. Bring descaler and the box of spare seals."),
    ("Bedside lamp", "The switch on the cable does nothing", "Small appliances", "Ken",
     REPAIRER_EMAIL,
     "It is an inline switch. Bring a spare inline switch and a 3 amp fuse."),
    ("Denim jacket", "The zip has come away at the bottom", "Clothing & textiles", "Mei",
     None, None),
]
PRE_REGISTERED_NEXT = [
    ("Stand mixer", "Speed control only works on the highest setting", "Small appliances", "Priya",
     "ada@example.com",
     "Sounds like the speed control board. I found a wiring diagram for this model. "
     "Bring the soldering kit."),
    ("Laptop", "Will not charge, and the light on the charger stays off", "Electronics", "Olu",
     "dev@example.com",
     "Test the charger first. If the charger is fine, the charging socket on the "
     "board is the usual fault. I have a spare socket that may fit."),
    ("Bicycle", "Back brake rubs and squeals", "Bicycles", "Greta", None, None),
    ("Wooden stool", "Wobbles, and one rung is loose", "Furniture & wood", "Callum", None, None),
    ("Electric heater", "The fan works but there is no heat", "Small appliances", "Rosa", None, None),
]

VISITORS = [
    "Sam", "Priya", "Joan", "Marcus", "Aoife", "Tom", "Nadia", "Ken",
    "Rosa", "Yusuf", "Beth", "Ivan", "Mei", "Olu", "Greta", "Callum",
]

OUTCOMES = [
    ("completed", "Cleaned the contacts and replaced the fuse. Working again."),
    ("completed", "Loose connection inside the base, resoldered and tested."),
    ("completed", "Perished drive belt replaced from the spares box."),
    ("completed", "Stripped, cleaned and relubricated. Good as new."),
    ("completed", "Tightened everything up and glued the joint. Solid now."),
    ("cannot_repair", "Control board has failed and the part is no longer made."),
    ("cannot_repair", "Cracked housing, and a replacement costs more than the item."),
]


# ── plumbing ──────────────────────────────────────────────────────────────────
class Api:
    def __init__(self, base: str) -> None:
        self.base = base.rstrip("/")
        self.token: str | None = None

    def call(self, method: str, path: str, body=None, expect=(200, 201)):
        data = json.dumps(body).encode() if body is not None else None
        headers = dict(HUB_HEADERS)
        if data:
            headers["Content-Type"] = "application/json"
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        # Three tries: a reset sends hundreds of requests, and now and then the
        # connection drops or Cloudflare cannot reach the Worker for a moment.
        # A retried post may add the same demo item twice, which does no harm.
        for attempt in (1, 2, 3):
            req = urllib.request.Request(self.base + path, data=data, headers=headers, method=method)
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    raw = r.read()
                    return json.loads(raw) if raw else None
            except urllib.error.HTTPError as e:
                detail = e.read().decode(errors="replace")[:400]
                if e.code in expect:
                    return None
                problem = f"HTTP {e.code}\n  {detail}"
                if e.code not in (502, 503, 504):
                    break
            except (urllib.error.URLError, http.client.HTTPException, OSError) as e:
                problem = str(e) or type(e).__name__
            except Exception as e:
                raise SystemExit(f"\n  {method} {path} failed: {e}\n")
            if attempt < 3:
                time.sleep(2 * attempt)
        raise SystemExit(f"\n  {method} {path} failed: {problem}\n")

    def get(self, p, **k):
        return self.call("GET", p, **k)

    def post(self, p, b=None, **k):
        return self.call("POST", p, b, **k)

    def patch(self, p, b=None, **k):
        return self.call("PATCH", p, b, **k)

    def upload(self, path: str, filename: str, blob: bytes, field: str = "file",
               content_type: str = "image/jpeg"):
        """Multipart post, built by hand so nothing outside the stdlib is needed."""
        boundary = "----demoseed" + str(random.randint(10**9, 10**10))
        body = b"".join([
            f"--{boundary}\r\n".encode(),
            f'Content-Disposition: form-data; name="{field}"; filename="{filename}"\r\n'.encode(),
            f"Content-Type: {content_type}\r\n\r\n".encode(),
            blob,
            f"\r\n--{boundary}--\r\n".encode(),
        ])
        headers = dict(HUB_HEADERS)
        headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        # Two tries: an upload now and then fails for a moment on a busy network.
        for attempt in (1, 2):
            req = urllib.request.Request(self.base + path, data=body, headers=headers, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    raw = r.read()
                    return json.loads(raw) if raw else None
            except urllib.error.HTTPError as e:
                detail = e.read().decode(errors="replace")[:200]
                problem = f"rejected: HTTP {e.code} {detail}"
                if e.code in (401, 403, 413, 415):
                    break
            except Exception as e:
                problem = f"failed: {e}"
            if attempt == 1:
                time.sleep(2)
        print(f"      upload {problem}")
        return None


# ── drawn avatars ─────────────────────────────────────────────────────────────
# The volunteers get a drawn pattern rather than a photograph of a face.
# A Creative Commons licence covers copyright, not somebody's likeness, and
# nobody should discover their own photograph on a website presenting them as a
# volunteer at a cafe that does not exist. These are generated from the name, so
# each person gets their own and it is the same after every reset.
#
# Written as a PNG by hand because the server only accepts JPEG, PNG or WebP,
# and the seed is not allowed any dependency outside the standard library.
def _png(width: int, height: int, rows: list[bytes]) -> bytes:
    import struct
    import zlib

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (struct.pack(">I", len(data)) + tag + data
                + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    raw = b"".join(b"\x00" + r for r in rows)  # filter byte 0 per scanline
    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9))
            + chunk(b"IEND", b""))


def avatar_png(name: str, size: int = 420) -> bytes:
    """A symmetrical block pattern, the colour and shape decided by the name."""
    import hashlib

    h = hashlib.sha256(name.encode()).digest()
    # A muted, readable colour: fixed saturation and lightness, hue from the name.
    import colorsys
    r, g, b = colorsys.hls_to_rgb(h[0] / 255.0, 0.42, 0.45)
    fg = (int(r * 255), int(g * 255), int(b * 255))
    bg = (244, 241, 234)

    grid = 7          # a 1-cell quiet border around a 5x5 pattern
    cell = size // grid
    on = set()
    for col in range(3):                      # left half plus the middle column
        for row in range(5):
            if h[4 + col * 5 + row] & 1:
                on.add((col, row))
                on.add((4 - col, row))        # mirror, so it reads as a face-like mark

    rows: list[bytes] = []
    for y in range(size):
        gy = y // cell - 1
        line = bytearray()
        for x in range(size):
            gx = x // cell - 1
            line += bytes(fg if (gx, gy) in on else bg)
        rows.append(bytes(line))
    return _png(size, size, rows)


def step(msg: str) -> None:
    print(f"\n==> {msg}")


def ok(msg: str) -> None:
    print(f"    {msg}")


def wait_for(api: Api, seconds: int = 180) -> None:
    step("Waiting for the hub to answer")
    for _ in range(seconds // 3):
        try:
            req = urllib.request.Request(api.base + "/api/health", headers=HUB_HEADERS)
            with urllib.request.urlopen(req, timeout=5) as r:
                if r.status == 200:
                    ok("It is up")
                    return
        except Exception:
            pass
        time.sleep(3)
    raise SystemExit("The hub never answered. Is it running?")


# How long to leave a busy demo alone. Somebody clicked something in the last
# ten minutes: wiping the site out from under them is rude, and it will still be
# here to clean up in an hour. But a demo that is busy all day must still be
# cleaned, so after three hours it is wiped anyway.
BUSY_SECONDS = 10 * 60
MAX_WAIT_SECONDS = 3 * 60 * 60


def reset_if_needed(api: Api, force: bool) -> bool:
    """Wipe the demo if it needs it. Returns False when there is nothing to do."""
    if not DEMO_KEY:
        raise SystemExit("--reset needs the demo's key in the DEMO_RESET_KEY environment variable.")
    step("Working out whether a rebuild is needed")
    status = api.get("/api/demo/status", expect=())
    if status is None:
        raise SystemExit("The demo did not answer /api/demo/status. Check the key, and that DEMO_MODE is on.")
    if force:
        ok("Rebuilding because you asked for it")
    elif not status["rebuild"]:
        ok("Nothing has changed and nobody has been in. Leaving it as it is.")
        return False
    else:
        idle = status.get("secondsSinceActivity")
        age = status.get("secondsSinceSeed")
        if (status["reason"] == "somebody has changed something" and idle is not None
                and idle < BUSY_SECONDS and age is not None and age < MAX_WAIT_SECONDS):
            ok(f"Somebody was using it {idle}s ago. Leaving them alone until next time.")
            return False
        ok(f"Rebuilding because {status['reason']}")

    step("Wiping the demo")
    api.post("/api/demo/reset")
    # Other copies of the hub may remember for a few seconds that it was set up.
    for _ in range(30):
        if not (api.get("/api/setup/status") or {}).get("setupCompleted"):
            ok("It is empty")
            return True
        time.sleep(3)
    raise SystemExit("The demo still says it is set up, 90 seconds after the wipe.")


# ── the seed itself ───────────────────────────────────────────────────────────
def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://localhost:8787")
    ap.add_argument("--public-url", default="https://repaircafe.hyperspanner.net")
    ap.add_argument("--images", default=str(Path(__file__).parent / "images.json"))
    ap.add_argument("--reset", action="store_true",
                    help="on the public demo: wipe it first, if anybody has changed anything")
    ap.add_argument("--force", action="store_true", help="with --reset: wipe it even if nothing changed")
    # Optional. Counts the demo's visitors with Quick Web Analytics. The
    # workflow passes these from the repository's Actions variables, so a fork
    # with nothing set gets no analytics.
    ap.add_argument("--qwa-site", default=os.environ.get("DEMO_QWA_SITE", "").strip(),
                    help="the site name registered in QWA, e.g. repaircafe.hyperspanner.net")
    ap.add_argument("--qwa-src", default=os.environ.get("DEMO_QWA_SRC", "").strip(),
                    help="the QWA script address, e.g. https://analytics.example.org/t.js")
    args = ap.parse_args()

    random.seed(20260728)  # same demo every time, so a broken seed is obvious
    api = Api(args.base_url)
    wait_for(api)
    if args.reset and not reset_if_needed(api, args.force):
        return 0

    # ── 1. the cafe itself ────────────────────────────────────────────────────
    step("Creating the cafe and the admin account")
    status = api.get("/api/setup/status")
    if status and status.get("setupCompleted"):
        raise SystemExit(
            "This hub is already set up. Seeding expects an empty database.\n"
            "On the demo, run this with --reset, which wipes it first."
        )
    api.post("/api/setup/complete", {
        "admin": {"displayName": "Demo Admin", "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        "cafe": {
            "name": CAFE_NAME,
            "tagline": "Bring it in, we will have a go at fixing it",
            "contactEmail": "hello@example.com",
            "description": (
                "We meet on the third Saturday of the month in the old library hall. "
                "Bring anything you own that has stopped working and we will sit down "
                "with you and try to fix it together. There is no charge, there is "
                "always cake, and you keep whatever you brought."
            ),
            "primaryColor": "#1B6B5A",
            "accentColor": "#D2683F",
        },
        "venue": {
            "name": "Tinkerton Old Library",
            "address": "14 Kiln Street, Tinkerton",
            "postcode": "TK1 4RC",
            "notes": "Step-free access from Kiln Street. Tea and cake in the side room.",
        },
        "publicUrl": args.public_url,
        "telemetry": {"level": "none"},
    })
    ok(f"{CAFE_NAME} created")

    token = api.post("/api/auth/login", {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    api.token = (token or {}).get("accessToken") or (token or {}).get("token")
    if not api.token:
        raise SystemExit(f"Could not sign in after setup. Response was: {token}")
    ok("Signed in")

    if args.qwa_site and args.qwa_src:
        step("Turning on Quick Web Analytics")
        # No event list, so every event is counted, as for a new cafe.
        api.patch("/api/admin/settings/seo", {
            "analyticsProvider": "qwa",
            "qwaSite": args.qwa_site,
            "qwaSrc": args.qwa_src,
        })
        ok(f"Counting visits to {args.qwa_site}")

    if IFIXIT_KEY:
        step("Turning on repair guides")
        # A key that has run out must not stop the demo from being rebuilt.
        done = api.call("PATCH", "/api/admin/ifixit", {"enabled": True, "key": IFIXIT_KEY}, expect=(200, 400, 503))
        ok("Repair guides are on" if done else "iFixit did not accept the key, so repair guides stay off")

    step("Turning on PAT testing and pre-registration")
    # Both are off on a new hub. The demo shows them on, so visitors can see them.
    api.patch("/api/admin/settings/preferences", {
        "patTestingEnabled": True,
        "preRegistrationEnabled": True,
    })
    categories = api.get("/api/public/skill-categories") or []
    category_id = {c["name"]: c["id"] for c in categories}
    electrical = {c["name"] for c in categories if c.get("isElectrical")}
    ok(f"Electrical categories: {', '.join(sorted(electrical)) or 'none'}")

    def finish(who: Api, job_id: str, item: str, status: str, note: str, **extra) -> None:
        """Log the outcome, with a PAT result when a fixed item is electrical."""
        body = {"outcome": status, "outcomeNotes": note, **extra}
        if status == "completed" and ITEM_CATEGORY.get(item) in electrical:
            body["pat"] = {"result": "pass"}
        who.call("PATCH", f"/api/repairer/jobs/{job_id}/complete", body, expect=(200, 201, 400))

    def pre_register(event_id: str, items) -> list[str]:
        """Pre-register items the way a visitor does, then let repairers take some.

        Needs the repairers to be able to sign in, so it is called after that.
        """
        made: list[str] = []
        taken = 0
        for item, fault, category, visitor, taker, notes in items:
            res = api.post(f"/api/public/events/{event_id}/pre-register", {
                "customerName": visitor,
                "gdprConsent": True,
                "itemDescription": item,
                "faultDescription": fault,
                "itemCategoryId": category_id.get(category),
            }, expect=(200, 201, 400, 404, 409))
            if not res or not res.get("id"):
                continue
            made.append(res["id"])
            who = crew_by_email.get(taker or "")
            if who:
                claimed = who.call("PATCH", f"/api/repairer/pre-registrations/{res['id']}/claim", {},
                                   expect=(200, 201, 400, 404, 409))
                if claimed:
                    taken += 1
                if claimed and notes:
                    who.call("PATCH", f"/api/repairer/pre-registrations/{res['id']}/notes",
                             {"researchNotes": notes}, expect=(200, 201, 400, 404, 409))
        ok(f"{len(made)} items pre-registered, {taken} taken by a repairer")
        return made

    # ── 2. people ─────────────────────────────────────────────────────────────
    step("Adding repairers")
    made = 0
    for name, email, bio in REPAIRERS:
        r = api.post("/api/admin/users", {
            "email": email, "displayName": name, "role": "repairer",
            "bio": bio, "showOnPublicPage": True, "showOnHomePage": True,
        }, expect=(200, 201, 409))
        if r:
            made += 1
    # One repairer whose password is published, so visitors can see the
    # shop-floor board from a volunteer's point of view.
    api.post("/api/admin/users", {
        "email": REPAIRER_EMAIL, "displayName": "Demo Repairer", "role": "repairer",
        "bio": "The account you can sign in as to see what a volunteer sees.",
        "showOnPublicPage": False, "showOnHomePage": False,
    }, expect=(200, 201, 409))
    ok(f"{made + 1} repairers")

    venues = api.get("/api/admin/venues") or []
    venue_id = venues[0]["id"] if venues else None
    if not venue_id:
        raise SystemExit("No venue found after setup, which should be impossible.")

    # ── 3. events, past and future ────────────────────────────────────────────
    step("Creating events")
    today = date.today()
    events: list[dict] = []
    # Six months of finished sessions, one happening right now, and two to come.
    # The one dated today is what makes the demo worth looking at: the board has
    # items on it, some waiting and some being worked on, so the shop-floor view
    # and the check-in flow both have something real to show.
    for months_back in range(6, 0, -1):
        events.append({"date": today - timedelta(days=30 * months_back), "when": "past"})
    events.append({"date": today, "when": "today"})
    for months_ahead in (1, 2):
        events.append({"date": today + timedelta(days=30 * months_ahead), "when": "future"})

    created = []
    for e in events:
        row = api.post("/api/admin/events", {
            "name": f"{CAFE_NAME} session",
            "venueId": venue_id,
            "description": "Bring one item and we will look at it with you. Doors 10am, last item in at 2pm.",
            "date": e["date"].isoformat(),
            "startTime": "10:00",
            "endTime": "15:00",
            "isPublished": True,
            "maxItems": 30,
        })
        if row:
            created.append({**row, "when": e["when"]})
    ok(f"{len(created)} sessions "
       f"({sum(1 for c in created if c['when'] == 'past')} finished, "
       f"1 running today, "
       f"{sum(1 for c in created if c['when'] == 'future')} to come)")

    # ── 4. a password for the published repairer login ───────────────────────
    # Accounts are created without one, and normally the person follows a reset
    # link. We do the same thing here, so visitors can sign in and see the
    # shop-floor board the way a volunteer does.
    step("Giving the repairers a password so they can work")
    users = api.get("/api/admin/users") or []
    rows = users if isinstance(users, list) else users.get("users", [])
    # Every repairer gets one, not just the published account. Jobs are then
    # finished by signing in as them and using the same screens a volunteer
    # uses, so the repairs end up spread across the team rather than all
    # belonging to the administrator.
    crew: list[Api] = []
    crew_by_email: dict[str, Api] = {}
    for u in [r for r in rows if r["role"] == "repairer"]:
        link = api.post(f"/api/admin/users/{u['id']}/reset-link", expect=(200, 201, 400))
        if not link or not link.get("token"):
            continue
        api.post(f"/api/auth/reset/{link['token']}", {"password": ADMIN_PASSWORD}, expect=(200, 201, 400))
        session = Api(args.base_url)
        tok = session.post("/api/auth/login", {"email": u["email"], "password": ADMIN_PASSWORD},
                           expect=(200, 201, 401))
        session.token = (tok or {}).get("accessToken") or (tok or {}).get("token")
        if session.token:
            crew.append(session)
            crew_by_email[u["email"]] = session
    ok(f"{len(crew)} repairers can sign in, including {REPAIRER_EMAIL}")
    if not crew:
        raise SystemExit("No repairer could sign in, so no repair could be finished.")

    step("Drawing a profile picture for everybody")
    faces = 0
    for u in rows:
        if api.upload(f"/api/admin/uploads/avatar/{u['id']}", "avatar.png",
                      avatar_png(u["displayName"]), content_type="image/png"):
            faces += 1
    ok(f"{faces} profile pictures")

    # ── 5. six months of repairs ─────────────────────────────────────────────
    # Done through the real check-in and repair routes rather than by writing
    # rows, so the seed exercises the same code a cafe uses. That is what makes
    # a failure here worth paying attention to.
    step("Checking items in and repairing them")
    # Map our item list onto the carbon figures the hub ships with, so the
    # About page has something real to add up.
    factors = (api.get("/api/public/co2-factors") or {}).get("factors") or []
    by_key = {f["key"]: f["id"] for f in factors}
    missing = sorted({k for _, _, k in ITEMS if k not in by_key})
    if missing:
        print(f"      note: no carbon figure for {', '.join(missing)}")

    total_jobs = fixed = 0
    for ev in created:
        if ev["when"] != "past":
            continue
        api.post(f"/api/admin/events/{ev['id']}/activate", expect=(200, 201, 400, 409))

        for _ in range(random.randint(5, 11)):
            item, fault, factor_key = random.choice(ITEMS)
            api.post("/api/repairer/checkin", {
                "customerName": random.choice(VISITORS),
                "gdprConsent": True,
                "itemDescription": item,
                "faultDescription": fault,
                "co2FactorId": by_key.get(factor_key),
                "itemCategoryId": category_id.get(ITEM_CATEGORY.get(item, "")),
            }, expect=(200, 201, 400))
            total_jobs += 1

        # Finish each job the way a volunteer does: pick it up, then log the
        # outcome. It has to go through these two routes rather than the admin
        # one, because this is where the carbon saving is worked out from the
        # kind of item. Completing a job any other way leaves the saving empty
        # and the About page adding up to nothing.
        page = api.get(f"/api/admin/repairs?eventId={ev['id']}&perPage=100") or {}
        for job in page.get("data", []):
            if job.get("status") not in (None, "waiting", "in_progress"):
                continue
            who = random.choice(crew)
            who.call("PATCH", f"/api/repairer/jobs/{job['id']}/accept", expect=(200, 201, 400, 409))
            status, note = random.choice(OUTCOMES)
            finish(who, job["id"], job.get("itemDescription", ""), status, note,
                   partsUsed=random.choice(["", "", "Fuse", "Drive belt", "Mains lead", "Solder"]))
            if status == "completed":
                fixed += 1

        api.post(f"/api/admin/events/{ev['id']}/complete", expect=(200, 201, 400, 409))

    ok(f"{total_jobs} items brought in, {fixed} fixed")

    # ── 6. today's session, mid-flow ─────────────────────────────────────────
    # Left deliberately unfinished. Some items are still waiting to be picked
    # up, some are being worked on, a couple are already done. That is what a
    # session actually looks like at two in the afternoon, and it means the
    # shop-floor board has something on it for anyone who signs in to look.
    step("Running today's session, and leaving it half way through")
    live = next((c for c in created if c["when"] == "today"), None)
    waiting = in_progress = done = 0
    if live:
        # Pre-registration closes when a session starts, so today's
        # pre-registered items go in first.
        todays_pre = pre_register(live["id"], PRE_REGISTERED_TODAY)
        api.post(f"/api/admin/events/{live['id']}/activate", expect=(200, 201, 400, 409))

        for item, fault, factor_key in random.sample(ITEMS, 9):
            api.post("/api/repairer/checkin", {
                "customerName": random.choice(VISITORS),
                "gdprConsent": True,
                "itemDescription": item,
                "faultDescription": fault,
                "co2FactorId": by_key.get(factor_key),
                "itemCategoryId": category_id.get(ITEM_CATEGORY.get(item, "")),
            }, expect=(200, 201, 400))

        page = api.get(f"/api/admin/repairs?eventId={live['id']}&perPage=100") or {}
        jobs = page.get("data", [])
        for n, job in enumerate(jobs):
            who = random.choice(crew)
            if n % 3 == 0:
                waiting += 1                      # nobody has picked it up yet
                continue
            who.call("PATCH", f"/api/repairer/jobs/{job['id']}/accept", expect=(200, 201, 400, 409))
            if n % 3 == 1:
                in_progress += 1                  # picked up, still being worked on
                continue
            status, note = random.choice(OUTCOMES)
            finish(who, job["id"], job.get("itemDescription", ""), status, note)
            done += 1
        ok(f"Today: {waiting} waiting, {in_progress} being worked on, {done} finished")

        # The first pre-registered item has arrived. It goes straight to the
        # repairer who took it, with their notes. The others are still on the
        # "Pre-registered for today" list on the check-in page.
        if todays_pre:
            api.post(f"/api/repairer/pre-registrations/{todays_pre[0]}/check-in", {},
                     expect=(200, 201, 400, 409))
            ok(f"Today: 1 pre-registered item checked in, {len(todays_pre) - 1} still to arrive")

    upcoming = next((c for c in created if c["when"] == "future"), None)
    if upcoming:
        step("Pre-registering items for the next session")
        pre_register(upcoming["id"], PRE_REGISTERED_NEXT)

    # ── 7. photographs ───────────────────────────────────────────────────────
    # Downloaded at seeding time rather than committed, so the repository
    # stays small. Every one is CC0, public domain or CC BY,
    # and the credit goes into the caption because CC BY asks for it.
    step("Adding photographs")
    manifest = json.loads(Path(args.images).read_text())
    added = 0
    past_events = [c for c in created if c["when"] == "past"]
    for i, img in enumerate(manifest["images"]):
        try:
            req = urllib.request.Request(img["url"], headers=UA)
            with urllib.request.urlopen(req, timeout=30) as r:
                blob = r.read(8_000_000)
        except Exception as e:
            print(f"      could not fetch {img['title'][:30]}: {e}")
            continue
        caption = f'{img["caption"]}. {img["credit"]}.'
        if img["role"] == "gallery" and past_events:
            ev = past_events[i % len(past_events)]
            res = api.upload(f"/api/event-gallery/{ev['id']}", f"demo-{i}.jpg", blob)
        else:
            res = api.upload("/api/admin/gallery", f"demo-{i}.jpg", blob)
        if res:
            added += 1
            photo_id = res.get("id") if isinstance(res, dict) else None
            if photo_id:
                # The caption carries the photographer's name. Two of these are
                # CC BY, which requires the credit to appear wherever the photo
                # does, so this is set on every picture and not only the ones
                # chosen for the home page.
                if img["role"] == "gallery":
                    api.patch(f"/api/event-gallery/photos/{photo_id}",
                              {"caption": caption, "isPublished": True,
                               # Star some of them, so the home page gallery has
                               # something in it, which is what a cafe would do.
                               "showOnHome": i % 2 == 0},
                              expect=(200, 201, 400, 404))
                else:
                    api.patch(f"/api/admin/gallery/{photo_id}", {"caption": caption},
                              expect=(200, 201, 400, 404))
    ok(f"{added} of {len(manifest['images'])} photographs added")
    if added == 0:
        raise SystemExit(
            "No photographs could be added. If uploads are refused, the hub is\n"
            "in demo mode: set DEMO_RESET_KEY to the demo's key."
        )

    if DEMO_KEY:
        # Remember what the demo looks like now, so the next run can tell
        # whether anybody has changed it.
        api.post("/api/demo/seeded")

    # ── done ─────────────────────────────────────────────────────────────────
    print(f"""
{CAFE_NAME} is ready.

  Site       {args.public_url}
  Admin      {ADMIN_EMAIL} / {ADMIN_PASSWORD}
  Repairer   {REPAIRER_EMAIL} / {ADMIN_PASSWORD}

  {len(created)} sessions, {total_jobs} items, {fixed} fixed, {added} photographs.
""")
    return 0


if __name__ == "__main__":
    sys.exit(main())
