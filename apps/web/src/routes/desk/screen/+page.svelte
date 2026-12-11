<script lang="ts">
  // The waiting-room screen, for whoever runs the welcome desk. It is the same
  // private link an admin gets from the live board: opened on the TV or laptop
  // in the waiting area, it shows the queue without anyone signing in there.
  // Only an admin can replace the link.
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import { auth } from '$lib/stores/auth';
  import { canRunDesk } from '$lib/staff/nav';
  import { ArrowLeft, Check, Copy, ExternalLink, MonitorPlay } from 'lucide-svelte';
  import { t, tNow } from '$lib/i18n';

  let url = '';
  let error = '';
  let copied = false;

  $: allowed = canRunDesk($auth?.user);

  onMount(async () => {
    if (!canRunDesk($auth?.user)) return;
    try {
      const res = await api<{ path: string }>('/api/repairer/display-link');
      url = `${window.location.origin}${res.path}`;
    } catch (err: any) {
      error = err?.message ?? tNow('Could not get the link');
    }
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      error = tNow('Your browser would not copy it. Select the address and copy it instead.');
    }
  }
</script>

<svelte:head><title>{$t('Waiting-room screen')}</title></svelte:head>

<a href="/desk" class="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 mb-3"><ArrowLeft size={16} /> {$t('Welcome desk')}</a>

<section class="card p-6 md:p-8 max-w-2xl">
  <span class="h-12 w-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center"><MonitorPlay size={24} /></span>
  <h1 class="text-2xl font-bold mt-4">{$t('Waiting-room screen')}</h1>
  {#if !allowed}
    <p class="mt-2 text-slate-600">{$t('The waiting-room screen is for admins and the welcome desk.')}</p>
  {:else}
    <p class="mt-2 text-slate-600">{$t('Visitors see who is next, and how long the wait is. Open it on the TV or laptop in the waiting area. Nobody needs to sign in on that screen.')}</p>
    <ol class="mt-5 space-y-2 text-slate-700 list-decimal pl-5">
      <li>{$t('On the screen in the waiting area, open the web browser.')}</li>
      <li>{$t('Type in the address below, or open it here and move this window to the screen.')}</li>
      <li>{$t('Press the full screen button in its top corner.')}</li>
    </ol>
    {#if url}
      <div class="mt-5 rounded-xl bg-slate-50 ring-1 ring-slate-200 p-3">
        <label class="label" for="screen-url">{$t('Address of the screen')}</label>
        <input id="screen-url" class="input font-mono !text-sm" readonly value={url} on:focus={(e) => e.currentTarget.select()} />
      </div>
      <div class="mt-4 flex flex-wrap gap-2">
        <a href={url} target="_blank" rel="noopener" class="btn-primary"><ExternalLink size={18} /> {$t('Open the screen')}</a>
        <button type="button" class="btn-secondary" on:click={copy}>
          {#if copied}<Check size={18} /> {$t('Copied')}{:else}<Copy size={18} /> {$t('Copy the address')}{/if}
        </button>
      </div>
      <p class="mt-4 text-sm text-slate-600">{$t('Keep this address to the cafe. If it gets shared by mistake, ask an admin to replace it.')}</p>
    {:else if !error}
      <p class="mt-5 text-slate-500">{$t('Loading…')}</p>
    {/if}
    {#if error}<p class="mt-4 text-sm text-rose-700" role="alert">{error}</p>{/if}
  {/if}
</section>
