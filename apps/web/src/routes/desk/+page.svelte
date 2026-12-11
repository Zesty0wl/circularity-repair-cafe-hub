<script lang="ts">
  // The welcome desk, for whoever greets visitors and hands out repairs. At
  // many cafes that is one volunteer, often a young or new one, who is not an
  // admin. Everything they do during a session is on this one page:
  //
  //   - Check in a visitor: the biggest button, top right.
  //   - Who's here today?: a sign-in sheet of every repairer, in the same
  //     order all day. Tick people as they arrive. Untick them when they go.
  //     (This used to be at the bottom of the queue's "Repairers free" tab,
  //     where people did not find it.)
  //   - Waiting for a repairer: oldest first, each with "Give to", which puts
  //     free people who fix that kind of thing at the top.
  //   - Being repaired: who has what, and a way to record how it went when
  //     the repairer brings it back to the desk.
  //   - Coming back with a part, and Finished today, out of the way below.
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { api } from '$lib/api';
  import { auth } from '$lib/stores/auth';
  import { canRunDesk } from '$lib/staff/nav';
  import PatBadge from '$lib/components/PatBadge.svelte';
  import TicketCard from '$lib/components/TicketCard.svelte';
  import PersonAvatar from '$lib/components/PersonAvatar.svelte';
  import GiveTo from '$lib/components/GiveTo.svelte';
  import { categoryInk, categoryTint } from '$lib/categoryIcon';
  import { WAIT_TONE_CLASS, callNumber, firstName, formatDuration, minutesBetween, sessionTimes, statusLabel, waitTone } from '$lib/staff/queue';
  import { Check, CheckCircle2, ChevronRight, Clock, ConciergeBell, MonitorPlay, RefreshCw, Search, User, UserPlus, X } from 'lucide-svelte';
  import { currentLocale, t, tNow } from '$lib/i18n';

  interface Job {
    id: string;
    jobNumber: string;
    cardNumber?: number | null;
    customerName: string | null;
    itemDescription: string;
    faultDescription: string;
    status: string;
    repairerId: string | null;
    repairerName: string | null;
    createdAt: string;
    acceptedAt: string | null;
    completedAt: string | null;
    categoryId: string | null;
    category: string | null;
    categoryColour: string | null;
    needsPat?: boolean;
    patResult?: string | null;
  }
  interface Person {
    id: string;
    displayName: string;
    skills: string[];
    skillIds?: string[];
    avatarUrl?: string | null;
    here: boolean;
    busyWith: Array<{ id: string; itemDescription: string; since: string }>;
    lastFinishedAt: string | null;
  }
  interface SessionData {
    event: { id: string; name: string; venueName: string; startTime: string; endTime: string } | null;
    jobs: Job[];
    repairers?: Person[];
  }
  interface NextSession {
    name: string;
    date: string;
    startTime: string;
    endTime: string;
    venue: { name: string };
  }

  let data: SessionData | null = null;
  let loadError = '';
  let actionError = '';
  let nextSession: NextSession | null = null;
  let now = Date.now();
  let hereBusy: string | null = null;
  let findName = '';
  /** A short note after giving a repair to someone. */
  let gaveNote = '';
  let gaveTimer: ReturnType<typeof setTimeout> | undefined;

  $: user = $auth?.user ?? null;
  $: allowed = canRunDesk(user);
  $: done = $page.url.searchParams.get('done');
  $: doneOutcome = $page.url.searchParams.get('outcome');

  async function load() {
    try {
      data = await api<SessionData>('/api/repairer/active-event');
      loadError = '';
      now = Date.now();
      if (!data.event && !nextSession) {
        const upcoming = await fetch('/api/public/events').then((r) => (r.ok ? r.json() : []));
        nextSession = (upcoming as NextSession[])[0] ?? null;
      }
    } catch (err: any) {
      // Keep showing what we had. A hall's wifi drops now and then.
      loadError = err?.message ?? tNow('Could not refresh');
    }
  }

  onMount(() => {
    load();
    // Faster than the queue: the desk is where people arrive.
    const poll = setInterval(load, 10_000);
    const tick = setInterval(() => (now = Date.now()), 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
      clearTimeout(gaveTimer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  });

  $: jobs = data?.jobs ?? [];
  $: oldestFirst = [...jobs].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  $: waiting = oldestFirst.filter((j) => j.status === 'waiting');
  $: beingRepaired = oldestFirst.filter((j) => j.status === 'in_progress');
  $: comingBack = oldestFirst.filter((j) => j.status === 'awaiting_return');
  $: finished = [...jobs]
    .filter((j) => j.status === 'completed' || j.status === 'cannot_repair' || j.status === 'returned')
    .sort((a, b) => new Date(b.completedAt ?? b.createdAt).getTime() - new Date(a.completedAt ?? a.createdAt).getTime());
  // The sheet keeps the same order all day, like a paper list, so a name
  // never moves when it is ticked.
  $: people = [...(data?.repairers ?? [])].sort((a, b) => a.displayName.localeCompare(b.displayName));
  $: hereCount = people.filter((p) => p.here).length;
  $: freeCount = people.filter((p) => p.here && p.busyWith.length === 0).length;
  $: shownPeople = findName.trim()
    ? people.filter((p) => p.displayName.toLowerCase().includes(findName.trim().toLowerCase()))
    : people;

  /** Tick or untick someone on the sheet. */
  async function toggleHere(person: Person) {
    if (person.busyWith.length) return;
    hereBusy = person.id;
    actionError = '';
    const value = !person.here;
    // Show the tick straight away; the next refresh confirms it.
    data = data && { ...data, repairers: (data.repairers ?? []).map((p) => (p.id === person.id ? { ...p, here: value } : p)) };
    try {
      await api('/api/repairer/active-event/here', { method: 'PUT', json: { userId: person.id, here: value } });
    } catch (err: any) {
      actionError = err?.message ?? tNow('Could not save that change');
    } finally {
      hereBusy = null;
      await load();
    }
  }

  function statusLine(p: Person): string {
    if (p.busyWith.length === 1) return tNow('Fixing: {item}', { item: p.busyWith[0].itemDescription });
    if (p.busyWith.length > 1) return tNow('Working on {n} repairs', { n: p.busyWith.length });
    if (p.here) {
      return p.lastFinishedAt
        ? tNow('Free for {duration}', { duration: formatDuration(minutesBetween(p.lastFinishedAt, now)) })
        : tNow('Free', undefined, 'person');
    }
    return tNow('Not here yet');
  }

  async function given(job: Job, userId: string) {
    const name = people.find((p) => p.id === userId)?.displayName ?? '';
    gaveNote = tNow('{item} given to {name}.', { item: job.itemDescription, name: firstName(name) });
    clearTimeout(gaveTimer);
    gaveTimer = setTimeout(() => (gaveNote = ''), 6000);
    await load();
  }

  function dismissDone() {
    goto('/desk', { replaceState: true, noScroll: true });
  }

  function longDate(iso: string): string {
    const locale = currentLocale() === 'fr' ? 'fr-FR' : 'en-GB';
    return new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  }
</script>

<svelte:head><title>{$t('Welcome desk')}</title></svelte:head>

{#if !allowed}
  <section class="card p-6 md:p-8 max-w-xl">
    <span class="h-12 w-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center"><ConciergeBell size={24} /></span>
    <h1 class="text-xl font-semibold mt-4">{$t('The welcome desk is for the people who run it')}</h1>
    <p class="mt-2 text-slate-600">{$t('If you are on the desk today, ask an admin to give you welcome desk access in Volunteers.')}</p>
    <a href="/repairer" class="btn-primary mt-6">{$t('Go to the repair queue')}</a>
  </section>
{:else if !data}
  <p class="text-slate-500">{loadError || $t('Loading…')}</p>
{:else if !data.event}
  <!-- ── No session running ───────────────────────────────────────── -->
  <section class="card p-6 md:p-8 max-w-2xl">
    <p class="kicker">{$t('Welcome desk')}</p>
    <h1 class="text-2xl font-bold mt-1">{$t('No session is running')}</h1>
    <p class="mt-2 text-slate-600">{$t('The desk opens when an admin starts a session. This page updates by itself, so you can leave it open.')}</p>
    {#if nextSession}
      <div class="mt-5 rounded-xl bg-slate-50 ring-1 ring-slate-200 p-4">
        <p class="text-sm text-slate-500">{$t('Next session')}</p>
        <p class="font-semibold text-slate-900">{longDate(nextSession.date)}, {sessionTimes(nextSession.startTime, nextSession.endTime)}</p>
        <p class="text-sm text-slate-600">{nextSession.name} · {nextSession.venue.name}</p>
      </div>
    {/if}
  </section>
{:else}
  {#if done}
    <div class="mb-4 rounded-xl bg-emerald-50 ring-1 ring-emerald-200 px-4 py-3 flex items-start gap-3 text-emerald-900" role="status">
      <CheckCircle2 size={20} class="shrink-0 mt-0.5" />
      <p class="flex-1 text-sm">{$t('Saved: {number} is now "{status}".', { number: done, status: statusLabel(doneOutcome ?? '') })}</p>
      <button class="p-1 rounded-md hover:bg-emerald-100" aria-label={$t('Hide this message')} on:click={dismissDone}><X size={16} /></button>
    </div>
  {/if}

  <!-- ── The session, and the desk's main buttons ─────────────────── -->
  <header class="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
    <div class="min-w-0">
      <p class="kicker flex items-center gap-2"><span class="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span> {$t('Welcome desk')}</p>
      <h1 class="text-xl md:text-3xl font-bold mt-1 break-words">{data.event.name}</h1>
      <p class="text-slate-600 text-sm">{data.event.venueName} · {sessionTimes(data.event.startTime, data.event.endTime)}</p>
    </div>
    <div class="flex flex-wrap gap-2 shrink-0">
      <a href="/desk/screen" class="btn-secondary"><MonitorPlay size={18} /> {$t('Waiting-room screen')}</a>
      <a href="/repairer/checkin" class="btn-primary"><UserPlus size={18} /> {$t('Check in a visitor')}</a>
    </div>
  </header>

  {#if loadError}
    <p class="mt-3 text-sm text-amber-800 flex items-center gap-2"><RefreshCw size={14} /> {$t('Could not refresh just now. Trying again shortly.')}</p>
  {/if}
  {#if actionError}
    <p class="mt-3 text-sm text-rose-700" role="alert">{actionError}</p>
  {/if}

  <div class="mt-6 grid lg:grid-cols-12 gap-6 items-start">
    <!-- ── Who's here today? ─────────────────────────────────────── -->
    <section id="here" class="sheet lg:col-span-5" aria-labelledby="here-title">
      <div class="px-5 pt-5 pb-3">
        <h2 id="here-title" class="font-display text-2xl font-semibold text-pine">{$t('Who’s here today?')}</h2>
        <p class="mt-1 text-sm text-slate-700">{$t('Tick repairers as they arrive, so you can see who is free. Untick them when they go home.')}</p>
        <p class="mt-3 flex flex-wrap gap-2 text-sm">
          <span class="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200 font-semibold text-slate-800">{$t('{n} here', { n: hereCount })}</span>
          <span class="rounded-full bg-emerald-50 px-3 py-1 ring-1 ring-emerald-200 font-semibold text-emerald-900">{$t('{n} free', { n: freeCount })}</span>
        </p>
        {#if people.length > 12}
          <label class="relative mt-3 block">
            <span class="sr-only">{$t('Find a name')}</span>
            <Search size={16} class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input class="input !py-2 pl-9" type="search" placeholder={$t('Find a name')} bind:value={findName} />
          </label>
        {/if}
      </div>
      {#if people.length === 0}
        <p class="px-5 pb-5 text-sm text-slate-600">{$t('No repairers yet. An admin adds them in Volunteers.')}</p>
      {:else}
        <ul class="sheet-lines">
          {#each shownPeople as p (p.id)}
            {@const busy = p.busyWith.length > 0}
            <li>
              <button
                type="button"
                role="checkbox"
                aria-checked={p.here}
                aria-disabled={busy}
                class="sheet-line"
                disabled={hereBusy === p.id}
                title={busy ? $t('They are working on a repair, so they are here.') : ''}
                on:click={() => toggleHere(p)}
              >
                <span class="sheet-box {p.here ? 'sheet-box-on' : ''} {busy ? 'opacity-60' : ''}" aria-hidden="true">
                  {#if p.here}<Check size={20} strokeWidth={3} />{/if}
                </span>
                <PersonAvatar name={p.displayName} avatarUrl={p.avatarUrl} size="sm" tone={busy ? 'busy' : p.here ? 'free' : 'away'} />
                <span class="min-w-0 flex-1">
                  <span class="block font-display text-lg font-semibold leading-tight {p.here ? 'text-slate-900' : 'text-slate-700'} break-words">{p.displayName}</span>
                  <span class="block text-sm truncate {busy ? 'text-blue-800' : p.here ? 'text-emerald-800 font-medium' : 'text-slate-500'}">{statusLine(p)}</span>
                </span>
              </button>
            </li>
          {/each}
        </ul>
        {#if shownPeople.length === 0}
          <p class="px-5 pb-5 text-sm text-slate-600">{$t('Nobody with that name.')}</p>
        {/if}
      {/if}
    </section>

    <div class="lg:col-span-7 space-y-6">
      <!-- ── Waiting for a repairer ──────────────────────────────── -->
      <section aria-labelledby="waiting-title">
        <h2 id="waiting-title" class="people-heading">{$t('Waiting for a repairer')} <span class="people-count bg-amber-100 text-amber-900">{waiting.length}</span></h2>
        {#if gaveNote}
          <p class="mt-2 text-sm text-emerald-800 flex items-center gap-2" role="status"><CheckCircle2 size={16} /> {gaveNote}</p>
        {/if}
        {#if waiting.length === 0}
          <div class="card mt-3 p-6 text-center text-slate-600">{$t('Nobody is waiting. When you check someone in, their item appears here.')}</div>
        {:else}
          <ol class="mt-3 space-y-3">
            {#each waiting as j, i (j.id)}
              {@const waited = minutesBetween(j.createdAt, now)}
              <li>
                <TicketCard cardNumber={j.cardNumber} jobNumber={j.jobNumber} note={i === 0 ? $t('Next') : ''}>
                  <div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <a href={`/repairer/job/${j.id}`} class="font-display text-lg font-semibold leading-snug text-slate-900 hover:underline underline-offset-2">{j.itemDescription}</a>
                    {#if j.category}<span class="shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold" style="background-color: {categoryTint(j.categoryColour)}; color: {categoryInk(j.categoryColour)}">{$t(j.category)}</span>{/if}
                  </div>
                  {#if j.faultDescription}<p class="mt-1 text-[0.9375rem] leading-snug text-slate-700 line-clamp-2">{j.faultDescription}</p>{/if}
                  <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600">
                    {#if j.customerName}<span class="inline-flex items-center gap-1.5"><User size={14} class="text-slate-500" /> {j.customerName}</span>{/if}
                    <span class="inline-flex items-center gap-1.5 {WAIT_TONE_CLASS[waitTone(waited)]}"><Clock size={14} /> {$t('Waiting {duration}', { duration: formatDuration(waited) })}</span>
                    <PatBadge needed={j.needsPat} result={j.patResult} />
                  </div>
                  <div class="ticket-foot">
                    <GiveTo
                      jobId={j.id}
                      categoryId={j.categoryId}
                      category={j.category}
                      people={people}
                      on:given={(e) => given(j, e.detail.userId)}
                      on:failed={(e) => { actionError = e.detail.message; load(); }}
                    />
                  </div>
                </TicketCard>
              </li>
            {/each}
          </ol>
        {/if}
      </section>

      <!-- ── Being repaired ──────────────────────────────────────── -->
      <section aria-labelledby="repairing-title">
        <h2 id="repairing-title" class="people-heading">{$t('Being repaired')} <span class="people-count bg-blue-100 text-blue-900">{beingRepaired.length}</span></h2>
        <p class="text-sm text-slate-600">{$t('When a repairer brings an item back to the desk, open it to record how it went.')}</p>
        {#if beingRepaired.length === 0}
          <div class="card mt-3 p-6 text-center text-slate-600">{$t('Nothing is being repaired right now.')}</div>
        {:else}
          <ul class="card mt-3 divide-y divide-slate-100 overflow-hidden">
            {#each beingRepaired as j (j.id)}
              <li>
                <a href={`/repairer/job/${j.id}`} class="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                  <span class="ticket-chip">{callNumber(j.cardNumber, j.jobNumber)}</span>
                  <span class="min-w-0 flex-1">
                    <span class="block font-semibold text-slate-900 truncate">{j.itemDescription}</span>
                    <span class="block text-sm text-slate-600 truncate">{$t('With {name} for {duration}', { name: firstName(j.repairerName) || $t('someone'), duration: formatDuration(minutesBetween(j.acceptedAt ?? j.createdAt, now)) })}{#if j.customerName}{' · '}{j.customerName}{/if}</span>
                  </span>
                  <span class="hidden sm:inline text-sm font-semibold text-brand-700">{$t('Record outcome')}</span>
                  <ChevronRight size={18} class="text-slate-500 shrink-0" />
                </a>
              </li>
            {/each}
          </ul>
        {/if}
      </section>

      <!-- ── Coming back with a part ─────────────────────────────── -->
      {#if comingBack.length}
        <section aria-labelledby="back-title">
          <h2 id="back-title" class="people-heading">{$t('Coming back with a part')} <span class="people-count bg-violet-100 text-violet-900">{comingBack.length}</span></h2>
          <p class="text-sm text-slate-600">{$t('When the visitor is back, give the item to a repairer.')}</p>
          <ul class="card mt-3 divide-y divide-slate-100">
            {#each comingBack as j (j.id)}
              <li class="px-4 py-3 flex flex-wrap items-center gap-3">
                <span class="ticket-chip">{callNumber(j.cardNumber, j.jobNumber)}</span>
                <a href={`/repairer/job/${j.id}`} class="min-w-0 flex-1 hover:underline underline-offset-2">
                  <span class="block font-semibold text-slate-900 truncate">{j.itemDescription}</span>
                  {#if j.customerName}<span class="block text-sm text-slate-600 truncate">{j.customerName}</span>{/if}
                </a>
                <GiveTo
                  jobId={j.id}
                  categoryId={j.categoryId}
                  category={j.category}
                  people={people}
                  on:given={(e) => given(j, e.detail.userId)}
                  on:failed={(e) => { actionError = e.detail.message; load(); }}
                />
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      <!-- ── Finished today ──────────────────────────────────────── -->
      {#if finished.length}
        <details class="card overflow-hidden group">
          <summary class="cursor-pointer list-none px-4 py-3 flex items-center gap-3 hover:bg-slate-50">
            <CheckCircle2 size={18} class="text-emerald-700 shrink-0" />
            <span class="min-w-0 flex-1 font-semibold text-slate-900">{$t('Finished today ({n})', { n: finished.length })}</span>
            <ChevronRight size={18} class="text-slate-500 shrink-0 transition-transform group-open:rotate-90" />
          </summary>
          <ul class="border-t border-slate-100 divide-y divide-slate-100">
            {#each finished as j (j.id)}
              <li>
                <a href={`/repairer/job/${j.id}`} class="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                  <span class="ticket-chip">{callNumber(j.cardNumber, j.jobNumber)}</span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-semibold text-slate-900 truncate">{j.itemDescription}</span>
                    {#if j.customerName}<span class="block text-sm text-slate-600 truncate">{j.customerName}</span>{/if}
                  </span>
                  <span class="badge badge-{j.status}">{statusLabel(j.status)}</span>
                </a>
              </li>
            {/each}
          </ul>
        </details>
      {/if}
    </div>
  </div>
{/if}

<style lang="postcss">
  /* The sign-in sheet: a sheet of paper on a clipboard, as on the table at
     the door. Each line is one big button, easy to hit on a tablet. */
  .sheet {
    @apply rounded-2xl bg-paper ring-1 ring-slate-200 shadow-card overflow-hidden;
  }
  .sheet-lines {
    @apply border-t border-slate-200;
  }
  .sheet-lines > li + li {
    @apply border-t border-dashed border-slate-200;
  }
  .sheet-line {
    @apply flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-white/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500;
    min-height: 4rem;
  }
  .sheet-line[aria-disabled='true'] {
    @apply cursor-default hover:bg-transparent;
  }
  .sheet-box {
    @apply inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white ring-2 ring-slate-300 text-white;
  }
  .sheet-box-on {
    @apply bg-emerald-600 ring-emerald-600;
  }
</style>
