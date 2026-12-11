<script lang="ts">
  import { categoryInk, categoryTint } from '$lib/categoryIcon';
  // Items visitors told us about before a session, soonest session first.
  // A repairer can take one to look into before the day: find the manual, a
  // diagram, a part. Nothing here is a repair yet. It becomes one when the
  // item is checked in at the session, and that is when the repair time starts.
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { api } from '$lib/api';
  import PatBadge from '$lib/components/PatBadge.svelte';
  import TicketCard from '$lib/components/TicketCard.svelte';
  import PersonAvatar from '$lib/components/PersonAvatar.svelte';
  import { firstName, sessionTimes } from '$lib/staff/queue';
  import { CalendarClock, ChevronRight, NotebookPen, Plus, User } from 'lucide-svelte';
  import { t, tNow, dateLocale } from '$lib/i18n';

  interface Item {
    id: string;
    itemDescription: string;
    itemBrand: string | null;
    faultDescription: string;
    customerFirstName: string | null;
    repairerId: string | null;
    repairerName: string | null;
    repairerAvatarUrl?: string | null;
    isMine: boolean;
    hasNotes: boolean;
    categoryId: string | null;
    category: { name: string; colour: string } | null;
    needsPat: boolean;
    event: { id: string; name: string; date: string; startTime: string; endTime: string; status: string };
  }

  type Filter = 'all' | 'mine' | 'free';

  let items: Item[] = [];
  let loading = true;
  let loadError = '';
  let filter: Filter = 'all';
  let busyId: string | null = null;
  let actionError = '';

  async function load() {
    try {
      items = (await api<{ items: Item[] }>('/api/repairer/pre-registrations')).items;
      loadError = '';
    } catch (err: any) {
      loadError = err?.status === 404 ? tNow('Pre-registration is switched off for this cafe.') : err?.message ?? tNow('Could not load the list');
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    try {
      const saved = localStorage.getItem('preregistered.filter');
      if (saved === 'mine' || saved === 'free' || saved === 'all') filter = saved;
    } catch {
      /* private browsing */
    }
    load();
  });

  function setFilter(value: Filter) {
    filter = value;
    try {
      localStorage.setItem('preregistered.filter', value);
    } catch {
      /* fine */
    }
  }

  async function take(item: Item) {
    busyId = item.id;
    actionError = '';
    try {
      await api(`/api/repairer/pre-registrations/${item.id}/claim`, { method: 'PATCH', json: {} });
      goto(`/repairer/pre-registered/${item.id}`);
    } catch (err: any) {
      actionError = err?.message ?? tNow('Could not take that item');
      await load();
    } finally {
      busyId = null;
    }
  }

  $: shown = items.filter((i) => (filter === 'mine' ? i.isMine : filter === 'free' ? !i.repairerId : true));
  // Grouped by session, keeping the soonest first as the server sent them.
  $: groups = shown.reduce<Array<{ event: Item['event']; items: Item[] }>>((list, item) => {
    const last = list[list.length - 1];
    if (last && last.event.id === item.event.id) last.items.push(item);
    else list.push({ event: item.event, items: [item] });
    return list;
  }, []);
  $: mineCount = items.filter((i) => i.isMine).length;
  $: freeCount = items.filter((i) => !i.repairerId).length;

  /** The parts of a date for a small calendar tile: "Sun", "10", "Jan". */
  function tileDate(iso: string): { weekday: string; day: string; month: string } {
    const d = new Date(`${iso}T12:00:00Z`);
    const part = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(dateLocale(), { ...o, timeZone: 'UTC' });
    return { weekday: part({ weekday: 'short' }), day: part({ day: 'numeric' }), month: part({ month: 'short' }) };
  }

  function longDate(iso: string): string {
    return new Date(`${iso}T12:00:00Z`).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  }
</script>

<svelte:head><title>{$t('Pre-registered items')}</title></svelte:head>

<header class="flex flex-wrap items-end justify-between gap-3">
  <div>
    <p class="kicker flex items-center gap-2"><CalendarClock size={14} /> {$t('Before the session')}</p>
    <h1 class="text-2xl md:text-3xl font-bold mt-1">{$t('Pre-registered items')}</h1>
    <p class="mt-1 text-slate-600 max-w-2xl">
      {$t('Visitors have told us about these items before they come. Take one to look into it before the day. The repair starts when the item is checked in at the session.')}
    </p>
  </div>
  {#if !loading && !loadError}
    <a href="/repairer/pre-registered/new" class="btn-primary shrink-0"><Plus size={18} /> {$t('Add an item for a visitor')}</a>
  {/if}
</header>

{#if loading}
  <p class="mt-6 text-slate-500">{$t('Loading…')}</p>
{:else if loadError}
  <div class="card p-6 mt-6 max-w-lg">
    <p class="text-slate-700">{loadError}</p>
    <a href="/repairer" class="btn-secondary mt-4">{$t('Back to the queue')}</a>
  </div>
{:else}
  <div class="mt-5 flex gap-1 rounded-xl bg-slate-200/70 p-1 w-fit max-w-full overflow-x-auto" role="tablist">
    {#each [['all', 'All', items.length], ['free', 'Not taken', freeCount], ['mine', 'Taken by me', mineCount]] as [key, label, n]}
      <button
        role="tab"
        aria-selected={filter === key}
        class="px-3 py-1.5 rounded-lg text-sm whitespace-nowrap {filter === key ? 'bg-white shadow-sm font-semibold text-slate-900' : 'text-slate-600 hover:text-slate-900'}"
        on:click={() => setFilter(String(key) as Filter)}
      >
        {$t(String(label))} <span class="ml-1 text-xs rounded-full px-1.5 py-0.5 {filter === key ? 'bg-slate-100' : 'bg-white/60'}">{n}</span>
      </button>
    {/each}
  </div>

  {#if actionError}<p class="mt-3 text-sm text-rose-700">{actionError}</p>{/if}

  {#if groups.length === 0}
    <div class="card mt-4 p-6 text-center text-slate-500">
      {#if items.length === 0}
        {$t('Nobody has pre-registered an item for an upcoming session yet.')}
      {:else if filter === 'mine'}
        {$t('You have not taken any items yet.')}
      {:else}
        {$t('Every item has been taken.')}
      {/if}
    </div>
  {:else}
    {#each groups as group (group.event.id)}
      {@const tile = tileDate(group.event.date)}
      <section class="mt-8 first:mt-6">
        <div class="flex items-center gap-3">
          <!-- The session's date as a small calendar page. -->
          <span class="flex w-14 shrink-0 flex-col items-center rounded-xl bg-white py-1.5 ring-1 ring-slate-200 shadow-card" aria-hidden="true">
            <span class="text-xs font-semibold text-clay">{tile.weekday}</span>
            <span class="font-display text-2xl font-semibold leading-none text-slate-900">{tile.day}</span>
            <span class="text-xs text-slate-600">{tile.month}</span>
          </span>
          <div class="min-w-0">
            <h2 class="flex flex-wrap items-center gap-x-2 gap-y-1 font-display text-xl font-semibold text-slate-900">
              {longDate(group.event.date)}
              {#if group.event.status === 'active'}<span class="badge badge-active font-sans">{$t('Running now')}</span>{/if}
            </h2>
            <p class="text-sm text-slate-600">{group.event.name}, {sessionTimes(group.event.startTime, group.event.endTime)}</p>
          </div>
        </div>
        <ul class="mt-4 grid lg:grid-cols-2 gap-3">
          {#each group.items as item (item.id)}
            <li>
              <TicketCard highlight={item.isMine} class="h-full">
                <!-- No repair number yet, so the stub says who is looking
                     into it: the question this page is for. -->
                <svelte:fragment slot="stub">
                  {#if item.repairerId}
                    <PersonAvatar name={item.repairerName ?? '?'} avatarUrl={item.repairerAvatarUrl} tone="busy" />
                    <span class="mt-2 px-1 text-xs font-semibold leading-tight text-slate-800 break-words">{item.isMine ? $t('You') : firstName(item.repairerName)}</span>
                  {:else}
                    <span class="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-slate-500" aria-hidden="true"><User size={20} /></span>
                    <span class="mt-2 px-1 text-xs font-semibold leading-tight text-slate-600">{$t('Not taken')}</span>
                  {/if}
                </svelte:fragment>
                <div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <a href={`/repairer/pre-registered/${item.id}`} class="font-display text-lg font-semibold leading-snug text-slate-900 hover:underline underline-offset-2">{item.itemDescription}</a>
                  {#if item.category}<span class="shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold" style="background-color: {categoryTint(item.category.colour)}; color: {categoryInk(item.category.colour)}">{$t(item.category.name)}</span>{/if}
                </div>
                {#if item.faultDescription}<p class="mt-1 text-[0.9375rem] leading-snug text-slate-700 line-clamp-2">{item.faultDescription}</p>{/if}
                <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600">
                  {#if item.customerFirstName}<span class="inline-flex items-center gap-1.5"><User size={14} class="text-slate-500" /> {item.customerFirstName}</span>{/if}
                  {#if item.itemBrand}<span>{item.itemBrand}</span>{/if}
                  <PatBadge needed={item.needsPat} />
                </div>
                <div class="ticket-foot">
                  {#if item.repairerId}
                    {#if item.hasNotes}
                      <p class="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-800"><NotebookPen size={15} /> {$t('Notes written')}</p>
                    {:else}
                      <p class="inline-flex items-center gap-1.5 text-sm text-slate-600"><NotebookPen size={15} /> {$t('No notes yet')}</p>
                    {/if}
                  {:else}
                    <p class="text-sm text-slate-600">{$t('Nobody is looking into this yet.')}</p>
                  {/if}
                  <div class="flex flex-wrap gap-2">
                    {#if item.isMine}
                      <a href={`/repairer/pre-registered/${item.id}`} class="btn-primary btn-sm">{item.hasNotes ? $t('Open your notes') : $t('Add your notes')} <ChevronRight size={16} /></a>
                    {:else if !item.repairerId}
                      <button class="btn-primary btn-sm" disabled={busyId === item.id} on:click={() => take(item)}>{busyId === item.id ? $t('Taking…') : $t('Take this item')}</button>
                      <a href={`/repairer/pre-registered/${item.id}`} class="btn-secondary btn-sm">{$t('View')}</a>
                    {:else}
                      <a href={`/repairer/pre-registered/${item.id}`} class="btn-secondary btn-sm">{item.hasNotes ? $t('Read the notes') : $t('View')}</a>
                    {/if}
                  </div>
                </div>
              </TicketCard>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  {/if}
{/if}
