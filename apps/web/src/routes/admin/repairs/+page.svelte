<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { api, download } from '$lib/api';
  import { dateLocale, t, tNow } from '$lib/i18n';
  import { formatDuration, minutesBetween, statusLabel, WAIT_TONE_CLASS, waitTone } from '$lib/staff/queue';
  import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown } from 'lucide-svelte';
  import { relativeDay } from '$lib/dates';

  /** newest, oldest, job_asc or job_desc. The server sorts, so paging works. */
  type Sort = 'newest' | 'oldest' | 'job_asc' | 'job_desc';
  let sort: Sort = 'newest';
  let now = Date.now();

  let categories: any[] = [];
  let users: any[] = [];
  let events: any[] = [];

  let filters = {
    eventId: '',
    repairerId: '',
    categoryId: '',
    status: '',
    from: '',
    to: '',
    search: '',
  };
  let data: { data: any[]; meta: any } | null = null;
  let pageNum = 1;

  async function load() {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v) params.set(k, v);
    params.set('page', String(pageNum));
    params.set('perPage', '25');
    if (sort !== 'newest') params.set('sort', sort);
    data = await api(`/api/admin/repairs?${params}`);
    now = Date.now();
  }

  /** Click a heading to sort by it. A second click turns the order round. */
  function sortBy(column: 'checkedIn' | 'job' | 'waited') {
    if (column === 'job') sort = sort === 'job_asc' ? 'job_desc' : 'job_asc';
    else if (column === 'waited') sort = 'oldest';
    else sort = sort === 'newest' ? 'oldest' : 'newest';
    try {
      localStorage.setItem('repairs.sort', sort);
    } catch {
      /* private browsing */
    }
    pageNum = 1;
    load();
  }
  type AriaSort = 'ascending' | 'descending' | 'none';
  let checkedInSort: AriaSort = 'descending';
  let jobSort: AriaSort = 'none';
  $: checkedInSort = sort === 'newest' ? 'descending' : sort === 'oldest' ? 'ascending' : 'none';
  $: jobSort = sort === 'job_asc' ? 'ascending' : sort === 'job_desc' ? 'descending' : 'none';

  /** How long someone waited for a repairer, or has waited so far. */
  function waited(r: any): number | null {
    if (r.status === 'waiting') return minutesBetween(r.createdAt, now);
    if (r.acceptedAt) return minutesBetween(r.createdAt, new Date(r.acceptedAt).getTime());
    return null;
  }

  function clock(iso: string): string {
    return new Date(iso).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
  }

  onMount(async () => {
    [categories, users, events] = await Promise.all([
      api('/api/admin/skill-categories'),
      api('/api/admin/users'),
      api('/api/admin/events'),
    ]);
    // Default the event filter to the currently-active event (if any) so
    // staff don't have to hunt for it during an event night.
    const active = events.find((e: any) => e.status === 'active');
    if (active) filters.eventId = active.id;
    try {
      const saved = localStorage.getItem('repairs.sort');
      if (saved === 'oldest' || saved === 'job_asc' || saved === 'job_desc') sort = saved;
    } catch {
      /* private browsing */
    }
    load();
    // During a session the list changes all the time, so keep it fresh.
    if (active) {
      poll = setInterval(() => {
        if (document.visibilityState === 'visible') load();
      }, 30_000);
    }
  });
  let poll: ReturnType<typeof setInterval> | null = null;
  onDestroy(() => {
    if (poll) clearInterval(poll);
  });

  function reset() {
    filters = { eventId: '', repairerId: '', categoryId: '', status: '', from: '', to: '', search: '' };
    pageNum = 1;
    load();
  }

  // Filters apply as soon as they change. There used to be an Apply button,
  // and a changed filter that did nothing until it was pressed looked broken.
  function applyNow() {
    pageNum = 1;
    load();
  }
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  function searchSoon() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(applyNow, 350);
  }
  // The rarely used filters sit behind "More filters", and open by
  // themselves when one of them is in use.
  let moreFilters = false;
  $: moreInUse = !!(filters.repairerId || filters.categoryId || filters.from || filters.to);
  $: anyFilter = moreInUse || !!(filters.eventId || filters.status || filters.search);

  let exportError = '';

  async function saveExport(path: string, filename: string) {
    exportError = '';
    try {
      await download(path, filename);
    } catch (err: any) {
      exportError = err?.message ?? tNow('The export could not be downloaded. Please try again.');
    }
  }

  function exportCsv() {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v) params.set(k, v);
    void saveExport(`/api/admin/repairs/export.csv?${params}`, 'repairs.csv');
  }

  /**
   * Every finished repair in the Open Repair Data Standard, for sharing with
   * the Open Repair Alliance. It ignores the filters: the Alliance wants the
   * whole record.
   */
  function exportOrds() {
    void saveExport('/api/admin/repairs/export.ords.csv', 'repairs-ords.csv');
  }


  // The desk gives waiting repairs to repairers from here as well as from the
  // Repair queue. It takes two steps (choose a name, then press Give), so a
  // stray tap or scroll cannot hand an item to someone by mistake, which the
  // old one-step dropdown on every row could.
  $: assignable = users
    .filter((u) => u.isActive && (u.role === 'repairer' || u.role === 'admin' || u.role === 'super_admin'))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
  let giveTo: Record<string, string> = {};
  let givingId: string | null = null;
  let giveError = '';
  async function give(row: any) {
    const userId = giveTo[row.id];
    if (!userId) return;
    givingId = row.id;
    giveError = '';
    try {
      await api(`/api/repairer/jobs/${row.id}/assign`, { method: 'PATCH', json: { userId } });
      giveTo = { ...giveTo, [row.id]: '' };
      await load();
    } catch (e: any) {
      giveError = e?.message ?? tNow('Could not give that repair to them');
    } finally {
      givingId = null;
    }
  }
</script>

<svelte:head><title>{$t('All repairs')}</title></svelte:head>

<div class="flex justify-between items-center gap-2">
  <h1 class="text-2xl font-bold">{$t('All repairs')}</h1>
  <div class="flex gap-2">
    <a href="/repairer/checkin" class="btn-primary">{$t('Add a repair')}</a>
    <button class="btn-secondary" on:click={exportCsv}>{$t('Download as a spreadsheet')}</button>
    <button
      class="btn-secondary"
      on:click={exportOrds}
      title={$t('Every finished repair, in the format the Open Repair Alliance uses')}
    >{$t('Open Repair export')}</button>
  </div>
</div>

{#if exportError}<p class="mt-3 text-sm text-rose-700">{exportError}</p>{/if}

<div class="card p-4 mt-4 text-sm">
  <div class="grid sm:grid-cols-3 gap-3">
    <label class="block">
      <span class="label">{$t('Search')}</span>
      <input class="input" type="search" placeholder={$t('Item, name or number')} bind:value={filters.search} on:input={searchSoon} />
    </label>
    <label class="block">
      <span class="label">{$t('Session')}</span>
      <select class="input" bind:value={filters.eventId} on:change={applyNow}>
        <option value="">{$t('All sessions')}</option>
        {#each events as e}<option value={e.id}>{relativeDay(e.date, { year: true })}: {e.name}</option>{/each}
      </select>
    </label>
    <label class="block">
      <span class="label">{$t('Status')}</span>
      <select class="input" bind:value={filters.status} on:change={applyNow}>
        <option value="">{$t('Any status')}</option>
        <option value="waiting">{statusLabel('waiting')}</option>
        <option value="in_progress">{statusLabel('in_progress')}</option>
        <option value="completed">{statusLabel('completed')}</option>
        <option value="cannot_repair">{statusLabel('cannot_repair')}</option>
        <option value="awaiting_return">{statusLabel('awaiting_return')}</option>
        <option value="offsite">{statusLabel('offsite')}</option>
      </select>
    </label>
  </div>

  {#if moreFilters || moreInUse}
    <div class="mt-3 grid sm:grid-cols-2 md:grid-cols-4 gap-3">
      <label class="block">
        <span class="label">{$t('Repairer')}</span>
        <select class="input" bind:value={filters.repairerId} on:change={applyNow}>
          <option value="">{$t('All repairers')}</option>
          {#each users as u}<option value={u.id}>{u.displayName}</option>{/each}
        </select>
      </label>
      <label class="block">
        <span class="label">{$t('Category')}</span>
        <select class="input" bind:value={filters.categoryId} on:change={applyNow}>
          <option value="">{$t('All categories')}</option>
          {#each categories as c}<option value={c.id}>{$t(c.name)}</option>{/each}
        </select>
      </label>
      <label class="block">
        <span class="label">{$t('From')}</span>
        <input class="input" type="date" bind:value={filters.from} on:change={applyNow} />
      </label>
      <label class="block">
        <span class="label">{$t('To')}</span>
        <input class="input" type="date" bind:value={filters.to} on:change={applyNow} />
      </label>
    </div>
  {/if}

  <div class="mt-3 flex flex-wrap gap-2">
    {#if !moreInUse}
      <button type="button" class="btn-ghost btn-sm" aria-expanded={moreFilters} on:click={() => (moreFilters = !moreFilters)}>
        <ChevronDown size={16} class={moreFilters ? 'rotate-180' : ''} /> {moreFilters ? $t('Fewer filters') : $t('More filters')}
      </button>
    {/if}
    {#if anyFilter}
      <button type="button" class="btn-ghost btn-sm" on:click={reset}>{$t('Clear filters')}</button>
    {/if}
  </div>
</div>

{#if data}
  <div class="card mt-4 overflow-x-auto">
    <table class="w-full text-sm">
      <thead class="bg-slate-50 text-left text-slate-600">
        <tr>
          <th class="px-3 py-2" aria-sort={checkedInSort}>
            <button class="inline-flex items-center gap-1 font-semibold hover:text-slate-900" on:click={() => sortBy('checkedIn')} title={$t('Sort by when the item was checked in')}>
              {$t('Checked in')}
              {#if sort === 'newest'}<ArrowDown size={14} />{:else if sort === 'oldest'}<ArrowUp size={14} />{:else}<ArrowUpDown size={14} class="text-slate-500" />{/if}
            </button>
          </th>
          <th class="px-3 py-2" aria-sort={jobSort}>
            <button class="inline-flex items-center gap-1 font-semibold hover:text-slate-900" on:click={() => sortBy('job')} title={$t('Sort by number')}>
              {$t('Number')}
              {#if sort === 'job_asc'}<ArrowUp size={14} />{:else if sort === 'job_desc'}<ArrowDown size={14} />{:else}<ArrowUpDown size={14} class="text-slate-500" />{/if}
            </button>
          </th>
          <th class="px-3 py-2">
            <button class="inline-flex items-center gap-1 font-semibold hover:text-slate-900" on:click={() => sortBy('waited')} title={$t('Show who has waited longest first')}>
              {$t('Waited')}
              {#if sort === 'oldest'}<ArrowUp size={14} />{:else}<ArrowUpDown size={14} class="text-slate-500" />{/if}
            </button>
          </th>
          <th class="px-3 py-2">{$t('Item')}</th>
          <th class="px-3 py-2">{$t('Visitor')}</th>
          <th class="px-3 py-2">{$t('Repairer')}</th>
          <th class="px-3 py-2">{$t('Where it is up to')}</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100">
        {#each data.data as r}
          {@const w = waited(r)}
          <tr>
            <td class="px-3 py-2 whitespace-nowrap">{relativeDay(r.eventDate)} <span class="text-slate-600">{clock(r.createdAt)}</span></td>
            <td class="px-3 py-2 tabular-nums whitespace-nowrap"><a href={`/admin/repairs/${r.id}`} class="text-brand-700 hover:underline">{r.jobNumber}</a></td>
            <td class="px-3 py-2 whitespace-nowrap {r.status === 'waiting' && w !== null ? WAIT_TONE_CLASS[waitTone(w)] : 'text-slate-600'}">
              {#if w === null}-{:else if r.status === 'waiting'}{$t('{duration} so far', { duration: formatDuration(w) })}{:else}{formatDuration(w)}{/if}
            </td>
            <td class="px-3 py-2"><a href={`/admin/repairs/${r.id}`} class="font-medium text-slate-900 hover:text-brand-700 hover:underline">{r.itemDescription}</a></td>
            <td class="px-3 py-2">{r.customerName ?? '-'}</td>
            <td class="px-3 py-2">
              {#if r.repairerName}{r.repairerName}{:else if r.status !== 'waiting'}<span class="text-slate-600">{$t('Not taken yet')}</span>{/if}
              {#if r.status === 'waiting'}
                <!-- Waiting items can be given to someone here, in two steps. -->
                <div class="flex items-center gap-2 {r.repairerName ? 'mt-1' : ''}">
                  <label class="sr-only" for={`give-${r.id}`}>{$t('Give to')}</label>
                  <select id={`give-${r.id}`} class="input !py-1 !text-sm w-auto max-w-[11rem]" bind:value={giveTo[r.id]}>
                    <option value="">{r.repairerName ? $t('Give to someone else…') : $t('Give to…')}</option>
                    {#each assignable as u (u.id)}<option value={u.id}>{u.displayName}</option>{/each}
                  </select>
                  {#if giveTo[r.id]}
                    <button class="btn-secondary btn-sm" disabled={givingId === r.id} on:click={() => give(r)}>{$t('Give')}</button>
                  {/if}
                </div>
              {/if}
            </td>
            <td class="px-3 py-2"><span class="badge badge-{r.status}">{statusLabel(r.status)}</span></td>
          </tr>
        {:else}
          <tr><td colspan="7" class="px-3 py-6 text-center text-slate-500">{$t('No matching repairs')}</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
  <div class="mt-3 flex items-center justify-between text-sm text-slate-600">
    <span>{$t('{total} repairs · page {page} of {pages}', { total: data.meta.total, page: data.meta.page, pages: data.meta.totalPages })}</span>
    <div class="flex gap-2">
      <button class="btn-ghost" disabled={pageNum <= 1} on:click={() => { pageNum--; load(); }}>{$t('Prev')}</button>
      <button class="btn-ghost" disabled={pageNum >= data.meta.totalPages} on:click={() => { pageNum++; load(); }}>{$t('Next')}</button>
    </div>
  </div>
{/if}
