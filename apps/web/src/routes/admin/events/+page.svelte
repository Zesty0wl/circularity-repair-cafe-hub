<script lang="ts">
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import { describeRecurrence, describeTimes } from '$lib/recurrence';
  import { Pencil, Trash2, Laptop, Play } from 'lucide-svelte';
  import StartSessionDialog from '$lib/components/StartSessionDialog.svelte';
  import { cafe } from '$lib/stores/cafe';
  import { t, tNow } from '$lib/i18n';
  import { relativeDay, todayIso } from '$lib/dates';
  import { sessionStatusLabel } from '$lib/staff/queue';

  let events: any[] = [];
  let templates: any[] = [];
  let error = '';
  let busyId = '';

  async function load() {
    [events, templates] = await Promise.all([
      api('/api/admin/events'),
      api('/api/admin/event-templates'),
    ]);
  }
  onMount(load);

  // The session the "Start this session now?" dialog is open for.
  let starting: any = null;
  async function removeTemplate(t: any) {
    // Deleting a template does not delete the sessions it made: the database
    // sets their link to null instead. Worth saying so, because "delete the
    // repeating event" sounds like it takes the history with it.
    const ok = confirm(
      tNow('Stop repeating "{name}"?', { name: t.name }) +
        '\n\n' +
        tNow(
          'Sessions it has already created stay exactly as they are, including their repairs. They just stop being linked to this pattern, and no new ones will be added.',
        ),
    );
    if (!ok) return;
    busyId = t.id;
    error = '';
    try {
      await api(`/api/admin/event-templates/${t.id}`, { method: 'DELETE' });
      await load();
    } catch (err: any) {
      error = err?.message || tNow('Could not delete that repeating event');
    } finally {
      busyId = '';
    }
  }
</script>

<svelte:head><title>{$t('Sessions')}</title></svelte:head>

<div class="flex flex-wrap items-center justify-between gap-3">
  <h1 class="text-2xl font-bold">{$t('Sessions')}</h1>
  <div class="flex flex-wrap gap-2">
    <!-- For a cafe that ran before it used the hub. See routes/admin/history. -->
    <a href="/admin/history" class="btn-secondary">{$t('Add past sessions')}</a>
    <a href="/admin/events/new" class="btn-primary">{$t('Plan a session')}</a>
  </div>
</div>

{#if error}
  <p class="mt-4 rounded-lg bg-red-50 text-red-800 px-4 py-2 text-sm">{error}</p>
{/if}

{#if templates.length > 0}
  <section class="mt-6">
    <h2 class="text-lg font-semibold mb-2">{$t('Repeating events')}</h2>
    <ul class="card divide-y divide-slate-100">
      {#each templates as tpl}
        <li class="px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div class="min-w-0">
            <p class="font-semibold">{tpl.name}</p>
            <p class="text-xs text-slate-500">
              {describeRecurrence(tpl.recurrenceRule) ?? $t('Repeats')}
              {#if describeTimes(tpl.startTime, tpl.endTime)}
                · {describeTimes(tpl.startTime, tpl.endTime)}
              {/if}
              {#if tpl.venueName}· {tpl.venueName}{/if}
            </p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span
              class="badge {tpl.isPublished
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 text-slate-700'}">{tpl.isPublished ? $t('Published') : $t('Draft')}</span
            >
            <a href={`/admin/events/templates/${tpl.id}`} class="btn-secondary btn-xs">
              <Pencil size={14} /> {$t('Edit')}
            </a>
            <button
              class="btn-danger-outline btn-xs"
              disabled={busyId === tpl.id}
              on:click={() => removeTemplate(tpl)}
            >
              <Trash2 size={14} /> {$t('Delete')}
            </button>
          </div>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<section class="mt-6">
  <h2 class="text-lg font-semibold mb-2">{$t('All sessions')}</h2>
  <div class="overflow-x-auto card">
    <table class="w-full text-sm">
      <thead class="bg-slate-50 text-left text-slate-600">
        <tr>
          <th class="px-3 py-2">{$t('Date')}</th>
          <th class="px-3 py-2">{$t('Name')}</th>
          <th class="px-3 py-2">{$t('Venue')}</th>
          <th class="px-3 py-2">{$t('Status')}</th>
          <th class="px-3 py-2">{$t('On the website')}</th>
          <th class="px-3 py-2">{$t('Items')}</th>
          <th class="px-3 py-2"></th>
        </tr>
      </thead>
      <tbody class="divide-y divide-slate-100">
        {#each events as e}
          <tr>
            <td class="px-3 py-1.5 whitespace-nowrap">{relativeDay(e.date, { year: true })}</td>
            <td class="px-3 py-1.5">
              <a href={`/admin/events/${e.id}`} class="text-brand-700 hover:underline">{e.name}</a>
              {#if $cafe?.linuxEnabled && e.supportsLinux}
                <span class="ml-1.5 inline-flex items-center gap-1 rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-medium text-brand-800 ring-1 ring-brand-200 align-middle">
                  <Laptop size={10} /> Linux
                </span>
              {/if}
            </td>
            <td class="px-3 py-1.5">{e.venueName}</td>
            <td class="px-3 py-1.5"><span class="badge badge-{e.status}">{sessionStatusLabel(e.status)}</span></td>
            <!-- Plain text, not a switch. A badge that took a session off the
                 website when clicked was too easy to press by mistake. The
                 session's own page has a clearly named button for it. -->
            <td class="px-3 py-1.5 text-slate-700">{e.isPublished ? $t('Yes') : $t('No')}</td>
            <td class="px-3 py-1.5">{e.jobCount}</td>
            <td class="px-3 py-1.5 text-right">
              <!-- btn-xs, not btn-sm. A btn-sm here is 36px tall inside a cell
                   of text, which made every row with an Activate button half
                   as tall again as the rest of the table. -->
              <!-- Only sessions due today (or overdue). A Start button beside
                   sessions weeks away invited mistakes. Any session can
                   still be started from its own page. -->
              {#if e.status === 'scheduled' && e.date <= todayIso()}
                <button class="btn-secondary btn-xs" on:click={() => (starting = e)}><Play size={12} /> {$t('Start')}</button>
              {/if}
            </td>
          </tr>
        {:else}
          <tr><td colspan="7" class="px-3 py-6 text-center text-slate-500">{$t('No events yet')}</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</section>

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
