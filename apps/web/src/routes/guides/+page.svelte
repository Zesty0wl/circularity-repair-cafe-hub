<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import SiteHeader from '$lib/components/SiteHeader.svelte';
  import SiteFooter from '$lib/components/SiteFooter.svelte';
  import PageHeader from '$lib/components/PageHeader.svelte';
  import GuideCard from '$lib/components/GuideCard.svelte';
  import { BookOpen, Search, ExternalLink, Loader2 } from 'lucide-svelte';
  import { POPULAR_TOPICS, type GuideSearchResult, type GuideSummary } from '$lib/guides';
  import { t } from '$lib/i18n';
  import type { PageData } from './$types';

  const PAGE_SIZE = 24;

  let term = '';
  let active = '';
  export let data: PageData;
  /** Recently updated guides, fetched on the server so the page is never bare. */
  $: recent = (data?.recent ?? []) as GuideSummary[];

  let guides: GuideSummary[] = [];
  let moreResults = false;
  let status: 'idle' | 'loading' | 'more' | 'error' = 'idle';
  /** Rises with every search, so a slow reply cannot overwrite a newer one. */
  let requestId = 0;
  let debounce: ReturnType<typeof setTimeout> | null = null;

  async function fetchGuides(query: string, offset: number): Promise<GuideSearchResult> {
    const res = await fetch(
      `/api/public/guides?q=${encodeURIComponent(query)}&offset=${offset}&limit=${PAGE_SIZE}`,
    );
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as GuideSearchResult;
  }

  async function search(query: string, { push = true } = {}): Promise<void> {
    const q = query.trim();
    active = q;
    if (!q) {
      guides = [];
      moreResults = false;
      status = 'idle';
      if (push) void goto('/guides', { replaceState: true, keepFocus: true, noScroll: true });
      return;
    }

    const mine = ++requestId;
    status = 'loading';
    try {
      const result = await fetchGuides(q, 0);
      if (mine !== requestId) return;
      guides = result.guides;
      moreResults = result.moreResults;
      status = 'idle';
    } catch {
      if (mine !== requestId) return;
      guides = [];
      moreResults = false;
      status = 'error';
    }
    if (push) {
      void goto(`/guides?q=${encodeURIComponent(q)}`, {
        replaceState: true,
        keepFocus: true,
        noScroll: true,
      });
    }
  }

  async function loadMore(): Promise<void> {
    if (status !== 'idle' || !moreResults) return;
    const mine = requestId;
    status = 'more';
    try {
      const result = await fetchGuides(active, guides.length);
      if (mine !== requestId) return;
      guides = [...guides, ...result.guides];
      moreResults = result.moreResults;
      status = 'idle';
    } catch {
      if (mine !== requestId) return;
      status = 'idle';
      moreResults = false;
    }
  }

  /** Wait for a pause in typing, so we do not search on every keystroke. */
  function onInput(): void {
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => void search(term), 350);
  }

  function pickTopic(topic: string): void {
    term = topic;
    if (debounce) clearTimeout(debounce);
    void search(topic);
  }

  onMount(() => {
    // Let a shared link open straight onto its results.
    const fromUrl = $page.url.searchParams.get('q') ?? '';
    if (fromUrl) {
      term = fromUrl;
      void search(fromUrl, { push: false });
    }
  });

  $: showingTopics = active === '' && status === 'idle';
</script>

<SiteHeader variant="public" />

<PageHeader
  eyebrow={$t('Fix it yourself')}
  title={$t('Repair guides')}
  lede={$t('Thousands of free, step-by-step guides from iFixit. Look something up before you come, or follow along at the table with us.')}
>
  <span slot="icon"><BookOpen size={22} /></span>
</PageHeader>

<!-- ── Search ────────────────────────────────────────────────────────────── -->
<section class="max-w-5xl mx-auto px-4 pt-10">
  <label class="sr-only" for="guide-search">{$t('Search repair guides')}</label>
  <div class="search-row">
    <Search size={18} class="shrink-0 text-slate-500" />
    <input
      id="guide-search"
      class="search-input"
      type="search"
      placeholder={$t('What needs fixing? Try a make and model, like "Bosch dishwasher"')}
      autocomplete="off"
      bind:value={term}
      on:input={onInput}
      on:keydown={(e) => {
        if (e.key === 'Enter') {
          if (debounce) clearTimeout(debounce);
          void search(term);
        }
      }}
    />
    {#if status === 'loading'}
      <span class="shrink-0 text-slate-500" aria-label={$t('Searching')}><Loader2 size={18} class="animate-spin" /></span>
    {/if}
  </div>

  <!-- Starting points, for anyone who has not thought of a search yet. -->
  {#if showingTopics}
    <p class="mt-8 eyebrow text-center">{$t('Or start with something common')}</p>
    <div class="mt-4 flex flex-wrap justify-center gap-2">
      {#each POPULAR_TOPICS as topic}
        <button type="button" class="topic" on:click={() => pickTopic(topic)}>{$t(topic)}</button>
      {/each}
    </div>
  {/if}
</section>

<!-- ── Results ───────────────────────────────────────────────────────────── -->
<section class="max-w-5xl mx-auto px-4 py-10">
  {#if status === 'error'}
    <div class="card p-8 text-center">
      <p class="text-slate-700">{$t('We could not reach the guide library just now.')}</p>
      <a
        class="mt-4 inline-flex btn-secondary"
        href="https://www.ifixit.com/Guide"
        target="_blank"
        rel="noopener"
      >
        {$t('Search on iFixit')} <ExternalLink size={16} />
      </a>
    </div>
  {:else if active && guides.length === 0 && status === 'idle'}
    <div class="card p-8 text-center">
      <p class="text-slate-700">{$t('No guides found for “{query}”.', { query: active })}</p>
      <p class="mt-2 text-sm text-slate-500">
        {$t('Try the make and model, or something more general like “laptop battery”.')}
      </p>
    </div>
  {:else if !active && recent.length > 0}
    <!-- Nothing searched for yet. Show what the repair community has been
         working on this week, so the page opens with something real on it. -->
    <p class="eyebrow">{$t('Recently updated by the repair community')}</p>
    <p class="mt-2 text-sm text-slate-600">
      {$t('The newest guides on iFixit that are finished and illustrated. Search above for the thing you are fixing.')}
    </p>

    <div class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {#each recent as guide (guide.id)}
        <GuideCard {guide} />
      {/each}
    </div>

  {:else if guides.length > 0}
    <p class="eyebrow">
      {guides.length === 1
        ? $t('{count} guide for “{query}”', { count: `${guides.length}${moreResults ? '+' : ''}`, query: active })
        : $t('{count} guides for “{query}”', { count: `${guides.length}${moreResults ? '+' : ''}`, query: active })}
    </p>

    <div class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {#each guides as guide (guide.id)}
        <GuideCard {guide} />
      {/each}
    </div>

    {#if moreResults}
      <div class="mt-8 text-center">
        <button type="button" class="btn-secondary" on:click={loadMore} disabled={status === 'more'}>
          {status === 'more' ? $t('Loading…') : $t('Show more guides')}
        </button>
      </div>
    {/if}
  {/if}
</section>

<!-- ── Where the guides come from ────────────────────────────────────────── -->
<section class="band">
  <div class="max-w-3xl mx-auto px-4 py-12 text-center">
    <p class="text-slate-700">
      {$t('These guides are written by the')}
      <a
        class="underline underline-offset-2 hover:text-pine"
        href="https://www.ifixit.com"
        target="_blank"
        rel="noopener"
      >iFixit</a>
      {$t('community and shared under a')}
      <a
        class="underline underline-offset-2 hover:text-pine"
        href="https://creativecommons.org/licenses/by-nc-sa/3.0/"
        target="_blank"
        rel="noopener"
      >{$t('Creative Commons BY-NC-SA licence')}</a>. {$t('Every guide here links back to the original, where you can also find tools, parts and the people who wrote it.')}
    </p>
  </div>
</section>

<SiteFooter />

<style>
  .search-row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.85rem 1.1rem;
    border-radius: 1rem;
    background: #fff;
    border: 1px solid rgb(203 213 225);
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
  }
  .search-row:focus-within {
    border-color: rgb(var(--brand-500));
    box-shadow: 0 0 0 3px rgb(var(--brand-500) / 0.15);
  }
  .search-input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    font-size: 1rem;
    color: rgb(30 41 59);
  }
  .search-input:focus {
    outline: none;
  }
  .search-input::placeholder {
    color: rgb(148 163 184);
  }

  .topic {
    padding: 0.45rem 0.9rem;
    border-radius: 9999px;
    background: #fff;
    border: 1px solid rgb(203 213 225);
    font-size: 0.85rem;
    font-weight: 500;
    color: rgb(51 65 85);
    transition:
      border-color 0.12s ease,
      background-color 0.12s ease;
  }
  .topic:hover,
  .topic:focus-visible {
    background: rgb(var(--brand-50));
    border-color: rgb(var(--brand-400));
    outline: none;
  }
</style>
