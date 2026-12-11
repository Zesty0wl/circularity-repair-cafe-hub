<script lang="ts">
  import { t } from '$lib/i18n';
  export let current: number;
  export let total: number;
  export let label: string = '';
  $: pct = Math.round((current / total) * 100);
</script>

<div class="w-full">
  <!-- "Step 2 of 4" says it all; a percentage next to it was one more number. -->
  <div class="text-sm text-slate-600 mb-1">
    <span>{label ? $t('Step {current} of {total}: {label}', { current, total, label }) : $t('Step {current} of {total}', { current, total })}</span>
  </div>
  <div class="h-2 bg-slate-200 rounded-full overflow-hidden">
    <div class="h-full bg-brand-600 transition-all duration-300" style="width: {pct}%"></div>
  </div>
</div>
