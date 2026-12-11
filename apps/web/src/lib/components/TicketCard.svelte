<script lang="ts">
  /**
   * A repair shown as the paper ticket a visitor gets at the desk.
   *
   * The stub on the left holds the number people are called by: the visitor's
   * card number if the cafe hands out numbered cards, or else the repair
   * number. It is the same number the waiting-room screen shows, so the desk,
   * the repairer and the screen all say the same thing.
   *
   * A dashed tear line with two notches separates the stub from the details.
   * The notches are the page colour, so the ticket must sit on the staff
   * page background (slate-100).
   *
   * Give `href` to make the whole ticket a link. Only do that when nothing
   * inside it is a button or a link of its own.
   *
   * Something that is not a repair yet (a pre-registered item) has no number.
   * Fill the `stub` slot to show something else there instead.
   */
  import { t } from '$lib/i18n';
  import { callNumber } from '$lib/staff/queue';

  /** The visitor's card number, if they have one. */
  export let cardNumber: number | string | null | undefined = null;
  /** The repair number, for example 2026-0054. Leave it out when the stub slot is used. */
  export let jobNumber = '';
  /** A short word under the number, for example "Next". */
  export let note = '';
  export let href: string | undefined = undefined;
  /** Draw a coloured ring round it: the repairer's own repairs. */
  export let highlight = false;
  /** Bigger number and padding, for the top of a repair's own page. */
  export let large = false;
  let className = '';
  export { className as class };

  $: hasCard = cardNumber !== null && cardNumber !== undefined && cardNumber !== '';
  // Keep the repair number's leading zeros: "0054" reads as a ticket
  // number, "54" could be anything.
  $: bigNumber = callNumber(cardNumber, jobNumber);
  $: label = hasCard ? $t('Card') : $t('Repair');
</script>

<svelte:element
  this={href ? 'a' : 'div'}
  {href}
  class="ticket {highlight ? 'ticket-highlight' : ''} {href ? 'ticket-link' : ''} {className}"
>
  <div class="ticket-stub {large ? 'w-24 md:w-28 py-5' : 'w-[5.25rem] py-4'}">
    {#if $$slots.stub}
      <slot name="stub" />
    {:else}
      <span class="text-xs font-semibold text-slate-600">{label}</span>
      <span class="ticket-number {large ? 'text-4xl' : 'text-[1.625rem]'}">{bigNumber}</span>
      {#if hasCard}
        <!-- With a card number, still show the repair number for searching. -->
        <span class="text-xs leading-tight text-slate-600 tabular-nums">{jobNumber}</span>
      {/if}
    {/if}
    {#if note}
      <span class="mt-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">{note}</span>
    {/if}
  </div>
  <div class="ticket-tear" aria-hidden="true">
    <span class="ticket-notch -top-2"></span>
    <span class="ticket-notch -bottom-2"></span>
  </div>
  <div class="ticket-body {large ? 'p-5 md:p-6' : 'p-4'}">
    <slot />
  </div>
</svelte:element>
