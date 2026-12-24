<script lang="ts">
  // The admin's home page, built around the question an organiser actually
  // has: "what needs me right now?"
  //
  //   During a session: the queue at a glance, anything waiting too long, who
  //   is working on what, and the buttons to run the day (check someone in,
  //   put the queue on a screen, end the session).
  //   Between sessions: the next session, with a button to start it, and the
  //   repairs still waiting for a visitor to come back with a part.
  //
  // The all-time totals and the activity log are still here, but out of the
  // way. They are for reading, not for doing.
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import { formatDistanceToNowStrict } from 'date-fns';
  import { fr as frDates } from 'date-fns/locale';
  import { t, tNow, dateLocale, locale } from '$lib/i18n';
  import { cafe, loadCafe } from '$lib/stores/cafe';
  import TelemetryChoice from '$lib/components/TelemetryChoice.svelte';
  import GuidesPrompt from '$lib/components/GuidesPrompt.svelte';
  import ListingPicker, { type ListingAnswer } from '$lib/components/ListingPicker.svelte';
  import ScreenLinkDialog from '$lib/components/ScreenLinkDialog.svelte';
  import StartSessionDialog from '$lib/components/StartSessionDialog.svelte';
  import { activityLink, groupActivity } from '$lib/staff/activity';
  import { WAIT_TONE_CLASS, averageRepairMinutes, callNumber, firstName, formatMinutes, minutesBetween, sessionTimes, waitTone, formatDuration } from '$lib/staff/queue';
  import {
    AlertTriangle,
    CalendarPlus,
    ChevronRight,
    House,
    MonitorPlay,
    Package,
    Play,
    Square,
    Tv,
    Undo2,
    UserPlus,
    Users,
    X,
  } from 'lucide-svelte';

  interface DashJob {
    id: string;
    jobNumber: string;
    /** The visitor's numbered card, if the cafe uses them. */
    cardNumber?: number | null;
    itemDescription: string;
    customerName: string | null;
    status: string;
    createdAt: string;
    acceptedAt: string | null;
    completedAt: string | null;
    repairerId: string | null;
    repairerName: string | null;
    category: string | null;
    categoryColour: string | null;
  }

  let data: any = null;
  let loadError = '';
  let now = Date.now();
  let showScreenLink = false;
  let confirmEnd = false;
  let busy = false;

  /** The repair guides card may have a question, so the others wait their turn. */
  let askGuides = true;

  // ── Which repaircafe.org listing is ours ──────────────────────────
  // Asked once per version while no listing is linked, like the question
  // below. The server decides. New hubs answer this in the setup wizard.
  let askListing = false;
  let listingSlug: string | null = null;
  let listingBusy = false;
  let listingDone = '';
  let listingError = '';

  async function loadListingPrompt() {
    try {
      const l = await api<{ shouldPrompt: boolean; available: boolean }>('/api/admin/repaircafe-listing');
      // Only ask when there is something to choose from.
      askListing = l?.shouldPrompt === true && l?.available === true;
    } catch {
      askListing = false;
    }
  }

  const loadListings = (q: string) =>
    api<ListingAnswer>(`/api/admin/repaircafe-listing${q ? `?q=${encodeURIComponent(q)}` : ''}`);

  async function answerListing(action: 'link' | 'not_listed' | 'not_now') {
    listingBusy = true;
    listingError = '';
    try {
      await api('/api/admin/repaircafe-listing', { method: 'PATCH', json: { action, slug: listingSlug } });
      if (action === 'not_now') {
        askListing = false;
        return;
      }
      if (action === 'link') {
        listingDone = tNow('Linked. Your cafe is now picked out on the Worldwide map.');
        // The public pages read the listing from the cafe profile.
        await loadCafe();
      } else {
        listingDone = tNow('Thank you. We will not ask again. You can link a listing later under Settings, Cafe profile.');
      }
      setTimeout(() => (askListing = false), 3000);
    } catch (err: any) {
      listingError = err?.message ?? tNow('That did not save. Please try again.');
    } finally {
      listingBusy = false;
    }
  }

  // ── Sharing our numbers with the project ──────────────────────────
  // Only ever shown when nobody has said yes yet, and only once per version:
  // the server decides, using the version it last asked at.
  let askTelemetry = false;
  let telemetryLevel: 'none' | 'standard' | 'community' = 'standard';
  let telemetryBusy = false;
  let telemetryDone = '';

  async function loadTelemetryPrompt() {
    try {
      const t = await api<{ shouldPrompt: boolean }>('/api/admin/telemetry');
      askTelemetry = t?.shouldPrompt === true;
    } catch {
      askTelemetry = false;
    }
  }

  async function saveTelemetry() {
    telemetryBusy = true;
    try {
      await api('/api/admin/telemetry', { method: 'PATCH', json: { level: telemetryLevel } });
      telemetryDone = telemetryLevel === 'none' ? tNow('Nothing will be sent.') : tNow('Thank you, that really helps.');
      setTimeout(() => (askTelemetry = false), 2200);
    } finally {
      telemetryBusy = false;
    }
  }

  async function dismissTelemetry() {
    askTelemetry = false;
    await api('/api/admin/telemetry/dismiss', { method: 'POST', json: {} }).catch(() => {});
  }

  async function load() {
    try {
      data = await api('/api/admin/dashboard');
      loadError = '';
      now = Date.now();
    } catch (err: any) {
      loadError = err?.message ?? tNow('Could not load the dashboard');
    }
  }

  onMount(() => {
    load();
    void loadTelemetryPrompt();
    void loadListingPrompt();
    const poll = setInterval(load, 20_000);
    const tick = setInterval(() => (now = Date.now()), 30_000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  });

  // The session the "Start this session now?" dialog is open for.
  let starting: any = null;
  let unstartError = '';

  async function unstart(id: string) {
    busy = true;
    unstartError = '';
    try {
      await api(`/api/admin/events/${id}/unstart`, { method: 'POST', json: {} });
      await load();
    } catch (err: any) {
      unstartError = err?.message ?? tNow('Could not save that change');
    } finally {
      busy = false;
    }
  }

  async function endSession(id: string) {
    busy = true;
    try {
      await api(`/api/admin/events/${id}/complete`, { method: 'POST', json: {} });
      confirmEnd = false;
      await load();
    } finally {
      busy = false;
    }
  }

  function longDate(iso: string): string {
    return new Date(`${iso}T12:00:00Z`).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  }
  function shortDate(iso: string): string {
    return new Date(`${iso}T12:00:00Z`).toLocaleDateString(dateLocale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  }
  function isToday(iso: string): boolean {
    const d = new Date();
    const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return iso === local;
  }

  $: jobs = (data?.activeJobs ?? []) as DashJob[];
  $: waiting = jobs.filter((j) => j.status === 'waiting');
  $: inProgress = jobs.filter((j) => j.status === 'in_progress');
  $: fixed = jobs.filter((j) => j.status === 'completed');
  $: notFixed = jobs.filter((j) => j.status === 'cannot_repair');
  $: paused = jobs.filter((j) => j.status === 'awaiting_return');
  $: takenHome = jobs.filter((j) => j.status === 'offsite');
  $: overdue = waiting.filter((j) => minutesBetween(j.createdAt, now) >= 30);
  $: typicalRepair = averageRepairMinutes(jobs);
  $: longestWaiting = waiting.length ? waiting.reduce((a, b) => (a.createdAt <= b.createdAt ? a : b)) : null;
  $: segments = [
    { label: 'Waiting', n: waiting.length, cls: 'bg-amber-400' },
    { label: 'Being repaired', n: inProgress.length, cls: 'bg-blue-500' },
    { label: 'Fixed', n: fixed.length, cls: 'bg-emerald-500' },
    { label: 'Could not fix', n: notFixed.length, cls: 'bg-rose-400' },
    { label: 'Coming back', n: paused.length, cls: 'bg-violet-400' },
    { label: 'Taken home', n: takenHome.length, cls: 'bg-sky-400' },
  ];
  $: segmentTotal = Math.max(1, segments.reduce((n, s) => n + s.n, 0));
  $: todayPlanned = !data?.activeEvent ? (data?.upcomingEvents ?? []).find((e: any) => isToday(e.date)) ?? null : null;
  $: nextPlanned = !data?.activeEvent && !todayPlanned ? data?.upcomingEvents?.[0] ?? null : null;
</script>

<svelte:head><title>{$t('Dashboard')}</title></svelte:head>

<div class="flex flex-wrap items-end justify-between gap-3 mb-5">
  <div>
    <h1 class="text-2xl font-bold">{$t('Dashboard')}</h1>
    <p class="text-sm text-slate-500">{new Date().toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
  </div>
  <div class="flex flex-wrap gap-2">
    <a href="/admin/events/new" class="btn-secondary btn-sm"><CalendarPlus size={16} /> {$t('Plan a session')}</a>
  </div>
</div>

<!-- Not while a session is running: the desk has better things to look at
     than a one-off setup question. It comes back after the session. -->
{#if data && !data.activeEvent}
  <GuidesPrompt bind:asking={askGuides} />
{/if}

{#if askListing && !askGuides && !data?.activeEvent}
  <!-- Quiet by design, like the card below: part of the page, not a dialog. -->
  <section class="card p-5 mb-5 ring-brand-200 bg-brand-50/40 relative">
    <button class="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-slate-700" type="button" aria-label={$t('Not now')} on:click={() => answerListing('not_now')}>
      <X size={16} />
    </button>
    {#if listingDone}
      <p class="text-sm text-emerald-800 font-medium">{listingDone}</p>
    {:else}
      <h2 class="font-semibold text-slate-900 pr-8">{$t('Is your cafe on repaircafe.org?')}</h2>
      <p class="mt-1 text-sm text-slate-600 max-w-2xl">
        {$t('Link your cafe\'s page on repaircafe.org. Your cafe is then picked out on the Worldwide map, and "Repair Cafes near us" is measured from it. If you share your numbers on the community map, it also puts your pin in the right place.')}
      </p>
      <div class="mt-4 max-w-2xl">
        <ListingPicker load={loadListings} bind:selected={listingSlug} />
      </div>
      {#if listingError}<p class="mt-3 text-sm text-rose-700">{listingError}</p>{/if}
      <div class="mt-4 flex flex-wrap gap-2">
        <button class="btn-primary btn-sm" type="button" disabled={listingBusy || !listingSlug} on:click={() => answerListing('link')}>
          {$t('This is us')}
        </button>
        <button class="btn-secondary btn-sm" type="button" disabled={listingBusy} on:click={() => answerListing('not_listed')}>
          {$t("We're not listed")}
        </button>
        <button class="btn-ghost btn-sm" type="button" disabled={listingBusy} on:click={() => answerListing('not_now')}>{$t('Not now')}</button>
      </div>
    {/if}
  </section>
{/if}

{#if askTelemetry && (!askGuides || data?.activeEvent)}
  <!-- Quiet by design: a card in the flow of the page, not a dialog over it. -->
  <section class="card p-5 mb-5 ring-brand-200 bg-brand-50/40 relative">
    <button class="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-slate-700" type="button" aria-label={$t('Not now')} on:click={dismissTelemetry}>
      <X size={16} />
    </button>
    {#if telemetryDone}
      <p class="text-sm text-emerald-800 font-medium">{telemetryDone}</p>
    {:else}
      <TelemetryChoice bind:level={telemetryLevel} cafeName={$cafe?.name ?? $t('Your Repair Café')} />
      <div class="mt-4 flex flex-wrap gap-2">
        <button class="btn-primary btn-sm" type="button" disabled={telemetryBusy} on:click={saveTelemetry}>
          {telemetryLevel === 'none' ? $t('Save') : $t('Yes, share our numbers')}
        </button>
        <button class="btn-ghost btn-sm" type="button" on:click={dismissTelemetry}>{$t('Not now')}</button>
      </div>
    {/if}
  </section>
{/if}

{#if !data}
  <p class="text-slate-500">{loadError || $t('Loading…')}</p>
{:else}
  <div class="grid lg:grid-cols-3 gap-5 items-start">
    <!-- ── Left: today ───────────────────────────────────────────── -->
    <div class="lg:col-span-2 space-y-5">
      {#if data.activeEvent}
        <section class="card p-5 md:p-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="kicker flex items-center gap-2"><span class="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span> {$t('Session running')}</p>
              <h2 class="text-xl md:text-2xl font-semibold mt-1">{data.activeEvent.name}</h2>
              <p class="text-sm text-slate-600">{data.activeEvent.venueName} · {sessionTimes(data.activeEvent.startTime, data.activeEvent.endTime)}</p>
            </div>
            <a href={`/admin/events/${data.activeEvent.id}`} class="text-sm text-brand-700 hover:underline">{$t('Session details')}</a>
          </div>

          <!-- The day so far, as one bar. -->
          <div class="mt-5 h-3 rounded-full bg-slate-100 overflow-hidden flex" aria-hidden="true">
            {#each segments as s}
              {#if s.n}<div class={s.cls} style="width: {(s.n / segmentTotal) * 100}%"></div>{/if}
            {/each}
          </div>
          <dl class="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><dt class="text-xs text-slate-500 flex items-center gap-1.5"><span class="status-dot status-dot-waiting"></span> {$t('Waiting')}</dt><dd class="text-2xl font-bold">{waiting.length}</dd></div>
            <div><dt class="text-xs text-slate-500 flex items-center gap-1.5"><span class="status-dot status-dot-in_progress"></span> {$t('Being repaired')}</dt><dd class="text-2xl font-bold">{inProgress.length}</dd></div>
            <div><dt class="text-xs text-slate-500 flex items-center gap-1.5"><span class="status-dot status-dot-completed"></span> {$t('Fixed')}</dt><dd class="text-2xl font-bold">{fixed.length}</dd></div>
            <div><dt class="text-xs text-slate-500 flex items-center gap-1.5"><span class="status-dot status-dot-cannot_repair"></span> {$t('Could not fix')}</dt><dd class="text-2xl font-bold">{notFixed.length}</dd></div>
          </dl>
          {#if longestWaiting || typicalRepair !== null}
            <!-- The longest wait now, by name, rather than an average that
                 could sit right above someone who has waited far longer. -->
            <p class="mt-3 text-sm text-slate-600">
              {#if longestWaiting}{$t('Longest wait now:')} <strong>{formatDuration(minutesBetween(longestWaiting.createdAt, now))}</strong> ({longestWaiting.itemDescription}).{/if}
              {#if typicalRepair !== null} {$t('A repair takes about')} <strong>{formatDuration(typicalRepair)}</strong>.{/if}
            </p>
          {/if}

          <div class="mt-5 flex flex-wrap gap-2">
            <a href="/repairer/checkin" class="btn-primary btn-sm"><UserPlus size={16} /> {$t('Check in a visitor')}</a>
            <!-- The sign-in sheet for repairers, and giving out repairs. -->
            <a href="/desk" class="btn-secondary btn-sm"><Users size={16} /> {$t('Who’s here today?')}</a>
            <!-- One button for the screen. The screen's own page has "Show on
                 a screen" for putting it on a TV, so the dashboard does not
                 need a second, similar-sounding button. -->
            <a href="/admin/board" class="btn-secondary btn-sm"><MonitorPlay size={16} /> {$t('Waiting-room screen')}</a>
            {#if confirmEnd}
              <span class="inline-flex items-center gap-2 text-sm">
                <span class="text-slate-700">{waiting.length + inProgress.length ? $t('{n} still open. End anyway?', { n: waiting.length + inProgress.length }) : $t('End the session?')}</span>
                <button class="btn-ghost btn-sm" on:click={() => (confirmEnd = false)}>{$t('No')}</button>
                <button class="btn-danger btn-sm" disabled={busy} on:click={() => endSession(data.activeEvent.id)}>{$t('Yes, end it')}</button>
              </span>
            {:else}
              <button class="btn-danger-outline btn-sm ml-auto" on:click={() => (confirmEnd = true)}><Square size={14} /> {$t('End session')}</button>
            {/if}
          </div>

          <!-- A session started by mistake (often one planned for another day)
               can go back to planned while nothing has been recorded at it. -->
          {#if jobs.length === 0}
            <div class="mt-4 rounded-xl px-4 py-3 text-sm flex flex-wrap items-center gap-3 {isToday(data.activeEvent.date) ? 'bg-slate-50 ring-1 ring-slate-200 text-slate-700' : 'bg-amber-50 ring-1 ring-amber-200 text-amber-900'}">
              <p class="flex-1 min-w-[12rem]">
                {#if !isToday(data.activeEvent.date)}{$t('This session is on {date}, not today.', { date: longDate(data.activeEvent.date) })} {/if}{$t('Started by mistake? Nothing has been recorded yet, so you can put it back to planned.')}
              </p>
              <button class="btn-secondary btn-sm" disabled={busy} on:click={() => unstart(data.activeEvent.id)}><Undo2 size={14} /> {$t('Undo start')}</button>
              {#if unstartError}<p class="w-full text-rose-700">{unstartError}</p>{/if}
            </div>
          {/if}
        </section>

        {#if overdue.length || (waiting.length && !inProgress.length)}
          <section class="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-4 md:p-5">
            <h2 class="font-semibold text-amber-900 flex items-center gap-2"><AlertTriangle size={18} /> {$t('Needs a look')}</h2>
            <ul class="mt-2 space-y-1 text-sm text-amber-900">
              {#if waiting.length && !inProgress.length}
                <li>{$t('{n} waiting and nobody repairing. Is everyone on a break?', { n: waiting.length })}</li>
              {/if}
              {#each overdue as j}
                <li><a class="underline underline-offset-2" href={`/admin/repairs/${j.id}`}>{j.itemDescription}</a> {$t('({number}) has waited {duration}.', { number: j.jobNumber, duration: formatDuration(minutesBetween(j.createdAt, now)) })}</li>
              {/each}
            </ul>
          </section>
        {/if}

        <div class="grid md:grid-cols-2 gap-5">
          <section class="card">
            <h2 class="px-4 pt-4 pb-2 font-semibold flex items-center justify-between">{$t('Waiting next')} <span class="text-sm font-normal text-slate-500">{waiting.length}</span></h2>
            {#if waiting.length}
              <ol class="divide-y divide-slate-100">
                {#each waiting.slice(0, 6) as j, i}
                  {@const m = minutesBetween(j.createdAt, now)}
                  <li>
                    <a href={`/admin/repairs/${j.id}`} class="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                      <span class="ticket-chip">{callNumber(j.cardNumber, j.jobNumber)}</span>
                      <span class="min-w-0 flex-1">
                        <span class="block text-sm font-semibold text-slate-900 truncate">{j.itemDescription}</span>
                        <span class="block text-xs text-slate-600 truncate">{#if i === 0}<span class="font-semibold text-amber-800">{$t('Next')}</span>{#if j.category}{', '}{/if}{/if}{#if j.category}{$t(j.category)}{/if}</span>
                      </span>
                      <span class="text-xs shrink-0 {WAIT_TONE_CLASS[waitTone(m)]}">{formatMinutes(m)}</span>
                    </a>
                  </li>
                {/each}
              </ol>
              {#if waiting.length > 6}<p class="px-4 py-2 text-xs text-slate-500">{$t('and {n} more', { n: waiting.length - 6 })}</p>{/if}
            {:else}
              <p class="px-4 pb-4 text-sm text-slate-500">{$t('Nobody is waiting.')}</p>
            {/if}
          </section>

          <section class="card">
            <h2 class="px-4 pt-4 pb-2 font-semibold flex items-center justify-between">{$t('Being repaired')} <span class="text-sm font-normal text-slate-500">{inProgress.length}</span></h2>
            {#if inProgress.length}
              <ul class="divide-y divide-slate-100">
                {#each inProgress as j}
                  <li>
                    <a href={`/admin/repairs/${j.id}`} class="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                      <span class="ticket-chip">{callNumber(j.cardNumber, j.jobNumber)}</span>
                      <span class="min-w-0 flex-1">
                        <span class="block text-sm font-semibold text-slate-900 truncate">{j.itemDescription}</span>
                        <span class="block text-xs text-slate-600 truncate">{$t('With {name}', { name: firstName(j.repairerName) || $t('someone') })}</span>
                      </span>
                      <span class="text-xs text-slate-500 shrink-0">{formatMinutes(minutesBetween(j.acceptedAt ?? j.createdAt, now))}</span>
                    </a>
                  </li>
                {/each}
              </ul>
            {:else}
              <p class="px-4 pb-4 text-sm text-slate-500">{$t('Nothing is being repaired.')}</p>
            {/if}
          </section>
        </div>
      {:else if todayPlanned}
        <section class="card p-6 ring-2 ring-brand-200">
          <p class="kicker text-brand-700">{$t('Today')}</p>
          <h2 class="text-xl md:text-2xl font-semibold mt-1">{todayPlanned.name}</h2>
          <p class="text-sm text-slate-600">{todayPlanned.venueName} · {sessionTimes(todayPlanned.startTime, todayPlanned.endTime)}</p>
          <p class="mt-3 text-slate-700">{$t('Start the session when the doors open. Visitors can check in, and repairers see the queue.')}</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <button class="btn-primary" disabled={busy} on:click={() => (starting = todayPlanned)}><Play size={18} /> {$t('Start the session')}</button>
            <button class="btn-secondary" on:click={() => (showScreenLink = true)}><Tv size={18} /> {$t('Put the waiting-room screen on a TV')}</button>
          </div>
        </section>
      {:else if nextPlanned}
        <section class="card p-6">
          <p class="kicker">{$t('Next session')}</p>
          <h2 class="text-xl md:text-2xl font-semibold mt-1">{longDate(nextPlanned.date)}</h2>
          <p class="text-sm text-slate-600">{nextPlanned.name} · {nextPlanned.venueName} · {sessionTimes(nextPlanned.startTime, nextPlanned.endTime)}</p>
          {#if !nextPlanned.isPublished}
            <p class="mt-3 text-sm text-amber-800">{$t('This session is not on the website yet.')} <a class="underline" href={`/admin/events/${nextPlanned.id}`}>{$t('Publish it')}</a> {$t('so people know to come.')}</p>
          {/if}
          <div class="mt-4 flex flex-wrap gap-2">
            <a href={`/admin/events/${nextPlanned.id}`} class="btn-secondary btn-sm">{$t('Session details')}</a>
            <button class="btn-ghost btn-sm" disabled={busy} on:click={() => (starting = nextPlanned)}>{$t('Start it now instead')}</button>
          </div>
        </section>
      {:else}
        <section class="card p-6">
          <h2 class="text-xl font-semibold">{$t('No sessions planned')}</h2>
          <p class="mt-2 text-slate-600">{$t('Plan your next session so it appears on the website and visitors can check in on the day.')}</p>
          <a href="/admin/events/new" class="btn-primary mt-4"><CalendarPlus size={18} /> {$t('Plan a session')}</a>
        </section>
      {/if}

      <section class="card">
        <h2 class="px-4 pt-4 pb-2 font-semibold">{$t('Recent activity')}</h2>
        <ul class="divide-y divide-slate-100">
          {#each groupActivity(data.recentActivity).slice(0, 10) as d}
            {@const a = d.a}
            {@const link = activityLink(a)}
            <li class="px-4 py-2.5 text-sm flex justify-between items-baseline gap-3">
              <span class="text-slate-700 min-w-0">
                {#if d.who}<span class="font-semibold text-slate-900">{d.who}</span>{/if}
                {#if link}<a href={link} class="hover:underline">{d.rest}</a>{:else}{d.rest}{/if}
              </span>
              <span class="text-slate-500 text-xs whitespace-nowrap shrink-0" title={new Date(a.createdAt).toLocaleString()}>
                {formatDistanceToNowStrict(new Date(a.createdAt), { addSuffix: true, locale: $locale === 'fr' ? frDates : undefined })}
              </span>
            </li>
          {:else}
            <li class="px-4 py-3 text-sm text-slate-500">{$t('Nothing yet.')}</li>
          {/each}
        </ul>
      </section>
    </div>

    <!-- ── Right: what is coming, and what is outstanding ─────────── -->
    <aside class="space-y-5">
      <section class="card">
        <div class="px-4 pt-4 pb-2 flex items-center justify-between">
          <h2 class="font-semibold">{$t('Coming up')}</h2>
          <a href="/admin/events" class="text-sm text-brand-700 hover:underline">{$t('All sessions')}</a>
        </div>
        {#if data.upcomingEvents?.length}
          <ul class="divide-y divide-slate-100">
            {#each data.upcomingEvents as e}
              <li>
                <a href={`/admin/events/${e.id}`} class="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                  <span class="w-12 shrink-0 text-center rounded-lg bg-slate-50 ring-1 ring-slate-200 py-1">
                    <span class="block text-xs uppercase text-slate-600">{shortDate(e.date).split(' ')[0]}</span>
                    <span class="block text-lg font-bold leading-none">{shortDate(e.date).split(' ')[1]}</span>
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-medium truncate">{e.name}</span>
                    <span class="block text-xs text-slate-500 truncate">{shortDate(e.date).split(' ').slice(2).join(' ')} · {sessionTimes(e.startTime, e.endTime)}</span>
                  </span>
                  {#if !e.isPublished}<span class="badge badge-scheduled shrink-0">{$t('Draft')}</span>{/if}
                  <ChevronRight size={16} class="text-slate-300 shrink-0" />
                </a>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="px-4 pb-4 text-sm text-slate-500">{$t('Nothing planned.')} <a class="underline" href="/admin/events/new">{$t('Plan a session')}</a>.</p>
        {/if}
      </section>

      {#if data.offsite?.length}
        <section class="card">
          <h2 class="px-4 pt-4 pb-1 font-semibold flex items-center gap-2"><House size={18} class="text-sky-700" /> {$t('Taken home by repairers')}</h2>
          <p class="px-4 text-xs text-slate-500">{$t('Offsite until they come back. They stay here until someone carries on with them.')}</p>
          <ul class="mt-2 divide-y divide-slate-100">
            {#each data.offsite as j}
              <li>
                <a href={`/admin/repairs/${j.id}`} class="block px-4 py-2.5 hover:bg-slate-50">
                  <span class="block text-sm font-medium truncate">{j.itemDescription}</span>
                  <span class="block text-xs text-slate-500 truncate">{j.jobNumber} · {shortDate(j.eventDate)}{#if j.repairerName}{' · '}{$t('with {name}', { name: firstName(j.repairerName) })}{/if}{#if j.customerName}{' · '}{$t('for {name}', { name: firstName(j.customerName) })}{/if}</span>
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      {#if data.awaitingReturn?.length}
        <section class="card">
          <h2 class="px-4 pt-4 pb-1 font-semibold flex items-center gap-2"><Package size={18} class="text-violet-600" /> {$t('Coming back with a part')}</h2>
          <p class="px-4 text-xs text-slate-500">{$t('Paused until the visitor returns. They stay here until someone finishes them.')}</p>
          <ul class="mt-2 divide-y divide-slate-100">
            {#each data.awaitingReturn as j}
              <li>
                <a href={`/admin/repairs/${j.id}`} class="block px-4 py-2.5 hover:bg-slate-50">
                  <span class="block text-sm font-medium truncate">{j.itemDescription}</span>
                  <span class="block text-xs text-slate-500 truncate">{j.jobNumber} · {shortDate(j.eventDate)}{#if j.customerName}{' · '}{firstName(j.customerName)}{/if}</span>
                </a>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      <section class="card p-4">
        <h2 class="font-semibold">{$t('Since you started')}</h2>
        <dl class="mt-3 grid grid-cols-2 gap-3">
          <div><dt class="text-xs text-slate-500">{$t('Repairs')}</dt><dd class="text-xl font-bold">{data.stats.totalRepairs}</dd></div>
          <div><dt class="text-xs text-slate-500">{$t('Sessions')}</dt><dd class="text-xl font-bold">{data.stats.totalEvents}</dd></div>
          <div><dt class="text-xs text-slate-500">{$t('CO₂ saved')}</dt><dd class="text-xl font-bold">{Math.round(Number(data.stats.totalSavingsKg)).toLocaleString(dateLocale())}<span class="text-sm font-medium"> kg</span></dd></div>
          <div><dt class="text-xs text-slate-500">{$t('Volunteers')}</dt><dd class="text-xl font-bold">{data.stats.activeRepairers}</dd></div>
        </dl>
        <a href="/admin/stats" class="mt-3 inline-block text-sm text-brand-700 hover:underline">{$t('All the statistics')}</a>
      </section>
    </aside>
  </div>
{/if}

{#if starting}
  <StartSessionDialog
    session={starting}
    on:close={() => (starting = null)}
    on:published={load}
    on:started={async () => {
      starting = null;
      await load();
    }}
  />
{/if}

{#if showScreenLink}
  <ScreenLinkDialog on:close={() => (showScreenLink = false)} />
{/if}
