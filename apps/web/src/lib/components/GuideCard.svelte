<script lang="ts">
  /**
   * One iFixit guide in a list: its picture, what it is for, and how hard and
   * how long it is, so a visitor can tell at a glance whether it suits them.
   * Used for both the recently updated guides and search results.
   */
  import { BookOpen, Clock } from 'lucide-svelte';
  import type { GuideSummary } from '$lib/guides';
  import { t } from '$lib/i18n';

  export let guide: GuideSummary;

  /** iFixit's five levels, as a count of filled dots out of five. */
  const LEVELS: Record<string, number> = {
    'very easy': 1,
    easy: 2,
    moderate: 3,
    difficult: 4,
    'very difficult': 5,
  };

  $: level = LEVELS[(guide.difficulty ?? '').toLowerCase()] ?? 0;
  $: tone = level === 0 ? 'none' : level <= 2 ? 'easy' : level === 3 ? 'middle' : 'hard';
  // The 440 wide picture is sharp on a card; the 200 wide one looks soft.
  $: picture = guide.image ?? guide.thumbnail;
  $: srcset =
    guide.image && guide.thumbnail ? `${guide.thumbnail} 200w, ${guide.image} 440w` : undefined;
  // The category usually names the thing ("Toaster"); leave it out when the
  // title already says it, so the card does not say it twice.
  $: category =
    guide.category && !guide.title.toLowerCase().includes(guide.category.toLowerCase())
      ? guide.category
      : null;
</script>

<!-- Fetch the guide on a press, not when the pointer passes over. Each guide
     fetched uses up part of the cafe's monthly allowance from iFixit. -->
<a class="card-link" href="/guides/{guide.id}" data-sveltekit-preload-data="tap">
  <div class="picture">
    {#if picture}
      <img
        src={picture}
        {srcset}
        sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 92vw"
        alt=""
        loading="lazy"
      />
    {:else}
      <span class="no-picture"><BookOpen size={28} /></span>
    {/if}
  </div>

  <div class="body">
    {#if category}
      <p class="category">{category}</p>
    {/if}
    <h3 class="title">{guide.title}</h3>
    {#if guide.summary}
      <p class="summary">{guide.summary}</p>
    {/if}
  </div>

  {#if guide.difficulty || guide.timeRequired}
    <div class="facts">
      {#if guide.difficulty}
        <span class="difficulty">
          {#if level > 0}
            <span class="dots tone-{tone}" aria-hidden="true">
              {#each [1, 2, 3, 4, 5] as n}
                <span class="dot" class:on={n <= level}></span>
              {/each}
            </span>
          {/if}
          {$t(guide.difficulty)}
        </span>
      {/if}
      {#if guide.timeRequired}
        <span class="time"><Clock size={14} aria-hidden="true" /> {guide.timeRequired}</span>
      {/if}
    </div>
  {/if}
</a>

<style>
  .card-link {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    border-radius: 1rem;
    background: #fff;
    border: 1px solid rgb(226 232 240);
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    transition:
      border-color 0.15s ease,
      box-shadow 0.15s ease;
  }
  .card-link:hover {
    border-color: rgb(var(--brand-300));
    box-shadow: 0 6px 18px -8px rgba(15, 23, 42, 0.18);
  }
  .card-link:focus-visible {
    outline: 3px solid rgb(var(--brand-500));
    outline-offset: 2px;
  }

  /* iFixit pads its pictures to 4:3 with white, so the frame is white too
     and the padding disappears into it. */
  .picture {
    aspect-ratio: 4 / 3;
    background: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border-bottom: 1px solid rgb(241 245 249);
  }
  .picture img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.3s ease;
  }
  .card-link:hover .picture img {
    transform: scale(1.03);
  }
  @media (prefers-reduced-motion: reduce) {
    .card-link:hover .picture img {
      transform: none;
    }
  }
  .no-picture {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    background: rgb(var(--brand-50));
    color: rgb(var(--brand-400));
  }

  .body {
    padding: 1rem 1.1rem 0.9rem;
    flex: 1;
  }
  .category {
    font-size: 0.85rem;
    font-weight: 600;
    color: rgb(var(--accent-600));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title {
    margin-top: 0.2rem;
    font-family: var(--font-display);
    font-size: 1.15rem;
    font-weight: 600;
    line-height: 1.3;
    color: rgb(var(--brand-700));
    display: -webkit-box;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .card-link:hover .title {
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
  }
  .summary {
    margin-top: 0.45rem;
    font-size: 0.9rem;
    line-height: 1.45;
    color: rgb(71 85 105);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .facts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem 1rem;
    padding: 0.7rem 1.1rem;
    border-top: 1px solid rgb(241 245 249);
    font-size: 0.9rem;
    font-weight: 600;
    color: rgb(51 65 85);
  }
  .difficulty,
  .time {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }
  .time {
    font-weight: 500;
    color: rgb(71 85 105);
  }

  .dots {
    display: inline-flex;
    gap: 3px;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 9999px;
    background: rgb(226 232 240);
  }
  .tone-easy .dot.on {
    background: rgb(5 150 105);
  }
  .tone-middle .dot.on {
    background: rgb(217 119 6);
  }
  .tone-hard .dot.on {
    background: rgb(225 29 72);
  }
</style>
