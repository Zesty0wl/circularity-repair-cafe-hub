<script lang="ts">
  /**
   * A volunteer's photo, or their initials when they have no photo. The ring
   * round it says whether they are free (green) or busy (blue). Colour is
   * never the only sign: the card always says "Free" or what they are doing.
   */
  import { initials } from '$lib/staff/queue';

  export let name: string;
  export let avatarUrl: string | null | undefined = null;
  export let tone: 'free' | 'busy' | 'away' = 'away';
  export let size: 'sm' | 'md' = 'md';

  let broken = false;
  $: box = size === 'sm' ? 'h-9 w-9 text-xs' : 'h-12 w-12 text-sm';
  $: ring =
    tone === 'free' ? 'ring-2 ring-emerald-500 ring-offset-2' : tone === 'busy' ? 'ring-2 ring-blue-400 ring-offset-2' : 'ring-1 ring-slate-200';
  $: fill = tone === 'free' ? 'bg-emerald-100 text-emerald-900' : tone === 'busy' ? 'bg-blue-100 text-blue-900' : 'bg-slate-100 text-slate-700';
</script>

{#if avatarUrl && !broken}
  <img src={avatarUrl} alt="" class="{box} {ring} shrink-0 rounded-full object-cover" on:error={() => (broken = true)} />
{:else}
  <span class="{box} {ring} {fill} inline-flex shrink-0 items-center justify-center rounded-full font-bold" aria-hidden="true">{initials(name)}</span>
{/if}
