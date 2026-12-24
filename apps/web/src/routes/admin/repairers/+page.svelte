<script lang="ts">
  import { ACCESS_LABEL, accessOf } from '$lib/components/AccessPicker.svelte';
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import { t, tNow, dateLocale } from '$lib/i18n';
  import { cafe } from '$lib/stores/cafe';
  import JoinDateSuggestions from '$lib/components/JoinDateSuggestions.svelte';

  let users: any[] = [];
  let joinDates: any[] = [];

  // An admin can turn off the figures for each repairer in Settings.
  $: showFigures = $cafe?.repairerStatsEnabled !== false;

  async function load() {
    [users, joinDates] = await Promise.all([api<any[]>('/api/admin/users'), api<any[]>('/api/admin/history/join-dates')]);
  }
  onMount(load);

  function joined(date: string | null): string {
    if (!date) return '';
    return new Date(`${date}T12:00:00Z`).toLocaleDateString(dateLocale(), { month: 'short', year: 'numeric' });
  }

</script>

<svelte:head><title>{$t('Volunteers')}</title></svelte:head>

<div class="flex justify-between items-center">
  <h1 class="text-2xl font-bold">{$t('Volunteers')}</h1>
  <a href="/admin/repairers/new" class="btn-primary">{$t('Add a volunteer')}</a>
</div>

<div class="card mt-4 overflow-x-auto">
  <table class="w-full text-sm">
    <thead class="bg-slate-50 text-left text-slate-600">
      <tr>
        <th class="px-3 py-2">{$t('Name')}</th>
        <th class="px-3 py-2">{$t('Email')}</th>
        <th class="px-3 py-2">{$t('Role')}</th>
        <th class="px-3 py-2">{$t('Skills')}</th>
        <th class="px-3 py-2">{$t('Joined')}</th>
        {#if showFigures}<th class="px-3 py-2">{$t('Repairs')}</th>{/if}
        <th class="px-3 py-2">{$t('Active')}</th>
        <th class="px-3 py-2"></th>
      </tr>
    </thead>
    <tbody class="divide-y divide-slate-100">
      {#each users as u}
        <tr>
          <td class="px-3 py-2"><a href={`/admin/repairers/${u.id}`} class="text-brand-700 hover:underline">{u.displayName}</a></td>
          <td class="px-3 py-2">{u.email}</td>
          <td class="px-3 py-2">{$t(ACCESS_LABEL[accessOf(u)])}</td>
          <td class="px-3 py-2 text-xs text-slate-600">{(u.skills || []).length === 0 ? $t('None yet') : (u.skills || []).length === 1 ? $t('{count} skill', { count: 1 }) : $t('{count} skills', { count: (u.skills || []).length })}</td>
          <td class="px-3 py-2 whitespace-nowrap">{joined(u.joinDate)}</td>
          {#if showFigures}<td class="px-3 py-2">{u.repairCountCache ?? '-'}</td>{/if}
          <!-- Plain text. A tap on the old badge switched someone off with no
               warning. Change it, or send a new sign-in link, on the
               person's own page. -->
          <td class="px-3 py-2">{u.isActive ? $t('Yes') : $t('No')}</td>
          <td class="px-3 py-2 text-right"><a class="btn-ghost btn-sm" href={`/admin/repairers/${u.id}`}>{$t('Open')}</a></td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<div class="mt-6">
  <JoinDateSuggestions suggestions={joinDates} on:updated={load} />
</div>
