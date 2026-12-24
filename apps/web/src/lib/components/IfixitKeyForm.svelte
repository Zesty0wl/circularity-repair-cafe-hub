<script lang="ts">
  /**
   * How to get a free iFixit key, and the boxes to put it in. Used in the
   * setup wizard, on the dashboard after an update, and in Settings, so the
   * steps are the same everywhere.
   */
  import { ExternalLink } from 'lucide-svelte';
  import { t } from '$lib/i18n';

  export let key = '';
  /** The day the key runs out, as 2027-12-24. Empty when not given. */
  export let expiresOn = '';
  /** A key is already saved, so leaving the box empty keeps it. */
  export let hasKey = false;
</script>

<div class="space-y-4">
  <div>
    <p class="text-sm font-medium text-slate-900">{$t('How to get your free key')}</p>
    <ol class="mt-2 list-decimal pl-5 space-y-1.5 text-sm text-slate-700">
      <li>
        <a class="inline-flex items-center gap-1 underline underline-offset-2 hover:text-pine" href="https://www.ifixit.com/User/api_keys" target="_blank" rel="noopener">{$t('Open the API keys page on iFixit')} <ExternalLink size={13} /></a>.
        {$t('Sign in, or make a free account first. Use an account that belongs to your cafe if you can.')}
      </li>
      <li>{$t('Create a new key. Give it a name, such as "Repair Cafe Hub".')}</li>
      <li>{$t('Choose a key that can only read. The hub never changes anything on iFixit.')}</li>
      <li>{$t('Copy the key and paste it below.')}</li>
    </ol>
  </div>

  <div>
    <label class="label" for="ifixit-key">{$t('iFixit key')}</label>
    <!-- Plain text, not a password box: people can see they pasted all of it,
         and password managers do not mistake it for a sign-in. -->
    <input
      id="ifixit-key"
      class="input font-mono text-sm"
      type="text"
      autocomplete="off"
      autocapitalize="off"
      data-1p-ignore
      data-lpignore="true"
      data-bwignore
      spellcheck="false"
      maxlength="500"
      placeholder={hasKey ? $t('A key is saved. Paste a new one to replace it.') : ''}
      bind:value={key}
    />
    <p class="mt-1 text-xs text-slate-500">{$t('The key stays on your hub. Visitors never see it, and it is not in your backups.')}</p>
  </div>

  <div>
    <label class="label" for="ifixit-expiry">{$t('The day the key runs out (optional)')}</label>
    <input id="ifixit-expiry" class="input w-44" type="date" bind:value={expiresOn} />
    <p class="mt-1 text-xs text-slate-500">{$t('A key lasts up to a year. Fill this in and your dashboard reminds you two weeks before.')}</p>
  </div>
</div>
