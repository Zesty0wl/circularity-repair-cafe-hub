<script lang="ts">
  /** Settings, Repair guides: the switch and the cafe's iFixit key. */
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import { loadCafe } from '$lib/stores/cafe';
  import { t, tNow } from '$lib/i18n';
  import IfixitKeyForm from '$lib/components/IfixitKeyForm.svelte';
  import type { GuidesStatus } from '$lib/components/GuidesPrompt.svelte';

  let status: GuidesStatus | null = null;
  let enabled = false;
  let key = '';
  let expiresOn = '';
  let busy = false;
  let message = '';
  let error = '';

  function show(next: GuidesStatus) {
    status = next;
    enabled = next.enabled;
    expiresOn = next.expiresOn ?? '';
    key = '';
  }

  onMount(async () => {
    try {
      show(await api<GuidesStatus>('/api/admin/ifixit'));
    } catch (err: any) {
      error = err?.message ?? tNow('Could not load the settings');
    }
  });

  async function send(json: Record<string, unknown>, saved: string) {
    busy = true;
    message = '';
    error = '';
    try {
      show(await api<GuidesStatus>('/api/admin/ifixit', { method: 'PATCH', json }));
      message = saved;
      await loadCafe();
    } catch (err: any) {
      error = err?.message ?? tNow('Could not save');
    } finally {
      busy = false;
    }
  }

  const save = () =>
    send(
      { enabled, ...(enabled ? { expiresOn: expiresOn || null, ...(key.trim() ? { key: key.trim() } : {}) } : {}) },
      enabled ? tNow('Saved. Repair guides are on your website.') : tNow('Saved. Repair guides are hidden from your website.'),
    );

  function removeKey() {
    if (!confirm(tNow('Remove the iFixit key from this hub? Repair guides are switched off until you add a key again.'))) return;
    void send({ key: null }, tNow('The key is removed and repair guides are off.'));
  }
</script>

<div class="card p-6 mt-4 max-w-2xl space-y-5">
  <div>
    <h2 class="text-lg font-semibold">{$t('Repair guides')}</h2>
    <p class="mt-1 text-sm text-slate-600">
      {$t('Add a Repair guides page to your website, with thousands of free step-by-step guides from iFixit. Visitors can search them before they come, and repairers can follow them at the table.')}
    </p>
  </div>

  {#if status}
    <label class="flex items-start gap-3">
      <input type="checkbox" class="mt-1" bind:checked={enabled} />
      <span>{$t('Show repair guides from iFixit')}</span>
    </label>

    {#if enabled}
      {#if status.problem === 'rejected'}
        <p class="rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-amber-900">{$t('iFixit no longer accepts your key. Make a new one and paste it below.')}</p>
      {:else if status.problem === 'limited'}
        <p class="rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-amber-900">{$t('Too many guides were opened. A free key allows 1,000 guides a month. Guides come back by themselves when iFixit allows it.')}</p>
      {:else if status.problem === 'expiring'}
        <p class="rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-amber-900">{$t('Your iFixit key runs out soon')}</p>
      {:else if status.hasKey}
        <p class="rounded-xl bg-emerald-50 ring-1 ring-emerald-200 p-3 text-sm text-emerald-900">{$t('Your key is saved and working.')}</p>
      {/if}
      <IfixitKeyForm bind:key bind:expiresOn hasKey={status.hasKey} />
      <p class="text-xs text-slate-500">{$t('A free key allows about 1,000 guides and 10,000 searches a month, which is plenty for most cafes.')}</p>
    {/if}
  {:else if !error}
    <p class="text-sm text-slate-500">{$t('Loading…')}</p>
  {/if}

  {#if message}<p class="text-sm text-emerald-700" role="status">{message}</p>{/if}
  {#if error}<p class="text-sm text-rose-700" role="alert">{error}</p>{/if}

  {#if status}
    <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t">
      {#if status.hasKey}
        <button class="btn-ghost btn-sm text-rose-700" type="button" disabled={busy} on:click={removeKey}>{$t('Remove the key')}</button>
      {:else}<span></span>{/if}
      <button class="btn-primary" type="button" disabled={busy || (enabled && !status.hasKey && !key.trim())} on:click={save}>
        {busy ? $t('Checking…') : $t('Save')}
      </button>
    </div>
  {/if}
</div>
