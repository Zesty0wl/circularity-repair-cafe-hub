/**
 * A cat for the waiting-room screen, simulated rather than animated.
 *
 * The cat is a small skeleton seen from the side:
 *   - a spine from the pelvis to the chest that can bend,
 *   - a neck and head,
 *   - hind legs with a thigh, a shin and a long hock (cats stand on their
 *     toes, so the "heel" is the joint high up at the back of the leg),
 *   - front legs whose elbows point backwards,
 *   - a tail of 16 segments that follows through and swings.
 *
 * Every frame we work out where the joints are and draw a body round them.
 * Legs are placed by inverse kinematics: we decide where each paw is, and the
 * leg bends to reach it. That is what keeps a planted paw still on the
 * ground while the body moves over it, the way a real cat walks, instead of
 * the paws sliding.
 *
 * Walking uses a cat's own gait: the feet land one at a time in the order
 * left hind, left fore, right hind, right fore, each about a quarter of a
 * stride apart. A paw stays on the ground for about 60% of the stride and
 * swings forward low for the rest, the front paw curling as it goes.
 *
 * All lengths are in units of L, the distance from the hips to the
 * shoulders, so the cat is drawn at any size. Positions are "cat space":
 * x forward from the cat's middle, y up from the ground. The cat faces
 * right in cat space and is mirrored when it faces left.
 *
 * The cat has no idea about the page. The caller says where to walk and
 * which posture to take (see `walkTo`, `pose`, `slowBlink`), calls `update` and
 * `draw` every frame, and decides what the cat does next.
 */

interface V { x: number; y: number }
const vec = (x: number, y: number): V => ({ x, y });
const add = (a: V, b: V): V => vec(a.x + b.x, a.y + b.y);
const sub = (a: V, b: V): V => vec(a.x - b.x, a.y - b.y);
const mul = (a: V, k: number): V => vec(a.x * k, a.y * k);
const len = (a: V): number => Math.hypot(a.x, a.y);
const norm = (a: V): V => {
  const l = len(a) || 1;
  return vec(a.x / l, a.y / l);
};
const perp = (a: V): V => vec(-a.y, a.x);
const fromAngle = (a: number, l = 1): V => vec(Math.cos(a) * l, Math.sin(a) * l);
const rot = (a: V, ang: number): V => vec(a.x * Math.cos(ang) - a.y * Math.sin(ang), a.x * Math.sin(ang) + a.y * Math.cos(ang));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: V, b: V, t: number): V => vec(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};
const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));
/** Move `current` towards `target`, framerate independent. Higher rate is quicker. */
const damp = (current: number, target: number, rate: number, dt: number) => target + (current - target) * Math.exp(-rate * dt);
const deg = (d: number) => (d * Math.PI) / 180;
const frac = (x: number) => x - Math.floor(x);

// ── Proportions (units of L) ───────────────────────────────────────────
const HIND = { femur: 0.36, tibia: 0.39, hock: 0.25, toe: 0.1 };
const FORE = { humerus: 0.31, radius: 0.35, carpus: 0.09, toe: 0.08 };
const NECK = 0.2;
const HEAD_SCALE = 1.12;
const TAIL_SEGMENTS = 16;
const TAIL_SEG = 0.066;

// ── Gait ───────────────────────────────────────────────────────────────
/** Length of one full stride, in L. */
const STRIDE = 1.15;
/** Share of a stride each paw spends on the ground. */
const DUTY = 0.62;
/** A comfortable walking speed, in L a second. */
export const WALK_SPEED = 1.4;
const ACCEL = 1.1;

// ── Postures ───────────────────────────────────────────────────────────
const KEYS = [
  'hipX', 'hipY', 'shX', 'shY', 'arch',
  'neck', 'head',
  'tailBase', 'tailCurl', 'tailSway', 'tailRate',
  'hindX', 'hindAng', 'frontX', 'frontAng',
  'eyes', 'ears', 'slide', 'wrap', 'yaw',
] as const;
type Key = (typeof KEYS)[number];
export type Posture = Record<Key, number>;

/**
 * hipX/hipY, shX/shY: the middle of the pelvis and of the chest.
 * arch:      how far the back bows up between them.
 * neck:      the neck's angle (0 points forward, 90 degrees straight up).
 * head:      the head's pitch (negative: nose down).
 * tailBase:  the angle the tail leaves the body at (90 up, 180 straight back).
 * tailCurl:  how much the tail turns along its length, most at the tip.
 * tailSway:  how far it swings; tailRate: how often.
 * hindX, frontX:     where the paws are when it is not walking.
 * hindAng, frontAng: the angle of the hock and of the wrist to the ground.
 * eyes:  1 open, 0 shut. ears: 0 up, 1 flat back.
 * slide: 1 when lying down: paws slide into place instead of stepping.
 * wrap:  1 when the tail is wrapped round the near side, in front of the body.
 * yaw:   0 head side on, 1 looking straight at the viewer.
 */
const P: Record<string, Posture> = {
  stand: {
    hipX: -0.5, hipY: 0.84, shX: 0.48, shY: 0.82, arch: 0.04,
    neck: deg(48), head: deg(-10),
    tailBase: deg(98), tailCurl: deg(-7), tailSway: deg(5), tailRate: 0.45,
    hindX: -0.47, hindAng: deg(62), frontX: 0.5, frontAng: deg(80),
    eyes: 1, ears: 0, slide: 0, wrap: 0, yaw: 0,
  },
  walk: {
    hipX: -0.5, hipY: 0.83, shX: 0.48, shY: 0.79, arch: 0.03,
    neck: deg(30), head: deg(-4),
    tailBase: deg(102), tailCurl: deg(-8), tailSway: deg(4), tailRate: 0.6,
    hindX: -0.47, hindAng: deg(62), frontX: 0.5, frontAng: deg(80),
    eyes: 1, ears: 0, slide: 0, wrap: 0, yaw: 0,
  },
  sit: {
    hipX: -0.3, hipY: 0.25, shX: 0.27, shY: 0.83, arch: 0.05,
    neck: deg(72), head: deg(-8),
    tailBase: deg(284), tailCurl: deg(4.2), tailSway: deg(2), tailRate: 0.35,
    hindX: -0.02, hindAng: deg(5), frontX: 0.36, frontAng: deg(86),
    eyes: 1, ears: 0, slide: 0, wrap: 1, yaw: 0,
  },
  lie: {
    hipX: -0.46, hipY: 0.36, shX: 0.4, shY: 0.42, arch: 0.08,
    neck: deg(55), head: deg(-8),
    tailBase: deg(196), tailCurl: deg(10), tailSway: deg(2), tailRate: 0.3,
    hindX: -0.12, hindAng: deg(3), frontX: 0.8, frontAng: deg(4),
    eyes: 1, ears: 0, slide: 1, wrap: 0, yaw: 0,
  },
  curl: {
    hipX: -0.3, hipY: 0.26, shX: 0.24, shY: 0.25, arch: 0.17,
    neck: deg(-14), head: deg(-4),
    tailBase: deg(292), tailCurl: deg(4), tailSway: deg(0.5), tailRate: 0.2,
    hindX: 0.12, hindAng: deg(2), frontX: 0.48, frontAng: deg(2),
    eyes: 0, ears: 0.25, slide: 1, wrap: 1, yaw: 0,
  },
  stretchFront: {
    hipX: -0.52, hipY: 0.86, shX: 0.32, shY: 0.4, arch: -0.1,
    neck: deg(22), head: deg(14),
    tailBase: deg(108), tailCurl: deg(-5), tailSway: deg(2), tailRate: 0.4,
    hindX: -0.5, hindAng: deg(64), frontX: 1.02, frontAng: deg(4),
    eyes: 0.2, ears: 0.35, slide: 0, wrap: 0, yaw: 0,
  },
  stretchBack: {
    hipX: -0.44, hipY: 0.58, shX: 0.52, shY: 0.86, arch: -0.04,
    neck: deg(42), head: deg(-4),
    tailBase: deg(150), tailCurl: deg(-3), tailSway: deg(2), tailRate: 0.4,
    hindX: -0.95, hindAng: deg(12), frontX: 0.55, frontAng: deg(84),
    eyes: 0.45, ears: 0.1, slide: 0, wrap: 0, yaw: 0,
  },
  rubLow: {
    hipX: -0.5, hipY: 0.83, shX: 0.52, shY: 0.76, arch: 0.04,
    neck: deg(18), head: deg(32),
    tailBase: deg(92), tailCurl: deg(-9), tailSway: deg(8), tailRate: 1.3,
    hindX: -0.47, hindAng: deg(62), frontX: 0.5, frontAng: deg(80),
    eyes: 0.1, ears: 0.18, slide: 0, wrap: 0, yaw: 0,
  },
  rubHigh: {
    hipX: -0.48, hipY: 0.84, shX: 0.5, shY: 0.83, arch: 0.05,
    neck: deg(64), head: deg(-22),
    tailBase: deg(94), tailCurl: deg(-9), tailSway: deg(8), tailRate: 1.3,
    hindX: -0.47, hindAng: deg(62), frontX: 0.5, frontAng: deg(80),
    eyes: 0.12, ears: 0.2, slide: 0, wrap: 0, yaw: 0,
  },
  lookUp: {
    hipX: -0.3, hipY: 0.25, shX: 0.27, shY: 0.83, arch: 0.05,
    neck: deg(82), head: deg(24),
    tailBase: deg(284), tailCurl: deg(4.2), tailSway: deg(3), tailRate: 0.5,
    hindX: -0.02, hindAng: deg(5), frontX: 0.36, frontAng: deg(86),
    eyes: 1, ears: 0, slide: 0, wrap: 1, yaw: 0,
  },
};
P.watch = { ...P.sit!, neck: deg(76), head: deg(-4), yaw: 0.95, tailSway: deg(3), tailRate: 0.4 };
P.lieWatch = { ...P.lie!, neck: deg(62), head: deg(-2), yaw: 0.9 };
P.standWatch = { ...P.stand!, neck: deg(58), head: deg(-6), yaw: 0.9, tailSway: deg(6), tailRate: 0.5 };
export type PostureName = keyof typeof P;

interface Leg {
  hind: boolean;
  near: boolean;
  /** Where in the stride this leg is, from 0 to 1. */
  offset: number;
  foot: V;
  ang: number;
  swinging: boolean;
  /** A step taken when not walking: from where, to where, how far through. */
  step: { from: V; fromAng: number; t: number; dur: number; lift: number } | null;
  swingFrom: V;
  swingFromAng: number;
}

interface Particle { kind: 'z' | 'heart'; x: number; y: number; age: number; life: number; drift: number }

type Waiter = { at: number; resolve: () => void };

// ── Colours ────────────────────────────────────────────────────────────
const COAT_TOP = '#3a3940';
const COAT = '#2a2930';
const COAT_FAR = '#1b1a1f';
const EAR_INNER = '#5a4549';
const EYE = '#e0a82e';
const EYE_DEEP = '#b9801a';
const NOSE = '#4a3a3e';

export class CatSim {
  /** Where the cat is on the screen, in pixels: its middle, on the ground. */
  x = 0;
  /** 1 facing right, -1 facing left. */
  dir: 1 | -1 = 1;
  /** Pixels per L. */
  unit = 60;

  private time = 0;
  private speed = 0; // L per second
  private goal: number | null = null;
  private maxSpeed = WALK_SPEED;
  private arrive: (() => void) | null = null;
  private gait = 0;
  private posture: Posture = { ...P.stand! };
  private tween: { from: Posture; to: Posture; t: number; dur: number } | null = null;
  private waiters: Waiter[] = [];
  private legs: Leg[];
  private tail: number[] = [];
  private tailPts: V[] = [];
  private blink = 1;
  private earTwitchAt = 5;
  private earTwitch = 0;
  private breath = 0;
  private lookOffset = { neck: 0, head: 0 };
  private lookTarget = { neck: 0, head: 0 };
  private lookAt = 3;
  private tipFlickAt = 4;
  private tipFlick = 0;
  private particles: Particle[] = [];
  private lastAcc = 0;

  constructor() {
    this.legs = [
      // Lateral-sequence walk: left hind, left fore, right hind, right fore.
      this.makeLeg(true, true, 0),
      this.makeLeg(false, true, 0.25),
      this.makeLeg(true, false, 0.5),
      this.makeLeg(false, false, 0.75),
    ];
    for (let i = 0; i < TAIL_SEGMENTS; i++) this.tail.push(this.posture.tailBase + this.posture.tailCurl * i * 0.5);
  }

  private makeLeg(hind: boolean, near: boolean, offset: number): Leg {
    const foot = vec(this.footTargetX(hind, near), 0);
    const ang = hind ? this.posture.hindAng : this.posture.frontAng;
    return { hind, near, offset, foot, ang, swinging: false, step: null, swingFrom: foot, swingFromAng: ang };
  }

  // ── Commands ─────────────────────────────────────────────────────────

  /** Put the cat somewhere straight away, standing. */
  place(x: number, dir: 1 | -1, posture: PostureName = 'stand') {
    this.x = x;
    this.dir = dir;
    this.posture = { ...P[posture]! };
    this.tween = null;
    this.speed = 0;
    this.goal = null;
    for (const leg of this.legs) {
      leg.foot = vec(this.footTargetX(leg.hind, leg.near), 0);
      leg.ang = leg.hind ? this.posture.hindAng : this.posture.frontAng;
      leg.step = null;
      leg.swinging = false;
    }
    this.tail = this.tail.map((_, i) => this.posture.tailBase + this.posture.tailCurl * i * 0.5);
    this.particles = [];
  }

  /** Walk to a point (pixels) and stop there. */
  walkTo(x: number, speed = WALK_SPEED): Promise<void> {
    this.arrive?.();
    this.goal = x;
    this.maxSpeed = speed;
    if (!this.tween || this.tween.to !== P.walk) this.pose('walk', 0.5);
    return new Promise((resolve) => (this.arrive = resolve));
  }

  /** Take up a posture over `seconds`. */
  pose(name: PostureName, seconds: number): Promise<void> {
    this.tween = { from: { ...this.posture }, to: P[name]!, t: 0, dur: Math.max(0.01, seconds) };
    return this.wait(seconds);
  }

  wait(seconds: number): Promise<void> {
    return new Promise((resolve) => this.waiters.push({ at: this.time + seconds, resolve }));
  }

  /** Stop whatever it is doing: everything waiting on it carries on now. */
  abort() {
    const waiting = [...this.waiters.map((w) => w.resolve), this.arrive, this.slowBlinkTween?.resolve];
    this.waiters = [];
    this.arrive = null;
    this.goal = null;
    this.slowBlinkTween = null;
    this.slowBlinkOpen = 1;
    this.particles = [];
    waiting.forEach((r) => r?.());
  }

  /** Close the eyes slowly and open them again: a cat's friendly greeting. */
  async slowBlink() {
    const steps = [[0.55, 0], [0.5, 0], [0.75, 1]] as const;
    for (const [seconds, to] of steps) {
      const from = this.slowBlinkOpen;
      const start = this.time;
      await new Promise<void>((resolve) => {
        this.slowBlinkTween = { from, to, start, seconds, resolve };
      });
    }
  }

  /** A few z's, or a heart, float up from its head. */
  emit(kind: Particle['kind']) {
    const head = this.headCentre();
    this.particles.push({ kind, x: head.x + 0.1, y: head.y + 0.25, age: 0, life: kind === 'z' ? 3.2 : 2.4, drift: (Math.random() - 0.3) * 0.3 });
  }

  /** Where each paw is in pixels, and whether it is planted: for tests. */
  feet() {
    return this.legs.map((l) => ({ x: this.x + l.foot.x * this.unit * this.dir, y: l.foot.y, planted: !l.swinging && !l.step && l.foot.y < 0.002, hind: l.hind, near: l.near }));
  }

  get moving() {
    return this.goal !== null || Math.abs(this.speed) > 0.001;
  }

  /** The front of its nose, in pixels from its middle, facing right. */
  get noseReach() {
    return 0.98 * this.unit;
  }

  /** The cat's outline, in pixels, for clearing only what was drawn. */
  bounds() {
    const u = this.unit;
    return { left: this.x - 2.2 * u, right: this.x + 2.2 * u, top: -2.6 * u, bottom: 0.3 * u };
  }

  // ── Simulation ───────────────────────────────────────────────────────

  update(dt: number) {
    dt = Math.min(dt, 1 / 20);
    this.time += dt;

    // Posture tween.
    if (this.tween) {
      this.tween.t += dt;
      const k = easeInOut(this.tween.t / this.tween.dur);
      for (const key of KEYS) this.posture[key] = lerp(this.tween.from[key], this.tween.to[key], k);
      if (this.tween.t >= this.tween.dur) this.tween = null;
    }

    // Walking: speed up, cruise, and slow down to stop exactly on the goal.
    let dxBody = 0;
    if (this.goal !== null) {
      const dist = (this.goal - this.x) / this.unit; // L, signed
      const ahead = dist * this.dir;
      if (ahead < -0.02) {
        // The goal is behind it: it only walks forwards, so stop.
        this.goal = null;
      } else {
        const stopSpeed = Math.sqrt(2 * ACCEL * Math.max(0, ahead));
        const want = Math.min(this.maxSpeed, stopSpeed);
        const before = this.speed;
        this.speed = want > this.speed ? Math.min(want, this.speed + ACCEL * dt) : want;
        this.lastAcc = (this.speed - before) / dt;
        dxBody = Math.min(this.speed * dt, Math.max(0, ahead));
        this.x += dxBody * this.dir * this.unit;
        if (ahead - dxBody < 0.004 && this.speed < 0.25) {
          this.x = this.goal;
          this.goal = null;
          this.speed = 0;
          this.pose('stand', 0.6);
          const done = this.arrive;
          this.arrive = null;
          // Let the paws settle before saying we have arrived.
          this.wait(0.35).then(() => done?.());
        }
      }
    } else {
      this.speed = 0;
      this.lastAcc = 0;
    }
    const walking = this.speed > 0.02;
    if (walking) this.gait += (this.speed / STRIDE) * dt;

    this.updateLegs(dt, walking, dxBody);
    this.updateLife(dt, walking);
    this.updateTail(dt, walking);

    for (const p of this.particles) {
      p.age += dt;
      p.y += dt * 0.32;
      p.x += dt * p.drift;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);

    // Wake up anyone waiting.
    const due = this.waiters.filter((w) => w.at <= this.time);
    if (due.length) {
      this.waiters = this.waiters.filter((w) => w.at > this.time);
      due.forEach((w) => w.resolve());
    }
  }

  private footTargetX(hind: boolean, near: boolean) {
    const p = this.posture;
    // The far legs stand a little apart from the near ones, so both show.
    return hind ? p.hindX + (near ? 0 : 0.07) : p.frontX + (near ? 0 : -0.06);
  }

  private legRootX(hind: boolean) {
    return hind ? this.posture.hipX + 0.03 : this.posture.shX - 0.02;
  }

  private updateLegs(dt: number, walking: boolean, dxBody: number) {
    const p = this.posture;
    const reach = (STRIDE * DUTY) / 2;
    const anySwinging = () => this.legs.some((l) => l.step || l.swinging);

    for (const leg of this.legs) {
      const standAng = leg.hind ? p.hindAng : p.frontAng;
      if (walking) {
        leg.step = null;
        const phase = frac(this.gait - leg.offset);
        if (phase < DUTY) {
          // On the ground: the paw stays where it is while the body moves on.
          // As the leg goes back the heel lifts, and at the end of the step
          // the paw peels off the ground toes last.
          if (leg.swinging) leg.swinging = false;
          leg.foot = vec(leg.foot.x - dxBody, 0);
          const k = phase / DUTY;
          const touch = standAng - deg(leg.hind ? 8 : 6);
          const lift = standAng + deg(leg.hind ? 34 : 38);
          leg.ang = lerp(touch, lift, Math.pow(k, 1.6));
        } else {
          const s = (phase - DUTY) / (1 - DUTY);
          if (!leg.swinging) {
            leg.swinging = true;
            leg.swingFrom = { ...leg.foot };
            leg.swingFromAng = leg.ang;
          }
          leg.swingFrom = vec(leg.swingFrom.x - dxBody, leg.swingFrom.y);
          // Land ahead of the shoulder or hip, where the body will be.
          // Hind paws land under the hip, a little ahead of it: they finish
          // well behind it. Front paws land ahead of the shoulder.
          // Aim at the spot on the floor where the paw will land: where the
          // body will be then, not where it is now. Both ends of the swing
          // are then still on the floor, so the paw neither scuffs as it
          // leaves nor skates as it lands.
          const landThen = this.legRootX(leg.hind) + reach + (leg.hind ? 0.1 : 0.02) + (leg.near ? 0 : leg.hind ? 0.04 : -0.03);
          const land = landThen + (1 - s) * (1 - DUTY) * STRIDE;
          const e = easeInOut(s);
          // Lift quickly, travel, then lower gently onto the paw.
          const lift = (leg.hind ? 0.11 : 0.14) * Math.sin(Math.PI * Math.pow(s, 0.75));
          leg.foot = vec(lerp(leg.swingFrom.x, land, e), lerp(leg.swingFrom.y, 0, e) + lift);
          // The front paw curls back as it lifts, then reaches out flat to
          // land. The hock folds up and swings through.
          const lastAng = standAng + deg(leg.hind ? 34 : 38);
          const touch = standAng - deg(leg.hind ? 8 : 6);
          const flex = leg.hind ? deg(30) : deg(75);
          const curl = Math.sin(Math.PI * Math.min(1, s * 1.25));
          leg.ang = lerp(lastAng, touch, smooth(s)) + flex * curl * (1 - s * 0.3);
        }
        continue;
      }

      // Not walking.
      leg.swinging = false;
      const target = vec(this.footTargetX(leg.hind, leg.near), 0);
      if (leg.step) {
        leg.step.t += dt;
        const s = leg.step.t / leg.step.dur;
        const e = easeInOut(s);
        leg.foot = vec(lerp(leg.step.from.x, target.x, e), leg.step.lift * Math.sin(Math.PI * clamp(s, 0, 1)));
        const flex = leg.hind ? deg(16) : deg(45);
        leg.ang = lerp(leg.step.fromAng, standAng, e) + flex * Math.sin(Math.PI * clamp(s, 0, 1));
        if (s >= 1) {
          leg.step = null;
          leg.foot = target;
        }
      } else if (p.slide > 0.5) {
        // Lying down: paws slide into place.
        leg.foot = vec(damp(leg.foot.x, target.x, 3, dt), damp(leg.foot.y, 0, 8, dt));
        leg.ang = damp(leg.ang, standAng, 4, dt);
      } else {
        leg.foot = vec(leg.foot.x, damp(leg.foot.y, 0, 14, dt));
        leg.ang = damp(leg.ang, standAng, 6, dt);
      }
    }

    // Shuffle a paw into place, one at a time, when one is out of position.
    if (!walking && p.slide <= 0.5 && !anySwinging()) {
      let worst: Leg | null = null;
      let worstErr = 0.09;
      for (const leg of this.legs) {
        const err = Math.abs(leg.foot.x - this.footTargetX(leg.hind, leg.near));
        if (err > worstErr) {
          worst = leg;
          worstErr = err;
        }
      }
      if (worst) {
        worst.step = {
          from: { ...worst.foot },
          fromAng: worst.ang,
          t: 0,
          dur: 0.22 + 0.18 * Math.min(1, worstErr),
          lift: 0.05 + 0.05 * Math.min(1, worstErr),
        };
      }
    }
  }

  private updateLife(dt: number, walking: boolean) {
    const asleep = this.posture.eyes < 0.05;
    // Breathing: quicker and shallower awake, slow and deep asleep.
    this.breath += dt * (asleep ? 0.33 : 0.45) * Math.PI * 2;

    // Blinking: a blink lasts 0.18 s, every 2.5 to 7 s.
    if (this.time > this.nextBlink) {
      this.blinkStart = this.time;
      this.nextBlink = this.time + 2.5 + Math.random() * 4.5;
    }
    const blinkStart = this.blinkStart;
    const bt = (this.time - blinkStart) / 0.18;
    this.blink = bt >= 0 && bt < 1 ? Math.abs(Math.cos(Math.PI * bt)) ** 0.6 : 1;

    if (this.slowBlinkTween) {
      const tw = this.slowBlinkTween;
      const k = clamp((this.time - tw.start) / tw.seconds, 0, 1);
      this.slowBlinkOpen = lerp(tw.from, tw.to, easeInOut(k));
      if (k >= 1) {
        this.slowBlinkTween = null;
        tw.resolve();
      }
    }

    // An ear flicks now and then.
    if (this.time > this.earTwitchAt) {
      this.earTwitchAt = this.time + 3 + Math.random() * 8;
      this.earTwitch = 1;
    }
    this.earTwitch = Math.max(0, this.earTwitch - dt * 4);

    // Looking about when still and awake.
    if (!walking && !asleep && this.time > this.lookAt) {
      this.lookAt = this.time + 1.5 + Math.random() * 3.5;
      this.lookTarget = { neck: (Math.random() - 0.5) * deg(14), head: (Math.random() - 0.45) * deg(22) };
    }
    if (walking || asleep) this.lookTarget = { neck: 0, head: 0 };
    this.lookOffset.neck = damp(this.lookOffset.neck, this.lookTarget.neck, 3.5, dt);
    this.lookOffset.head = damp(this.lookOffset.head, this.lookTarget.head, 4.5, dt);

    // The tip of the tail flicks when sitting or lying awake.
    if (!walking && !asleep && this.time > this.tipFlickAt) {
      this.tipFlickAt = this.time + 2 + Math.random() * 4;
      this.tipFlick = 1;
    }
    this.tipFlick = Math.max(0, this.tipFlick - dt * 1.6);
  }

  private slowBlinkOpen = 1;
  private slowBlinkTween: { from: number; to: number; start: number; seconds: number; resolve: () => void } | null = null;
  private blinkStart = -10;
  private nextBlink = 2;

  private updateTail(dt: number, walking: boolean) {
    const p = this.posture;
    const n = TAIL_SEGMENTS;
    let prevTarget = 0;
    const flick = Math.sin(this.tipFlick * Math.PI * 3) * this.tipFlick * deg(40);
    // Speeding up throws the tail back a little; slowing down swings it forward.
    const inertia = clamp(-this.lastAcc * 0.08, -0.25, 0.25);
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const curl = p.tailCurl * (0.25 + 2.2 * f * f);
      const sway = p.tailSway * Math.sin(this.time * Math.PI * 2 * p.tailRate - i * 0.34) * (0.35 + f);
      const target = (i === 0 ? p.tailBase : prevTarget + curl) + (i === 0 ? 0 : sway * 0.25) + (f > 0.7 ? flick * (f - 0.7) * 3 : 0) + inertia * f;
      prevTarget = i === 0 ? p.tailBase : prevTarget + curl;
      const rate = 16 - 11 * f + (walking ? 2 : 0);
      this.tail[i] = damp(this.tail[i]!, target + (i === 0 ? sway * 0.4 : 0), rate, dt);
    }
  }

  // ── Skeleton ─────────────────────────────────────────────────────────

  private skeleton() {
    const p = this.posture;
    const g = this.gait * Math.PI * 2;
    const walking = this.speed > 0.02;
    const bob = walking ? Math.min(1, this.speed / WALK_SPEED) : 0;
    const breathe = Math.sin(this.breath);
    const hip = vec(p.hipX, p.hipY + bob * 0.016 * Math.sin(g * 2) + breathe * 0.004);
    const sh = vec(p.shX, p.shY + bob * 0.014 * Math.sin(g * 2 + 1.6) + breathe * 0.006);
    const spineDir = norm(sub(sh, hip));
    const up = perp(spineDir);
    const mid = mul(add(hip, sh), 0.5);
    const ctrl = add(mid, mul(up, p.arch * 2));
    const spine = (u: number) => add(add(mul(hip, (1 - u) * (1 - u)), mul(ctrl, 2 * u * (1 - u))), mul(sh, u * u));
    const tangent = (u: number) => norm(add(mul(sub(ctrl, hip), 2 * (1 - u)), mul(sub(sh, ctrl), 2 * u)));
    const hipJoint = add(hip, rot(vec(0.03, -0.07), Math.atan2(spineDir.y, spineDir.x)));
    const shJoint = add(sh, rot(vec(-0.03, -0.13), Math.atan2(spineDir.y, spineDir.x)));
    // The neck leaves the top of the chest.
    const t1 = tangent(1);
    const n1 = perp(t1);
    const neckBase = add(add(sh, mul(t1, 0.02)), mul(n1, 0.05));
    const headBob = walking ? 0.006 * Math.sin(g * 2 + 0.6) * bob : 0;
    const neckAng = p.neck + this.lookOffset.neck + (walking ? deg(2.5) * Math.sin(g * 2) * bob : 0);
    const head = add(add(neckBase, fromAngle(neckAng, NECK)), vec(0, headBob));
    const headAng = p.head + this.lookOffset.head;
    return { hip, sh, spine, tangent, hipJoint, shJoint, neckBase, head, headAng, breathe, walking, g };
  }

  private headCentre() {
    return this.skeleton().head;
  }

  /** Two-bone inverse kinematics: where the middle joint goes. */
  private ik(root: V, target: V, a: number, b: number, bendForward: boolean): { mid: V; end: V } {
    let d = len(sub(target, root));
    const maxD = a + b - 0.001;
    const minD = Math.abs(a - b) + 0.001;
    d = clamp(d, minD, maxD);
    const dir = norm(sub(target, root));
    const cos = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const ang = Math.acos(cos);
    const base = Math.atan2(dir.y, dir.x);
    // Pointing down, a positive turn moves the joint forward (+x).
    let mid = add(root, fromAngle(base + (bendForward ? ang : -ang), a));
    // Lying down, a folded elbow or knee rests on the floor.
    if (mid.y < 0.03) mid = vec(mid.x, 0.03);
    const end = add(root, mul(dir, d));
    return { mid, end };
  }

  private legJoints(leg: Leg, root: V) {
    const foot = leg.foot;
    if (leg.hind) {
      // Paw on the ground, hock running up and back from it.
      const hock = add(foot, vec(-Math.cos(leg.ang) * HIND.hock, Math.sin(leg.ang) * HIND.hock));
      const { mid: knee, end } = this.ik(root, hock, HIND.femur, HIND.tibia, true);
      const pawTip = add(foot, vec(HIND.toe, 0));
      return { root, knee, ankle: end, foot: end === hock ? foot : add(foot, sub(end, hock)), pawTip };
    }
    const wrist = add(foot, vec(-Math.cos(leg.ang) * FORE.carpus, Math.sin(leg.ang) * FORE.carpus));
    const { mid: elbow, end } = this.ik(root, wrist, FORE.humerus, FORE.radius, false);
    const pawTip = add(foot, vec(FORE.toe, 0));
    return { root, knee: elbow, ankle: end, foot: end === wrist ? foot : add(foot, sub(end, wrist)), pawTip };
  }

  // ── Drawing ──────────────────────────────────────────────────────────

  /**
   * Draw the cat. `groundY` is the y in pixels of the surface it walks on.
   */
  draw(ctx: CanvasRenderingContext2D, groundY: number) {
    const u = this.unit;
    const sk = this.skeleton();
    const S = (p: V): [number, number] => [this.x + p.x * u * this.dir, groundY - p.y * u];

    const fill = (pts: V[], colour: string | CanvasGradient, closed = true) => {
      if (pts.length < 3) return;
      ctx.beginPath();
      smoothPath(ctx, pts.map(S), closed);
      ctx.fillStyle = colour;
      ctx.fill();
    };

    // Soft shadow on the ground.
    {
      const cx = (sk.hip.x + sk.sh.x) / 2;
      const w = Math.abs(sk.sh.x - sk.hip.x) / 2 + 0.55;
      const low = 1 - clamp((Math.min(sk.hip.y, sk.sh.y) - 0.2) / 0.7, 0, 1);
      const [px, py] = S(vec(cx, 0));
      const grad = ctx.createRadialGradient(px, py, 0, px, py, w * u);
      grad.addColorStop(0, `rgba(30, 25, 20, ${0.2 + low * 0.08})`);
      grad.addColorStop(1, 'rgba(30, 25, 20, 0)');
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, 0.12);
      ctx.translate(-px, -py);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, w * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const legs = this.legs.map((leg) => ({ leg, j: this.legJoints(leg, leg.hind ? sk.hipJoint : sk.shJoint) }));
    const farOffset = vec(0.0, 0.0);

    // Far legs, darker, behind the body.
    for (const { leg, j } of legs) {
      if (leg.near) continue;
      this.drawLeg(fill, leg, j, COAT_FAR, farOffset, true);
    }

    // Tail, behind the body unless it is wrapped round the front.
    this.buildTail(sk);
    const wrapped = this.posture.wrap > 0.5;
    if (!wrapped) fill(this.tailOutline(), COAT);

    // Body.
    const [, topY] = S(vec(0, Math.max(sk.hip.y, sk.sh.y) + 0.25));
    const [, botY] = S(vec(0, Math.min(sk.hip.y, sk.sh.y) - 0.25));
    const coat = ctx.createLinearGradient(0, topY, 0, botY);
    coat.addColorStop(0, COAT_TOP);
    coat.addColorStop(0.55, COAT);
    coat.addColorStop(1, '#232228');
    fill(this.torsoOutline(sk, legs), coat);

    // A rounded breast hides where the neck, chest and shoulder meet.
    {
      const t1 = sk.tangent(1);
      const n1 = perp(t1);
      const c = add(add(sk.sh, mul(t1, 0.05)), mul(n1, -0.06));
      fill(ellipse(c, 0.17, 0.19, Math.atan2(t1.y, t1.x)), coat);
    }

    // Neck.
    fill(capsule(sk.neckBase, 0.17, sk.head, 0.14), coat);

    // Near legs, over the body.
    for (const { leg, j } of legs) {
      if (!leg.near) continue;
      this.drawLeg(fill, leg, j, coat, vec(0, 0), false);
    }

    // Head.
    this.drawHead(ctx, fill, S, sk.head, sk.headAng, coat);
    if (wrapped) {
      // On a black cat the tail would vanish against the body: a faint sheen
      // along its edge shows where it lies, the way light catches fur.
      fill(this.tailOutline(), coat);
      ctx.beginPath();
      smoothPath(ctx, this.tailOutline().map(S), true);
      ctx.strokeStyle = 'rgba(92, 90, 102, 0.55)';
      ctx.lineWidth = Math.max(1, u * 0.012);
      ctx.stroke();
    }

    // Floating z's and hearts.
    for (const p of this.particles) {
      const t = p.age / p.life;
      const alpha = t < 0.15 ? t / 0.15 : 1 - Math.max(0, (t - 0.5) / 0.5);
      const [px, py] = S(vec(p.x, p.y));
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      if (p.kind === 'z') {
        ctx.fillStyle = '#6b7690';
        ctx.font = `700 ${Math.round(u * (0.22 + t * 0.12))}px Georgia, serif`;
        ctx.fillText('z', px, py);
      } else {
        ctx.fillStyle = '#e0607a';
        heart(ctx, px, py, u * (0.13 + t * 0.05));
      }
      ctx.restore();
    }
  }

  /** The skeleton as lines and dots, for checking the movement. */
  drawSkeleton(ctx: CanvasRenderingContext2D, groundY: number) {
    const u = this.unit;
    const sk = this.skeleton();
    const S = (p: V): [number, number] => [this.x + p.x * u * this.dir, groundY - p.y * u];
    const line = (pts: V[], colour: string, w = 2) => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(...S(p)) : ctx.moveTo(...S(p))));
      ctx.strokeStyle = colour;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    const dot = (p: V, colour: string, r = 3) => {
      ctx.beginPath();
      ctx.arc(...S(p), r, 0, Math.PI * 2);
      ctx.fillStyle = colour;
      ctx.fill();
    };
    ctx.save();
    const spine: V[] = [];
    for (let i = 0; i <= 10; i++) spine.push(sk.spine(i / 10));
    line(spine, '#0a7', 3);
    line([sk.neckBase, sk.head], '#0a7', 3);
    line([sk.head, add(sk.head, fromAngle(sk.headAng, 0.2))], '#0a7', 3);
    line(this.tailPts, '#a70', 2);
    for (const leg of this.legs) {
      const j = this.legJoints(leg, leg.hind ? sk.hipJoint : sk.shJoint);
      const c = leg.near ? '#e33' : '#36e';
      line([j.root, j.knee, j.ankle, j.foot, j.pawTip], c, 2);
      [j.root, j.knee, j.ankle, j.foot].forEach((p) => dot(p, c));
      if (!leg.swinging && !leg.step && leg.foot.y < 0.01) dot(leg.foot, '#000', 5);
    }
    ctx.restore();
  }

  private drawLeg(
    fill: (pts: V[], c: string | CanvasGradient) => void,
    leg: Leg,
    j: { root: V; knee: V; ankle: V; foot: V; pawTip: V },
    colour: string | CanvasGradient,
    off: V,
    far: boolean,
  ) {
    const o = (p: V) => add(p, off);
    if (leg.hind) {
      // The thigh is a big muscle that runs into the haunch.
      fill(capsule(o(j.root), far ? 0.15 : 0.2, o(j.knee), 0.09), colour);
      fill(capsule(o(j.knee), 0.08, o(j.ankle), 0.05), colour);
      fill(capsule(o(j.ankle), 0.05, o(j.foot), 0.046), colour);
      fill(ellipse(add(o(j.foot), vec(0.045, 0.024)), 0.075, 0.04, 0), colour);
    } else {
      fill(capsule(o(j.root), far ? 0.11 : 0.13, o(j.knee), 0.085), colour);
      fill(capsule(o(j.knee), 0.075, o(j.ankle), 0.054), colour);
      fill(capsule(o(j.ankle), 0.052, o(j.foot), 0.047), colour);
      fill(ellipse(add(o(j.foot), vec(0.035, 0.026)), 0.07, 0.04, 0), colour);
    }
  }

  private torsoOutline(sk: ReturnType<CatSim['skeleton']>, legs: Array<{ leg: Leg }>): V[] {
    const breath = 1 + sk.breathe * (this.posture.eyes < 0.05 ? 0.03 : 0.015);
    // The shoulder blade rises as the near front leg pushes back.
    const nearFront = legs.find((l) => !l.leg.hind && l.leg.near)!.leg;
    const blade = clamp((this.posture.shX - nearFront.foot.x) * 0.35 + 0.02, 0, 0.05) * (sk.walking ? 1 : 0.5);
    const table = (pts: Array<[number, number]>, u: number) => {
      for (let i = 1; i < pts.length; i++) {
        const [u0, v0] = pts[i - 1]!;
        const [u1, v1] = pts[i]!;
        if (u <= u1) return lerp(v0, v1, smooth((u - u0) / (u1 - u0)));
      }
      return pts[pts.length - 1]![1];
    };
    const upper = (u: number) => table([[0, 0.15], [0.3, 0.12], [0.66, 0.115], [0.86, 0.13 + blade], [1, 0.13]], u);
    const lower = (u: number) => table([[0, 0.27], [0.18, 0.345], [0.45, 0.335], [0.76, 0.4], [1, 0.35]], u) * breath;
    const N = 10;
    const top: V[] = [];
    const bottom: V[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const c = sk.spine(u);
      const n = perp(sk.tangent(u));
      top.push(add(c, mul(n, upper(u))));
      bottom.push(sub(c, mul(n, lower(u))));
    }
    const cap = (u: number, back: boolean, r: number, rTop: number, rBot: number) => {
      const c = sk.spine(u);
      const t = sk.tangent(u);
      const n = perp(t);
      const pts: V[] = [];
      for (let k = 1; k < 6; k++) {
        const a = (k / 6) * Math.PI; // from the top round to the bottom
        const along = Math.sin(a) * r * (back ? -1 : 1);
        const across = Math.cos(a) * (a < Math.PI / 2 ? rTop : rBot);
        pts.push(add(add(c, mul(t, along)), mul(n, back ? across : -across)));
      }
      return back ? pts : pts.reverse();
    };
    // Round the outline: chest to rump along the top, round the rump,
    // back along the belly, round the chest.
    const rump = cap(0, true, 0.22, upper(0), lower(0));
    const chest = cap(1, false, 0.22, upper(1), lower(1));
    // Where the body meets the floor it squashes flat instead of sinking.
    const floor = (p: V) => (p.y < 0.03 ? vec(p.x, 0.03 - (0.03 - p.y) * 0.08) : p);
    return [...top.slice().reverse(), ...rump, ...bottom, ...chest.reverse()].map(floor);
  }

  private buildTail(sk: ReturnType<CatSim['skeleton']>) {
    const t0 = sk.tangent(0);
    const n0 = perp(t0);
    const wrap = clamp(this.posture.wrap, 0, 1);
    // A wrapped tail leaves lower down the rump, on the near side.
    const base = add(add(sk.spine(0), mul(t0, lerp(-0.12, -0.1, wrap))), mul(n0, lerp(0.07, -0.08, wrap)));
    const pts: V[] = [base];
    let p = base;
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      let next = add(p, fromAngle(this.tail[i]!, TAIL_SEG));
      // The tail lies along the ground rather than going through it.
      const floor = 0.035;
      if (next.y < floor) {
        const dy = floor - p.y;
        const dx = Math.sqrt(Math.max(0, TAIL_SEG * TAIL_SEG - dy * dy));
        next = vec(p.x + (Math.cos(this.tail[i]!) >= 0 ? dx : -dx), floor);
      }
      pts.push(next);
      p = next;
    }
    this.tailPts = pts;
  }

  private tailOutline(): V[] {
    const pts = this.tailPts;
    const left: V[] = [];
    const right: V[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)]!;
      const b = pts[Math.min(pts.length - 1, i + 1)]!;
      const n = perp(norm(sub(b, a)));
      const r = 0.07 - 0.034 * Math.pow(i / (pts.length - 1), 0.8);
      left.push(add(pts[i]!, mul(n, r)));
      right.push(sub(pts[i]!, mul(n, r)));
    }
    const tip = pts[pts.length - 1]!;
    const dirTip = norm(sub(tip, pts[pts.length - 2]!));
    return [...left, add(tip, mul(dirTip, 0.04)), ...right.reverse()];
  }

  /**
   * The head is modelled in 3D and projected, so it can turn to face the
   * room. Head space: x forward along the nose, y up, z towards the viewer
   * when the cat is side on. `yaw` turns it towards the viewer (0 side on,
   * 1 facing us).
   */
  private drawHead(
    ctx: CanvasRenderingContext2D,
    fill: (pts: V[], c: string | CanvasGradient) => void,
    S: (p: V) => [number, number],
    head: V,
    ang: number,
    coat: CanvasGradient,
  ) {
    const k = HEAD_SCALE;
    // A little of the face always shows, as if seen from slightly in front.
    const yaw = ((clamp(this.posture.yaw, 0, 1) * 0.9 + 0.1) * Math.PI) / 2;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    /** A point in head space, to cat space, and how near the viewer it is. */
    const P = (x: number, y: number, z: number) => {
      const xr = x * ca - y * sa;
      const yr = x * sa + y * ca;
      return { p: add(head, vec((xr * cy - z * sy) * k, yr * k)), d: xr * sy + z * cy };
    };
    /** A direction in head space: its depth only. */
    const depthOf = (x: number, y: number, z: number) => (x * ca - y * sa) * sy + z * cy;
    const roll = ang * cy;
    /** An ellipsoid's outline. */
    const blob = (x: number, y: number, z: number, a: number, b: number, c: number) =>
      ellipse(P(x, y, z).p, k * Math.hypot(a * cy, c * sy), k * b, roll);

    // Ears: a cone on each side. Flat ears turn back and out.
    const flatBase = this.posture.ears;
    const ear = (side: 1 | -1) => {
      const flat = clamp(flatBase + this.earTwitch * (side === 1 ? 0.5 : 0.2), 0, 1);
      const zf = side * 0.1;
      const F = P(0.07, 0.1, zf);
      const B = P(-0.09, 0.08, zf);
      const I = P(-0.01, 0.13, side * 0.045);
      const O = P(-0.02, 0.06, side * 0.17);
      const T = P(-0.02 - flat * 0.13, 0.28 - flat * 0.12, side * (0.15 + flat * 0.09));
      const depth = depthOf(-0.01, 0.1, zf);
      const opening = depthOf(0.9, 0.1, side * 0.45);
      return { side, depth, hull: hull([F.p, B.p, I.p, O.p, T.p]), F, I, T, opening };
    };
    const ears = [ear(1), ear(-1)].sort((p, q) => p.depth - q.depth);
    const drawEar = (e: ReturnType<typeof ear>) => {
      fill(e.hull, e.depth < -0.02 ? COAT_FAR : coat);
      if (e.opening > 0.05) {
        ctx.save();
        ctx.globalAlpha = clamp(e.opening * 1.6, 0, 1);
        fill([lerpV(e.F.p, e.T.p, 0.14), lerpV(lerpV(e.F.p, e.I.p, 0.5), e.T.p, 0.86), lerpV(e.I.p, e.T.p, 0.16)], EAR_INNER);
        ctx.restore();
      }
    };
    ears.filter((e) => e.depth < 0).forEach(drawEar);

    // Skull, cheeks, muzzle and chin.
    fill(blob(0, 0, 0, 0.165, 0.145, 0.15), coat);
    fill(blob(0.02, -0.06, 0, 0.155, 0.1, 0.17), coat);
    fill(blob(0.145, -0.04, 0, 0.08, 0.062, 0.085), coat);
    fill(blob(0.125, -0.095, 0, 0.055, 0.032, 0.05), coat);
    ears.filter((e) => e.depth >= 0).forEach(drawEar);

    // Eyes: amber almonds with a slit pupil. The outer corner lifts
    // towards the ear.
    const open = clamp(this.posture.eyes * this.blink * this.slowBlinkOpen, 0, 1);
    const nose = P(0.215, -0.01, 0);
    for (const side of [1, -1] as const) {
      const facing = depthOf(0.62, 0.12, side * 0.78);
      if (facing < 0.04) continue;
      const c = P(0.098, 0.022, side * 0.072).p;
      const outward = c.x < nose.p.x ? -1 : 1;
      const tilt = roll + outward * deg(12);
      const ew = 0.047 * k * clamp(facing / 0.62, 0.2, 1.05);
      const eh = 0.036 * k * open;
      if (open > 0.08) {
        const almond = (h: number, w: number): V[] => {
          const pts: V[] = [];
          for (let i = 0; i < 16; i++) {
            const t = (i / 16) * Math.PI * 2;
            const yy = Math.sin(t) * h * (Math.sin(t) > 0 ? 1 : 0.85);
            pts.push(add(c, rot(vec(Math.cos(t) * w, yy), tilt)));
          }
          return pts;
        };
        fill(almond(eh + 0.006 * k, ew + 0.004 * k), '#141216');
        fill(almond(eh, ew), EYE);
        fill(ellipse(add(c, rot(vec(0, -0.008 * k), tilt)), ew * 0.78, eh * 0.55, tilt), EYE_DEEP);
        // The slit widens when the cat is relaxed or looking at us.
        const pupil = 0.008 + 0.006 * (1 - open) + 0.01 * clamp(this.posture.yaw, 0, 1);
        fill(ellipse(c, pupil * k * clamp(facing / 0.7, 0.3, 1), eh * 0.92, roll), '#100e10');
        fill(ellipse(add(c, rot(vec(ew * 0.35, 0.012 * k), tilt)), 0.008 * k, 0.006 * k * open, 0), 'rgba(255,255,255,0.8)');
      } else {
        // Shut: a soft curve, smiling down.
        const [x1, y1] = S(add(c, rot(vec(-ew * 0.95, 0), tilt)));
        const [x2, y2] = S(add(c, rot(vec(ew * 0.95, 0), tilt)));
        const [qx, qy] = S(add(c, rot(vec(0, -0.022 * k), tilt)));
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(qx, qy, x2, y2);
        ctx.strokeStyle = 'rgba(10, 9, 12, 0.95)';
        ctx.lineWidth = Math.max(1, this.unit * 0.016);
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    // Nose: wider seen from the front.
    fill(ellipse(nose.p, k * Math.hypot(0.016 * cy, 0.024 * sy), 0.014 * k, roll), NOSE);

    // Whiskers: fine and pale, so they show on a dark cat. The far side's
    // are fainter.
    ctx.save();
    ctx.lineWidth = Math.max(0.6, this.unit * 0.007);
    ctx.lineCap = 'round';
    for (const side of [1, -1] as const) {
      const near = depthOf(0.5, 0, side) > 0;
      ctx.strokeStyle = near ? 'rgba(235, 228, 214, 0.5)' : 'rgba(235, 228, 214, 0.22)';
      for (const [dy, l] of [[0.16, 0.3], [-0.02, 0.34], [-0.2, 0.3]] as const) {
        const start = P(0.18, -0.045, side * 0.05);
        const tip = P(0.18 + 0.9 * l, -0.045 + dy * l, side * (0.05 + 0.5 * l));
        const mid = lerpV(start.p, tip.p, 0.5);
        const ctrl = add(mid, vec(0, -0.025 * k));
        const [sxp, syp] = S(start.p);
        const [cxp, cyp] = S(ctrl);
        const [exp, eyp] = S(tip.p);
        ctx.beginPath();
        ctx.moveTo(sxp, syp);
        ctx.quadraticCurveTo(cxp, cyp, exp, eyp);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

// ── Shapes ───────────────────────────────────────────────────────────

/** A tapered limb: the outline round two circles of different sizes. */
function capsule(a: V, ra: number, b: V, rb: number): V[] {
  const d = len(sub(b, a));
  if (d < Math.abs(ra - rb) + 1e-4) return ellipse(ra > rb ? a : b, Math.max(ra, rb), Math.max(ra, rb), 0);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const beta = Math.acos(clamp((ra - rb) / d, -1, 1));
  const pts: V[] = [];
  const steps = 10;
  // Round the far side of `a`.
  for (let k = 0; k <= steps; k++) {
    const t = ang + beta + ((2 * Math.PI - 2 * beta) * k) / steps;
    pts.push(add(a, fromAngle(t, ra)));
  }
  // Round the far side of `b`.
  for (let k = 0; k <= steps; k++) {
    const t = ang - beta + ((2 * beta) * k) / steps;
    pts.push(add(b, fromAngle(t, rb)));
  }
  return pts;
}

/** The convex outline round some points (gift wrapping). */
function hull(points: V[]): V[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: V, a: V, b: V) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: V[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: V[] = [];
  for (const p of [...pts].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function ellipse(c: V, rx: number, ry: number, ang: number, steps = 14): V[] {
  const pts: V[] = [];
  for (let k = 0; k < steps; k++) {
    const t = (k / steps) * Math.PI * 2;
    pts.push(add(c, rot(vec(Math.cos(t) * rx, Math.sin(t) * ry), ang)));
  }
  return pts;
}

/** A smooth closed curve through points (Catmull-Rom as Bézier curves). */
function smoothPath(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, closed: boolean) {
  const n = pts.length;
  const get = (i: number) => pts[closed ? (i + n) % n : clamp(i, 0, n - 1)]!;
  ctx.moveTo(pts[0]![0], pts[0]![1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    ctx.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) / 6,
      p1[1] + (p2[1] - p0[1]) / 6,
      p2[0] - (p3[0] - p1[0]) / 6,
      p2[1] - (p3[1] - p1[1]) / 6,
      p2[0],
      p2[1],
    );
  }
  if (closed) ctx.closePath();
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  ctx.fill();
}
