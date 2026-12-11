<script lang="ts">
  // A black cat that visits the waiting-room screen every minute or two. It
  // is there for fun, not information, so it stays out of the way:
  //
  //   - It walks along the bottom edge of the panels, like a floor, coming
  //     in at one side of the screen and leaving at the other.
  //   - It only stops (to sit and look at the room, rub against a panel, or
  //     curl up and sleep) where a panel has empty space at the bottom, so it
  //     never sits on top of a number, the queue or the QR code. Walking
  //     across, it passes in front of things for a few seconds only.
  //   - It never shows when the screen asks for less motion, on a phone, or
  //     when it is switched off.
  //
  // The cat itself is a small physical simulation (see $lib/cat/CatSim.ts).
  // This file decides what it does and where.
  //
  // Add ?cat=demo to the address to see it every few seconds, or the name of
  // one behaviour (?cat=nap, ?cat=rub, ?cat=stroll, ?cat=watch) to see only
  // that one.
  import { onDestroy, onMount } from 'svelte';
  import { CatSim } from '$lib/cat/CatSim';

  /** The board it walks on. */
  export let board: HTMLElement | undefined;
  export let enabled = true;

  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D | null = null;
  const cat = new CatSim();
  let visible = false;
  let alive = true;
  let busy = false;
  /** Set to end the current visit at once. */
  let stopping = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let last = 0;
  let ground = 0;
  let cssWidth = 0;
  let cssHeight = 0;
  let demo = false;
  /** Only this behaviour, when the address asks for one. */
  let only = '';

  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const chance = (p: number) => Math.random() < p;

  /** Thrown to end a visit part way through. */
  class Stopped extends Error {}

  /** Wait for the cat, then stop here if the visit has been ended. */
  async function go(p: Promise<void>) {
    await p;
    if (stopping || !alive) throw new Stopped();
  }

  function reducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** The cat's size, the floor and the empty space in each panel, in pixels. */
  function measure() {
    if (!board || !canvas || window.innerWidth <= 760) return null;
    const box = board.getBoundingClientRect();
    const em = parseFloat(getComputedStyle(board).fontSize) || 16;
    const cols = [...board.querySelectorAll<HTMLElement>('.col')];
    if (!cols.length) return null;
    const floor = Math.max(...cols.map((c) => c.getBoundingClientRect().bottom)) - box.top;
    // Empty space at the bottom of each panel: from its last piece of
    // content to its bottom edge.
    const spaces = cols.map((c) => {
      const r = c.getBoundingClientRect();
      const parts = [...c.querySelectorAll<HTMLElement>('h2, li, p, .howto, .qr, img')].filter((el) => el.offsetParent !== null);
      const contentBottom = parts.length ? Math.max(...parts.map((el) => el.getBoundingClientRect().bottom)) : r.top;
      return { left: r.left - box.left, right: r.right - box.left, free: r.bottom - contentBottom };
    });
    // One unit is the distance from the cat's hips to its shoulders.
    return { width: box.width, height: box.height, em, unit: em * 3.0, floor, spaces };
  }
  type Measured = NonNullable<ReturnType<typeof measure>>;
  type Space = Measured['spaces'][number];

  function size(m: Measured) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cssWidth = m.width;
    cssHeight = m.height;
    canvas.width = Math.round(m.width * dpr);
    canvas.height = Math.round(m.height * dpr);
    ctx = canvas.getContext('2d');
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function tick(now: number) {
    frame = 0;
    if (!visible || !ctx) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    cat.update(dt);
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    cat.draw(ctx, ground);
    frame = requestAnimationFrame(tick);
  }

  function show() {
    visible = true;
    last = 0;
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function hide() {
    visible = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    ctx?.clearRect(0, 0, cssWidth, cssHeight);
  }

  /** Just off the screen, on one side. */
  const offscreen = (m: Measured, side: 1 | -1) => (side === 1 ? m.width + 2.8 * m.unit : -2.8 * m.unit);

  /** Comes in at one side, facing the other. */
  function enter(m: Measured, dir: 1 | -1) {
    size(m);
    cat.unit = m.unit;
    ground = m.floor - m.em * 0.3;
    cat.place(offscreen(m, dir === 1 ? -1 : 1), dir);
    show();
  }

  /** Walks on and off the far side. */
  const leave = (m: Measured) => go(cat.walkTo(offscreen(m, cat.dir)));

  /** Somewhere in a panel's empty space to stop, a little off centre. */
  function spotIn(m: Measured, s: Space) {
    const margin = 1.5 * m.unit;
    if (s.right - s.left < margin * 2) return (s.left + s.right) / 2;
    return rand(s.left + margin, s.right - margin);
  }

  const pickDir = (): 1 | -1 => (chance(0.5) ? 1 : -1);

  /** Looks at the room and gives a slow blink: a cat's friendly hello. */
  async function hello(watch: 'watch' | 'standWatch' | 'lieWatch', back: 'sit' | 'stand' | 'lie') {
    await go(cat.pose(watch, 0.7));
    await go(cat.wait(rand(0.6, 1.2)));
    await go(cat.slowBlink());
    if (chance(0.4)) {
      await go(cat.wait(0.6));
      await go(cat.slowBlink());
    }
    await go(cat.wait(rand(0.8, 1.6)));
    await go(cat.pose(back, 0.7));
  }

  /** Strolls across, tail in the air, sometimes stopping for a look. */
  async function stroll(m: Measured) {
    enter(m, pickDir());
    const roomy = m.spaces.filter((s) => s.free > 1.5 * m.unit);
    if (roomy.length && chance(0.5)) {
      const s = roomy[Math.floor(Math.random() * roomy.length)]!;
      const x = spotIn(m, s);
      // Only stop somewhere still ahead of it.
      if ((x - cat.x) * cat.dir > m.unit) {
        await go(cat.walkTo(x));
        await go(cat.wait(rand(0.8, 1.6)));
        if (chance(0.6)) await hello('standWatch', 'stand');
        await go(cat.wait(rand(0.3, 0.8)));
      }
    }
    await leave(m);
  }

  /** Sits down in an empty corner to look at the room for a while. */
  async function watch(m: Measured, s: Space) {
    enter(m, pickDir());
    await go(cat.walkTo(spotIn(m, s)));
    await go(cat.wait(0.4));
    await go(cat.pose('sit', 1.0));
    await go(cat.wait(rand(1.5, 3)));
    await hello('watch', 'sit');
    await go(cat.wait(rand(2, 4)));
    await go(cat.pose('stand', 0.9));
    await go(cat.wait(0.4));
    await leave(m);
  }

  /** Rubs its cheek against the corner of a panel, then walks on past it. */
  async function rub(m: Measured, s: Space) {
    const dir = pickDir();
    enter(m, dir);
    const edge = dir === 1 ? s.right - m.em * 0.5 : s.left + m.em * 0.5;
    await go(cat.walkTo(edge - dir * 1.02 * m.unit, 1.1));
    const times = Math.floor(rand(3, 5));
    for (let i = 0; i < times; i++) {
      await go(cat.pose('rubLow', rand(0.5, 0.7)));
      if (i % 2 === 0) cat.emit('heart');
      await go(cat.pose('rubHigh', rand(0.5, 0.7)));
    }
    await go(cat.pose('stand', 0.6));
    await go(cat.wait(0.5));
    await leave(m);
  }

  /** Finds an empty spot, curls up and sleeps, then stretches and goes. */
  async function nap(m: Measured, s: Space) {
    const roomy = s.free > 1.6 * m.unit;
    enter(m, pickDir());
    await go(cat.walkTo(spotIn(m, s)));
    await go(cat.wait(0.5));
    if (roomy) {
      await go(cat.pose('sit', 1.0));
      await go(cat.wait(rand(1.5, 3)));
    }
    await go(cat.pose('lie', 1.2));
    await go(cat.wait(rand(1.5, 3)));
    await go(cat.pose('curl', 1.8));
    const sleepFor = demo ? 10 : rand(25, 40);
    for (let slept = 0; slept < sleepFor; slept += 2.8) {
      cat.emit('z');
      await go(cat.wait(2.8));
    }
    // Wakes slowly: head up, a look round, a long stretch.
    await go(cat.pose('lie', 1.2));
    await go(cat.wait(rand(1, 2)));
    if (chance(0.5)) await hello('lieWatch', 'lie');
    await go(cat.pose('stretchFront', 1.3));
    await go(cat.wait(1.0));
    await go(cat.pose('stretchBack', 1.1));
    await go(cat.wait(0.6));
    await go(cat.pose('stand', 0.7));
    await go(cat.wait(0.5));
    await leave(m);
  }

  // Everything the cat can do. To teach it something new, write a function
  // like `nap` and add it here. `room` is the empty space it needs at the
  // bottom of a panel, in units of the cat's size (its hips to its
  // shoulders): 0 for things it does while walking past, about 1.6 sitting
  // up, about 1.2 lying down. It is only chosen when some panel has that much
  // room. `weight` is how often it is chosen compared with the others.
  const BEHAVIOURS: Array<{ name: string; weight: number; room: number; run: (m: Measured, space: Space) => Promise<void> }> = [
    { name: 'stroll', weight: 3, room: 0, run: (m) => stroll(m) },
    { name: 'watch', weight: 2, room: 1.7, run: watch },
    { name: 'rub', weight: 2, room: 1.5, run: rub },
    { name: 'nap', weight: 3, room: 1.25, run: nap },
  ];

  function choose(m: Measured) {
    const options = BEHAVIOURS.filter((b) => !only || b.name === only).flatMap((b) => {
      const spaces = b.room ? m.spaces.filter((s) => s.free > m.unit * b.room) : m.spaces;
      return spaces.length ? [{ b, spaces }] : [];
    });
    let roll = Math.random() * options.reduce((n, o) => n + o.b.weight, 0);
    for (const o of options) {
      roll -= o.b.weight;
      if (roll <= 0) return { behaviour: o.b, space: o.spaces[Math.floor(Math.random() * o.spaces.length)]! };
    }
    return null;
  }

  async function visit() {
    if (!alive || busy || !enabled || reducedMotion() || document.hidden) return;
    const m = measure();
    if (!m) return;
    const pick = choose(m);
    if (!pick) return;
    busy = true;
    stopping = false;
    try {
      await pick.behaviour.run(m, pick.space);
    } catch (e) {
      if (!(e instanceof Stopped)) throw e;
    } finally {
      hide();
      busy = false;
    }
  }

  function schedule(first = false) {
    clearTimeout(timer);
    if (!alive) return;
    const ms = demo ? rand(2500, 4000) : first ? rand(15_000, 30_000) : rand(60_000, 120_000);
    timer = setTimeout(async () => {
      await visit();
      schedule();
    }, ms);
  }

  /** End a visit at once and clear the cat away. */
  function stop() {
    if (!busy) return;
    stopping = true;
    cat.abort();
    hide();
  }

  onMount(() => {
    const asked = new URLSearchParams(location.search).get('cat') ?? '';
    demo = asked === 'demo' || BEHAVIOURS.some((b) => b.name === asked);
    if (asked !== 'demo') only = asked;
    schedule(true);
  });
  onDestroy(() => {
    alive = false;
    clearTimeout(timer);
    stop();
  });
  // Switched off part way through a visit: leave at once.
  $: if (!enabled) stop();
</script>

<canvas bind:this={canvas} class="stage" aria-hidden="true"></canvas>

<style>
  .stage {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 3;
  }
</style>
