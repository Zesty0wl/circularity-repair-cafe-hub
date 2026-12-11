<script lang="ts">
  import { categoryInk, categoryTint } from '$lib/categoryIcon';
  // The repair queue: the page a repairer lives on during a session.
  //
  // In order of what matters at the table:
  //   1. what you are working on now, so you can get back to it
  //   2. what is waiting, oldest first, so the person who has waited longest
  //      is seen next (it used to list the newest first)
  //   3. everything else, a tap away
  // Your own totals moved to "My repairs": useful, but not during a session.
  //
  // The Repairers tab shows who is at the session and whether they are free,
  // so the desk can hand out repairs. An admin can give a waiting repair to
  // someone straight from its card.
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { api } from '$lib/api';
  import { auth } from '$lib/stores/auth';
  import { cafe } from '$lib/stores/cafe';
  import PatBadge from '$lib/components/PatBadge.svelte';
  import TicketCard from '$lib/components/TicketCard.svelte';
  import PersonAvatar from '$lib/components/PersonAvatar.svelte';
  import { WAIT_TONE_CLASS, callNumber, firstName, minutesBetween, sessionTimes, statusLabel, waitTone, formatAgo, formatDuration } from '$lib/staff/queue';
  import { CalendarClock, Camera, CheckCircle2, ChevronRight, Clock, Coffee, House, RefreshCw, User, UserPlus, Users, Wrench, X } from 'lucide-svelte';
  import { currentLocale, dateLocale, t, tNow } from '$lib/i18n';

  interface Job {
    id: string;
    jobNumber: string;
    /** The numbered card the visitor was given, if the cafe uses them. */
    cardNumber?: number | null;
    customerName: string | null;
    itemDescription: string;
    faultDescription: string;
    itemBrand: string | null;
    status: string;
    repairerId: string | null;
    repairerName: string | null;
    createdAt: string;
    acceptedAt: string | null;
    completedAt: string | null;
    categoryId: string | null;
    category: string | null;
    categoryColour: string | null;
    /** An electrical item, while the cafe does PAT tests. */
    needsPat?: boolean;
    patResult?: string | null;
  }
  interface Repairer {
    id: string;
    displayName: string;
    role: string;
    /** Names of the categories they fix. */
    skills: string[];
    /** The same, with each category's colour, for tags. */
    skillTags?: Array<{ name: string; colour: string | null }>;
    avatarUrl?: string | null;
    /** On the session's attending list, or has worked on a repair at it. */
    here: boolean;
    busyWith: Array<{ id: string; jobNumber: string; cardNumber?: number | null; itemDescription: string; since: string }>;
    finishedCount: number;
    lastFinishedAt: string | null;
  }
  interface ActiveData {
    event: { id: string; name: string; venueName: string; startTime: string; endTime: string } | null;
    jobs: Job[];
    repairers?: Repairer[];
  }
  interface NextSession {
    id: string;
    name: string;
    date: string;
    startTime: string;
    endTime: string;
    venue: { name: string };
  }

  type Tab = 'waiting' | 'in_progress' | 'awaiting_return' | 'offsite' | 'finished' | 'repairers';

  let data: ActiveData | null = null;
  let loadError = '';
  let mySkills: string[] = [];
  let onlyMine = false;
  let tab: Tab = 'waiting';
  let busyId: string | null = null;
  let confirmTakeOver: string | null = null;
  let actionError = '';
  let nextSession: NextSession | null = null;
  let now = Date.now();
  /** The repairer chosen in each waiting card's "Give to" box, by job. */
  let giveTo: Record<string, string> = {};
  let hereBusy: string | null = null;

  $: myId = $auth?.user.id ?? null;
  $: isAdmin = $auth?.user.role === 'admin' || $auth?.user.role === 'super_admin';
  $: done = $page.url.searchParams.get('done');
  $: doneOutcome = $page.url.searchParams.get('outcome');

  async function load() {
    try {
      data = await api<ActiveData>('/api/repairer/active-event');
      loadError = '';
      now = Date.now();
      if (!data.event && !nextSession) {
        const upcoming = await fetch('/api/public/events').then((r) => (r.ok ? r.json() : []));
        nextSession = (upcoming as NextSession[])[0] ?? null;
      }
    } catch (err: any) {
      // Keep showing what we had. A hall's wifi drops now and then.
      loadError = err?.message ?? tNow('Could not refresh the queue');
    }
  }

  onMount(() => {
    load();
    api<{ skills: string[] }>('/api/repairer/me')
      .then((me) => (mySkills = me?.skills ?? []))
      .catch(() => {});
    try {
      onlyMine = localStorage.getItem('queue.onlyMine') === '1';
    } catch {
      /* private browsing */
    }
    const poll = setInterval(load, 20_000);
    const tick = setInterval(() => (now = Date.now()), 30_000);
    // Coming back to the tab (a phone in a pocket) shows the queue as it is now.
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
    };
  });

  function setOnlyMine(value: boolean) {
    onlyMine = value;
    try {
      localStorage.setItem('queue.onlyMine', value ? '1' : '0');
    } catch {
      /* fine */
    }
  }

  $: jobs = data?.jobs ?? [];
  $: oldestFirst = [...jobs].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  $: mine = oldestFirst.filter((j) => j.status === 'in_progress' && j.repairerId === myId);
  $: waiting = oldestFirst.filter((j) => j.status === 'waiting');
  $: waitingShown = onlyMine && mySkills.length ? waiting.filter((j) => j.categoryId && mySkills.includes(j.categoryId)) : waiting;
  $: beingRepaired = oldestFirst.filter((j) => j.status === 'in_progress');
  $: paused = oldestFirst.filter((j) => j.status === 'awaiting_return');
  $: takenHome = oldestFirst.filter((j) => j.status === 'offsite');
  $: repairers = data?.repairers ?? [];
  $: here = repairers.filter((r) => r.here);
  $: freeNow = here.filter((r) => r.busyWith.length === 0);
  $: busyNow = here.filter((r) => r.busyWith.length > 0);
  $: notHere = repairers.filter((r) => !r.here);
  $: finished = [...jobs]
    .filter((j) => j.status === 'completed' || j.status === 'cannot_repair' || j.status === 'returned')
    .sort((a, b) => new Date(b.completedAt ?? b.createdAt).getTime() - new Date(a.completedAt ?? a.createdAt).getTime());

  $: tabs = [
    { key: 'waiting' as Tab, label: 'Waiting', count: waiting.length, dot: 'status-dot-waiting' },
    { key: 'in_progress' as Tab, label: 'Being repaired', count: beingRepaired.length, dot: 'status-dot-in_progress' },
    ...(paused.length ? [{ key: 'awaiting_return' as Tab, label: 'Coming back', count: paused.length, dot: 'status-dot-awaiting_return' }] : []),
    ...(takenHome.length ? [{ key: 'offsite' as Tab, label: 'Taken home', count: takenHome.length, dot: 'status-dot-offsite' }] : []),
    { key: 'finished' as Tab, label: 'Finished', count: finished.length, dot: 'status-dot-completed' },
    { key: 'repairers' as Tab, label: 'Repairers free', count: freeNow.length, dot: '' },
  ];
  $: shown =
    tab === 'waiting'
      ? waitingShown
      : tab === 'in_progress'
        ? beingRepaired
        : tab === 'awaiting_return'
          ? paused
          : tab === 'offsite'
            ? takenHome
            : tab === 'finished'
              ? finished
              : [];

  /** Give a waiting repair to a repairer, as the desk does. */
  async function assign(job: Job) {
    const userId = giveTo[job.id];
    if (!userId) return;
    busyId = job.id;
    actionError = '';
    try {
      await api(`/api/repairer/jobs/${job.id}/assign`, { method: 'PATCH', json: { userId } });
      giveTo = { ...giveTo, [job.id]: '' };
      await load();
    } catch (err: any) {
      actionError = err?.message ?? tNow('Could not give that repair to them');
      await load();
    } finally {
      busyId = null;
    }
  }

  /** Say someone is, or is not, at this session. */
  async function setHere(person: Repairer, value: boolean) {
    hereBusy = person.id;
    actionError = '';
    try {
      await api('/api/repairer/active-event/here', { method: 'PUT', json: { userId: person.id, here: value } });
      await load();
    } catch (err: any) {
      actionError = err?.message ?? tNow('Could not save that change');
    } finally {
      hereBusy = null;
    }
  }

  /** "Free for 12 min", from when they last finished a repair. */
  function freeFor(r: Repairer): string {
    return r.lastFinishedAt ? tNow('Free for {duration}', { duration: formatDuration(minutesBetween(r.lastFinishedAt, now)) }) : tNow('Free', undefined, 'person');
  }

  async function start(job: Job) {
    busyId = job.id;
    actionError = '';
    try {
      await api(`/api/repairer/jobs/${job.id}/accept`, { method: 'PATCH', json: {} });
      goto(`/repairer/job/${job.id}`);
    } catch (err: any) {
      actionError = err?.message ?? tNow('Could not start that repair');
      await load();
    } finally {
      busyId = null;
      confirmTakeOver = null;
    }
  }

  function dismissDone() {
    goto('/repairer', { replaceState: true, noScroll: true });
  }

  function longDate(iso: string): string {
    const locale = currentLocale() === 'fr' ? 'fr-FR' : 'en-GB';
    return new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  }

  const OUTCOME_WORDS: Record<string, string> = {
    completed: 'marked as fixed. Nice work.',
    cannot_repair: 'marked as could not fix. Thanks for trying.',
    awaiting_return: 'paused until the visitor comes back with a part.',
    offsite: 'is offsite with you. Bring it back to a session to carry on.',
  };
</script>

<svelte:head><title>{$t('Repair queue')}</title></svelte:head>

{#if done}
  <div class="mb-4 rounded-xl bg-emerald-50 ring-1 ring-emerald-200 px-4 py-3 flex items-start gap-3 text-emerald-900">
    <CheckCircle2 size={20} class="shrink-0 mt-0.5" />
    <p class="flex-1 text-sm"><strong>{done}</strong> {$t(OUTCOME_WORDS[doneOutcome ?? ''] ?? 'saved.')}{#if waiting.length}{' '}{$t('The next item is waiting below.')}{/if}</p>
    <button class="p-1 rounded-md hover:bg-emerald-100" aria-label={$t('Hide this message')} on:click={dismissDone}><X size={16} /></button>
  </div>
{/if}

{#if !data}
  <p class="text-slate-500">{loadError || $t('Loading the queue…')}</p>
{:else if !data.event}
  <!-- ── No session running ───────────────────────────────────────── -->
  <section class="card p-6 md:p-8 max-w-2xl">
    <p class="kicker">{$t('Repair queue')}</p>
    <h1 class="text-2xl font-bold mt-1">{$t('No session is running')}</h1>
    <p class="mt-2 text-slate-600">{$t('The queue opens when an admin starts a session. It updates by itself, so you can leave this page open.')}</p>
    {#if nextSession}
      <div class="mt-5 rounded-xl bg-slate-50 ring-1 ring-slate-200 p-4">
        <p class="text-sm text-slate-500">{$t('Next session')}</p>
        <p class="font-semibold text-slate-900">{longDate(nextSession.date)}, {sessionTimes(nextSession.startTime, nextSession.endTime)}</p>
        <p class="text-sm text-slate-600">{nextSession.name} · {nextSession.venue.name}</p>
      </div>
    {/if}
    <div class="mt-6 grid sm:grid-cols-2 gap-3">
      {#if $cafe?.preRegistrationEnabled}
        <a href="/repairer/pre-registered" class="btn-primary sm:col-span-2"><CalendarClock size={18} /> {$t('Look at pre-registered items')}</a>
      {/if}
      <a href="/repairer/photos" class="btn-secondary"><Camera size={18} /> {$t('Add photos of a session')}</a>
      <a href="/repairer/history" class="btn-secondary"><Wrench size={18} /> {$t('My repairs')}</a>
    </div>
  </section>
{:else}
  <!-- ── The session ──────────────────────────────────────────────── -->
  <header class="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
    <div class="min-w-0">
      <p class="kicker flex items-center gap-2"><span class="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span> {$t('Session running')}</p>
      <!-- Wraps rather than being cut off with "…" on a phone. -->
      <h1 class="text-xl md:text-3xl font-bold mt-1 break-words">{data.event.name}</h1>
      <p class="text-slate-600 text-sm">{data.event.venueName} · {sessionTimes(data.event.startTime, data.event.endTime)}</p>
    </div>
    <div class="flex gap-2 shrink-0">
      <!-- The main button for the desk. A repairer's main job is the next
           item in the list below, so for them it is a quieter button. -->
      <a href="/repairer/checkin" class={isAdmin ? 'btn-primary' : 'btn-secondary'}><UserPlus size={18} /> {$t('Check in a visitor')}</a>
    </div>
  </header>


  {#if loadError}
    <p class="mt-3 text-sm text-amber-800 flex items-center gap-2"><RefreshCw size={14} /> {$t('Could not refresh just now. Trying again shortly.')}</p>
  {/if}
  {#if actionError}
    <p class="mt-3 text-sm text-rose-700">{actionError}</p>
  {/if}

  <!-- ── Your repairs ─────────────────────────────────────────────── -->
  {#if mine.length}
    <section class="mt-6">
      <h2 class="text-lg font-semibold mb-2">{$t('You are working on')}</h2>
      <!-- minmax(0, 1fr): a plain grid column grows to fit its longest line,
           which pushed this card past the edge of a phone screen. -->
      <div class="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 gap-3">
        {#each mine as j (j.id)}
          <TicketCard href={`/repairer/job/${j.id}`} cardNumber={j.cardNumber} jobNumber={j.jobNumber} highlight>
            <div class="flex items-start justify-between gap-3">
              <p class="font-display text-lg font-semibold leading-snug text-slate-900">{j.itemDescription}</p>
              <span class="mt-0.5 text-sm font-semibold text-brand-700 flex items-center gap-0.5 shrink-0">{$t('Carry on')} <ChevronRight size={16} /></span>
            </div>
            <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600">
              {#if j.customerName}<span class="inline-flex items-center gap-1.5"><User size={14} class="text-slate-500" /> {firstName(j.customerName)}</span>{/if}
              <span class="inline-flex items-center gap-1.5"><Clock size={14} class="text-slate-500" /> {$t('started {ago}', { ago: formatAgo(minutesBetween(j.acceptedAt ?? j.createdAt, now)) })}</span>
              {#if j.needsPat || j.patResult}<PatBadge needed={j.needsPat} result={j.patResult} />{/if}
            </div>
          </TicketCard>
        {/each}
      </div>
    </section>
  {/if}

  <!-- ── The queue ────────────────────────────────────────────────── -->
  <section class="mt-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <!-- One row of tiles: each shows how many, and is the tab that lists
           them. (There used to be a row of counts and a row of tabs that said
           the same thing twice.) -->
      <div class="grid w-full grid-cols-2 sm:grid-cols-3 lg:flex gap-2" role="tablist">
        {#each tabs as tabItem}
          <button
            role="tab"
            aria-selected={tab === tabItem.key}
            class="queue-tab {tab === tabItem.key ? 'queue-tab-on' : ''}"
            on:click={() => (tab = tabItem.key)}
          >
            <span class="flex items-center gap-1.5 text-sm {tab === tabItem.key ? 'font-semibold text-slate-900' : 'text-slate-600'}">
              {#if tabItem.dot}<span class="status-dot {tabItem.dot}"></span>{:else}<Coffee size={14} class="text-emerald-700" />{/if}
              {$t(tabItem.label)}
            </span>
            <span class="font-display text-2xl sm:text-3xl font-semibold leading-none text-slate-900 tabular-nums">{tabItem.count}</span>
          </button>
        {/each}
      </div>
      {#if tab === 'waiting' && mySkills.length}
        <label class="ml-auto flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input type="checkbox" class="h-4 w-4 rounded border-slate-300 text-brand-600" checked={onlyMine} on:change={(e) => setOnlyMine(e.currentTarget.checked)} />
          {$t('Only things I fix')}
        </label>
      {/if}
    </div>

    {#if tab === 'repairers'}
      <!-- ── Who is here, and who is free ─────────────────────────────── -->
      <div class="mt-5 space-y-6">
        {#if here.length === 0}
          <div class="card p-6 text-center text-slate-500">
            {$t('Nobody is marked as here yet. Repairers are marked when they start a repair, or you can mark them below.')}
          </div>
        {/if}
        {#if freeNow.length}
          <section>
            <h3 class="people-heading">{$t('Free now')} <span class="people-count bg-emerald-100 text-emerald-900">{freeNow.length}</span></h3>
            <p class="text-sm text-slate-600">{$t('Ready for the next repair.')}</p>
            <ul class="mt-3 grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {#each freeNow as r (r.id)}
                <li class="person-card person-card-free">
                  <div class="flex items-center gap-3.5">
                    <PersonAvatar name={r.displayName} avatarUrl={r.avatarUrl} tone="free" />
                    <div class="min-w-0">
                      <p class="font-display text-lg font-semibold leading-tight text-slate-900 break-words">{r.displayName}{r.id === myId ? $t(' (you)') : ''}</p>
                      <p class="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-sm font-medium text-emerald-800"><Coffee size={14} /> {freeFor(r)}</p>
                    </div>
                  </div>
                  {#if r.skillTags?.length}
                    <div class="person-section">
                      <p class="text-xs font-semibold text-slate-600">{$t('Fixes')}</p>
                      <ul class="mt-1.5 flex flex-wrap gap-1.5">
                        {#each r.skillTags as s (s.name)}<li class="rounded-md px-2 py-0.5 text-xs font-semibold" style="background-color: {categoryTint(s.colour)}; color: {categoryInk(s.colour)}">{$t(s.name)}</li>{/each}
                      </ul>
                    </div>
                  {/if}
                  {#if r.finishedCount || isAdmin || r.id === myId}
                    <div class="person-section person-foot flex items-center justify-between gap-3 text-sm">
                      <span class="text-slate-600">{#if r.finishedCount}{$t('{n} finished today', { n: r.finishedCount })}{/if}</span>
                      {#if isAdmin || r.id === myId}
                        <button class="btn-ghost btn-xs text-slate-600" disabled={hereBusy === r.id} on:click={() => setHere(r, false)}>{$t('Gone home')}</button>
                      {/if}
                    </div>
                  {/if}
                </li>
              {/each}
            </ul>
          </section>
        {/if}
        {#if busyNow.length}
          <section>
            <h3 class="people-heading">{$t('Busy')} <span class="people-count bg-blue-100 text-blue-900">{busyNow.length}</span></h3>
            <ul class="mt-3 grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {#each busyNow as r (r.id)}
                <li class="person-card">
                  <div class="flex items-center gap-3.5">
                    <PersonAvatar name={r.displayName} avatarUrl={r.avatarUrl} tone="busy" />
                    <div class="min-w-0">
                      <p class="font-display text-lg font-semibold leading-tight text-slate-900 break-words">{r.displayName}{r.id === myId ? $t(' (you)') : ''}</p>
                      <p class="mt-1 text-sm text-blue-800">{r.busyWith.length === 1 ? $t('Working on 1 repair') : $t('Working on {n} repairs', { n: r.busyWith.length })}</p>
                    </div>
                  </div>
                  <ul class="person-section space-y-2">
                    {#each r.busyWith as b (b.id)}
                      <li>
                        <a href={`/repairer/job/${b.id}`} class="group flex items-center gap-2.5 min-w-0">
                          <span class="ticket-chip">{callNumber(b.cardNumber, b.jobNumber)}</span>
                          <span class="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 group-hover:underline underline-offset-2">{b.itemDescription}</span>
                          <span class="shrink-0 text-sm text-slate-600 tabular-nums">{formatDuration(minutesBetween(b.since, now))}</span>
                        </a>
                      </li>
                    {/each}
                  </ul>
                  {#if r.skillTags?.length}
                    <div class="person-section">
                      <p class="text-xs font-semibold text-slate-600">{$t('Fixes')}</p>
                      <ul class="mt-1.5 flex flex-wrap gap-1.5">
                        {#each r.skillTags as s (s.name)}<li class="rounded-md px-2 py-0.5 text-xs font-semibold" style="background-color: {categoryTint(s.colour)}; color: {categoryInk(s.colour)}">{$t(s.name)}</li>{/each}
                      </ul>
                    </div>
                  {/if}
                </li>
              {/each}
            </ul>
          </section>
        {/if}
        {#if isAdmin && notHere.length}
          <details class="card overflow-hidden group" open={here.length === 0}>
            <summary class="cursor-pointer list-none px-4 py-3 flex items-center gap-3 hover:bg-slate-50">
              <span class="flex -space-x-2" aria-hidden="true">
                {#each notHere.slice(0, 4) as r (r.id)}<PersonAvatar name={r.displayName} avatarUrl={r.avatarUrl} size="sm" />{/each}
              </span>
              <span class="min-w-0 flex-1">
                <span class="block font-semibold text-slate-900">{$t('Not here yet ({n})', { n: notHere.length })}</span>
                <span class="block text-sm text-slate-600">{$t('Mark the repairers who have arrived, so they show as free.')}</span>
              </span>
              <ChevronRight size={18} class="text-slate-500 shrink-0 transition-transform group-open:rotate-90" />
            </summary>
            <ul class="border-t border-slate-100 divide-y divide-slate-100">
              {#each notHere as r (r.id)}
                <li class="px-4 py-2.5 flex items-center gap-3">
                  <PersonAvatar name={r.displayName} avatarUrl={r.avatarUrl} size="sm" />
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-semibold text-slate-900 truncate">{r.displayName}</span>
                    {#if r.skills.length}<span class="block text-xs text-slate-600 truncate">{r.skills.map((s) => $t(s)).join(', ')}</span>{/if}
                  </span>
                  <button class="btn-secondary btn-sm shrink-0" disabled={hereBusy === r.id} on:click={() => setHere(r, true)}>{$t('Here today')}</button>
                </li>
              {/each}
            </ul>
          </details>
        {:else if !isAdmin && !repairers.find((r) => r.id === myId)?.here}
          <div class="card p-4 flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm text-slate-700">{$t('Are you at this session? Say so, and the desk will see you are free.')}</p>
            {#if repairers.find((r) => r.id === myId)}
              <button class="btn-primary btn-sm" disabled={hereBusy === myId} on:click={() => { const me = repairers.find((r) => r.id === myId); if (me) setHere(me, true); }}>{$t('I am here')}</button>
            {/if}
          </div>
        {/if}
      </div>
    {:else if shown.length === 0}
      <div class="card mt-3 p-6 text-center text-slate-500">
        {#if tab === 'waiting'}
          {$t(onlyMine && waiting.length ? 'Nothing waiting that matches your skills. Untick "Only things I fix" to see everything.' : 'Nobody is waiting. Time for a cup of tea.')}
        {:else if tab === 'in_progress'}
          {$t('Nothing is being repaired right now.')}
        {:else if tab === 'awaiting_return'}
          {$t('Nothing is waiting for a part.')}
        {:else if tab === 'offsite'}
          {$t('Nothing has been taken home.')}
        {:else}
          {$t('Nothing has been finished yet today.')}
        {/if}
      </div>
    {:else}
      <ol class="mt-3 grid lg:grid-cols-2 gap-3">
        {#each shown as j, i (j.id)}
          {@const waited = minutesBetween(j.createdAt, now)}
          <li>
            <TicketCard cardNumber={j.cardNumber} jobNumber={j.jobNumber} note={tab === 'waiting' && i === 0 && !onlyMine ? $t('Next') : ''} class="h-full">
              <div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <a href={`/repairer/job/${j.id}`} class="font-display text-lg font-semibold leading-snug text-slate-900 hover:underline underline-offset-2">{j.itemDescription}</a>
                {#if j.category}<span class="shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold" style="background-color: {categoryTint(j.categoryColour)}; color: {categoryInk(j.categoryColour)}">{$t(j.category)}</span>{/if}
              </div>
              {#if j.faultDescription}<p class="mt-1 text-[0.9375rem] leading-snug text-slate-700 line-clamp-2">{j.faultDescription}</p>{/if}
              <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600">
                {#if j.customerName}<span class="inline-flex items-center gap-1.5"><User size={14} class="text-slate-500" /> {firstName(j.customerName)}</span>{/if}
                {#if j.itemBrand}<span>{j.itemBrand}</span>{/if}
                <!-- Only the Finished tab mixes outcomes, so only it needs the badge. -->
                {#if tab === 'finished'}<span class="badge badge-{j.status}">{statusLabel(j.status)}</span>{/if}
                <PatBadge needed={j.needsPat} result={j.patResult} />
              </div>
              <div class="ticket-foot">
                <p class="text-sm flex items-center gap-1.5 {tab === 'waiting' ? WAIT_TONE_CLASS[waitTone(waited)] : 'text-slate-500'}">
                  <Clock size={14} />
                  {#if tab === 'waiting'}{$t('Waiting {duration}', { duration: formatDuration(waited) })}
                  {:else if tab === 'in_progress'}{j.repairerId === myId ? $t('With you for {duration}', { duration: formatDuration(minutesBetween(j.acceptedAt ?? j.createdAt, now)) }) : $t('With {name} for {duration}', { name: firstName(j.repairerName) || $t('someone'), duration: formatDuration(minutesBetween(j.acceptedAt ?? j.createdAt, now)) })}
                  {:else if j.repairerName}{firstName(j.repairerName)}
                  {:else}{$t('Checked in at {time}', { time: new Date(j.createdAt).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' }) })}{/if}
                </p>
                <div class="flex flex-wrap justify-end gap-2">
                  {#if j.status === 'waiting'}
                    {#if isAdmin && repairers.length}
                      <!-- The desk gives the repair to someone. Free people come first. -->
                      <label class="sr-only" for={`give-${j.id}`}>{$t('Give to')}</label>
                      <select id={`give-${j.id}`} class="input !py-1 !text-sm w-auto max-w-[11rem]" bind:value={giveTo[j.id]}>
                        <option value="">{$t('Give to…')}</option>
                        {#if freeNow.length}
                          <optgroup label={$t('Free now')}>
                            {#each freeNow as r (r.id)}<option value={r.id}>{r.displayName}</option>{/each}
                          </optgroup>
                        {/if}
                        {#if busyNow.length}
                          <optgroup label={$t('Busy')}>
                            {#each busyNow as r (r.id)}<option value={r.id}>{r.displayName}</option>{/each}
                          </optgroup>
                        {/if}
                        {#if notHere.length}
                          <optgroup label={$t('Not marked as here')}>
                            {#each notHere as r (r.id)}<option value={r.id}>{r.displayName}</option>{/each}
                          </optgroup>
                        {/if}
                      </select>
                      {#if giveTo[j.id]}
                        <button class="btn-secondary btn-sm" disabled={busyId === j.id} on:click={() => assign(j)}>{$t('Give')}</button>
                      {/if}
                    {/if}
                    <button class="btn-primary btn-sm" disabled={busyId === j.id} on:click={() => start(j)}>{busyId === j.id ? $t('Starting…') : $t('Start this repair')}</button>
                  {:else if j.status === 'offsite'}
                    <a href={`/repairer/job/${j.id}`} class="btn-secondary btn-sm"><House size={14} /> {$t('View')}</a>
                  {:else if j.status === 'awaiting_return'}
                    <button class="btn-primary btn-sm" disabled={busyId === j.id} on:click={() => start(j)}>{$t('They are back: carry on')}</button>
                  {:else if j.status === 'in_progress' && j.repairerId === myId}
                    <a href={`/repairer/job/${j.id}`} class="btn-primary btn-sm">{$t('Carry on')}</a>
                  {:else if j.status === 'in_progress'}
                    {#if confirmTakeOver === j.id}
                      <button class="btn-ghost btn-sm" on:click={() => (confirmTakeOver = null)}>{$t('Cancel')}</button>
                      <button class="btn-primary btn-sm" disabled={busyId === j.id} on:click={() => start(j)}>{$t('Yes, take it over')}</button>
                    {:else}
                      <a href={`/repairer/job/${j.id}`} class="btn-secondary btn-sm">{$t('View')}</a>
                      <button class="btn-secondary btn-sm" on:click={() => (confirmTakeOver = j.id)}>{$t('Take over')}</button>
                    {/if}
                  {:else}
                    <a href={`/repairer/job/${j.id}`} class="btn-secondary btn-sm">{$t('View')}</a>
                  {/if}
                </div>
              </div>
            </TicketCard>
          </li>
        {/each}
      </ol>
    {/if}
  </section>

  <p class="mt-6 text-sm text-slate-500 flex flex-wrap gap-x-4 gap-y-2">
    <a href="/repairer/photos" class="inline-flex items-center gap-1.5 hover:text-slate-800"><Camera size={16} /> {$t('Add photos of this session')}</a>
  </p>
{/if}
