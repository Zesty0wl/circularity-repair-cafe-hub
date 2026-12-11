<script lang="ts" context="module">
  /** A volunteer as /api/repairer/active-event lists them. */
  export interface DeskPerson {
    id: string;
    displayName: string;
    here: boolean;
    busyWith: unknown[];
    /** The categories they fix. */
    skillIds?: string[];
  }
</script>

<script lang="ts">
  // "Give to", for whoever runs the welcome desk: hand a repair to a repairer.
  // The people who suit it best come first: free and fixes this kind of
  // thing, then free, then busy, then not marked as here yet. Giving a repair
  // to someone marks them as here.
  import { createEventDispatcher } from 'svelte';
  import { api } from '$lib/api';
  import { t, tNow } from '$lib/i18n';

  export let jobId: string;
  /** The repair's category, to suggest someone who fixes it. */
  export let categoryId: string | null = null;
  export let category: string | null = null;
  export let people: DeskPerson[] = [];
  /** A bigger control, for a page where this is the main thing to do. */
  export let large = false;

  const dispatch = createEventDispatcher<{ given: { userId: string }; failed: { message: string } }>();

  let chosen = '';
  let busy = false;

  $: free = people.filter((p) => p.here && p.busyWith.length === 0);
  $: suited = categoryId ? free.filter((p) => p.skillIds?.includes(categoryId as string)) : [];
  $: freeOthers = free.filter((p) => !suited.includes(p));
  $: busyNow = people.filter((p) => p.here && p.busyWith.length > 0);
  $: notHere = people.filter((p) => !p.here);

  async function give() {
    if (!chosen) return;
    busy = true;
    try {
      await api(`/api/repairer/jobs/${jobId}/assign`, { method: 'PATCH', json: { userId: chosen } });
      const userId = chosen;
      chosen = '';
      dispatch('given', { userId });
    } catch (err: any) {
      dispatch('failed', { message: err?.message ?? tNow('Could not give that repair to them') });
    } finally {
      busy = false;
    }
  }
</script>

{#if people.length}
  <div class="flex flex-wrap items-center gap-2">
    <label class="sr-only" for={`give-${jobId}`}>{$t('Give to')}</label>
    <select id={`give-${jobId}`} class="input w-auto {large ? 'min-w-[12rem]' : '!py-1 !text-sm max-w-[12rem]'}" bind:value={chosen} disabled={busy}>
      <option value="">{$t('Give to…')}</option>
      {#if suited.length}
        <optgroup label={$t('Free, and fixes {category}', { category: category ? $t(category) : '' })}>
          {#each suited as p (p.id)}<option value={p.id}>{p.displayName}</option>{/each}
        </optgroup>
      {/if}
      {#if freeOthers.length}
        <optgroup label={$t('Free now')}>
          {#each freeOthers as p (p.id)}<option value={p.id}>{p.displayName}</option>{/each}
        </optgroup>
      {/if}
      {#if busyNow.length}
        <optgroup label={$t('Busy')}>
          {#each busyNow as p (p.id)}<option value={p.id}>{p.displayName}</option>{/each}
        </optgroup>
      {/if}
      {#if notHere.length}
        <optgroup label={$t('Not marked as here')}>
          {#each notHere as p (p.id)}<option value={p.id}>{p.displayName}</option>{/each}
        </optgroup>
      {/if}
    </select>
    {#if chosen}
      <button class="{large ? 'btn-primary' : 'btn-primary btn-sm'}" disabled={busy} on:click={give}>{busy ? $t('Giving…') : $t('Give')}</button>
    {/if}
  </div>
{/if}
