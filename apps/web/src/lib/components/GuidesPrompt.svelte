<script lang="ts" context="module">
  export interface GuidesStatus {
    enabled: boolean;
    hasKey: boolean;
    expiresOn: string | null;
    problem: 'missing' | 'rejected' | 'limited' | 'expiring' | null;
    shouldPrompt: boolean;
  }
</script>

<script lang="ts">
  /**
   * The dashboard's card about repair guides. It has two jobs:
   *
   * 1. After an update, tell the admins once that guides now need a key.
   * 2. While guides are on, say so when the key needs attention.
   */
  import { onMount } from 'svelte';
  import { X, AlertTriangle } from 'lucide-svelte';
  import { api } from '$lib/api';
  import { loadCafe } from '$lib/stores/cafe';
  import { dateLocale, t, tNow } from '$lib/i18n';
  import IfixitKeyForm from '$lib/components/IfixitKeyForm.svelte';

  /** True until we know there is no question, so the page asks one thing at a time. */
  export let asking = true;

  let status: GuidesStatus | null = null;
  let adding = false;
  let key = '';
  let expiresOn = '';
  let busy = false;
  let error = '';
  let done = '';

  let loaded = false;
  $: asking = !loaded || status?.shouldPrompt === true || done !== '';

  onMount(async () => {
    try {
      status = await api<GuidesStatus>('/api/admin/ifixit');
    } catch {
      status = null;
    } finally {
      loaded = true;
    }
  });

  async function save() {
    busy = true;
    error = '';
    try {
      status = await api<GuidesStatus>('/api/admin/ifixit', {
        method: 'PATCH',
        json: { enabled: true, ...(key.trim() ? { key: key.trim() } : {}), expiresOn: expiresOn || null },
      });
      done = tNow('Your key works. Repair guides are on your website.');
      // The menu reads this from the cafe profile.
      await loadCafe();
      setTimeout(() => (done = ''), 4000);
    } catch (err: any) {
      error = err?.message ?? tNow('That did not save. Please try again.');
    } finally {
      busy = false;
    }
  }

  async function dismiss() {
    if (status) status = { ...status, shouldPrompt: false };
    await api('/api/admin/ifixit/dismiss', { method: 'POST', json: {} }).catch(() => {});
  }
</script>

{#if done}
  <section class="card p-5 mb-5 ring-brand-200 bg-brand-50/40">
    <p class="text-sm text-emerald-800 font-medium" role="status">{done}</p>
  </section>
{:else if status?.shouldPrompt}
  <!-- Quiet by design: part of the page, not a dialog over it. -->
  <section class="card p-5 mb-5 ring-brand-200 bg-brand-50/40 relative">
    <button class="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-white hover:text-slate-700" type="button" aria-label={$t('Not now')} on:click={dismiss}>
      <X size={16} />
    </button>
    <h2 class="font-semibold text-slate-900 pr-8">{$t('Repair guides now need a free iFixit key')}</h2>
    <div class="mt-1 text-sm text-slate-600 max-w-2xl space-y-2">
      <p>{$t('The Repair guides on your website come from iFixit. From 1 January 2027, iFixit asks every website that shows its guides to use a key. The key is free for repair cafes.')}</p>
      <p>{$t('Repair guides are hidden from your website until you add a key. Nothing else has changed. If you do not want guides, you do not need to do anything.')}</p>
    </div>
    {#if adding}
      <div class="mt-4 max-w-2xl"><IfixitKeyForm bind:key bind:expiresOn hasKey={status.hasKey} /></div>
      {#if error}<p class="mt-3 text-sm text-rose-700" role="alert">{error}</p>{/if}
    {/if}
    <div class="mt-4 flex flex-wrap gap-2">
      {#if adding}
        <button class="btn-primary btn-sm" type="button" disabled={busy || (!key.trim() && !status.hasKey)} on:click={save}>
          {busy ? $t('Checking…') : $t('Check the key and show guides')}
        </button>
      {:else}
        <button class="btn-primary btn-sm" type="button" on:click={() => (adding = true)}>{$t('Add a key')}</button>
      {/if}
      <button class="btn-ghost btn-sm" type="button" disabled={busy} on:click={dismiss}>{$t('No thanks')}</button>
    </div>
    <p class="mt-3 text-xs text-slate-500">{$t('You can change this at any time under Settings, Repair guides.')}</p>
  </section>
{:else if status?.problem}
  <section class="card p-5 mb-5 ring-amber-200 bg-amber-50 text-sm text-amber-900">
    <h2 class="font-semibold flex items-center gap-2">
      <AlertTriangle size={16} />
      {#if status.problem === 'missing'}{$t('Repair guides need your iFixit key again')}
      {:else if status.problem === 'rejected'}{$t('Your iFixit key has stopped working')}
      {:else if status.problem === 'limited'}{$t('iFixit has paused your repair guides')}
      {:else}{$t('Your iFixit key runs out soon')}{/if}
    </h2>
    <p class="mt-1 max-w-2xl">
      {#if status.problem === 'missing'}{$t('Backups do not hold the key, so a restored hub needs it once more. Guides are hidden until you add it.')}
      {:else if status.problem === 'rejected'}{$t('It may have run out or been removed. Visitors cannot see guides on your website until you add a new key.')}
      {:else if status.problem === 'limited'}{$t('Too many guides were opened. A free key allows 1,000 guides a month. Guides come back by themselves when iFixit allows it.')}
      {:else}{$t('It runs out on {date}. Make a new key on iFixit and add it before then.', { date: new Date(`${status.expiresOn}T12:00:00`).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', year: 'numeric' }) })}{/if}
    </p>
    <a class="btn-secondary btn-sm mt-3" href="/admin/settings?tab=guides">{$t('Open the repair guide settings')}</a>
  </section>
{/if}
