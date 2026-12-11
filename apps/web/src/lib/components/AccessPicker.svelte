<script lang="ts" context="module">
  // What a volunteer can do in the hub, as one choice. It is stored as a role
  // and a switch: "Repairer and welcome desk" is the role repairer with
  // deskAccess on. See the Worker's lib/desk.ts.
  export type Access = 'repairer' | 'desk' | 'repairer_desk' | 'admin' | 'super_admin';

  export function accessOf(user: { role: string; deskAccess?: boolean | null }): Access {
    if (user.role === 'super_admin' || user.role === 'admin' || user.role === 'desk') return user.role;
    return user.deskAccess ? 'repairer_desk' : 'repairer';
  }

  export function roleOf(access: Access): { role: 'repairer' | 'desk' | 'admin' | 'super_admin'; deskAccess: boolean } {
    if (access === 'repairer_desk') return { role: 'repairer', deskAccess: true };
    return { role: access, deskAccess: false };
  }

  /** A short name for a list of volunteers. */
  export const ACCESS_LABEL: Record<Access, string> = {
    repairer: 'Repairer',
    desk: 'Welcome desk',
    repairer_desk: 'Repairer and welcome desk',
    admin: 'Admin',
    super_admin: 'Super admin',
  };
</script>

<script lang="ts">
  import { ConciergeBell, Crown, ShieldCheck, Wrench } from 'lucide-svelte';
  import { t } from '$lib/i18n';

  export let value: Access = 'repairer';
  /** Only a super admin can make someone a super admin. */
  export let allowSuperAdmin = false;
  export let disabled = false;

  $: choices = [
    { value: 'repairer' as Access, icon: Wrench, label: 'Repairer', hint: 'Sees the repair queue, starts repairs and records how they went.' },
    { value: 'desk' as Access, icon: ConciergeBell, label: 'Welcome desk', hint: 'Checks visitors in, ticks who is here and gives repairs to repairers. Today’s session only. Does not repair.' },
    { value: 'repairer_desk' as Access, icon: ConciergeBell, label: 'Repairer and welcome desk', hint: 'Both of these. Good for someone who fixes things and helps at the desk.' },
    { value: 'admin' as Access, icon: ShieldCheck, label: 'Admin', hint: 'Everything: sessions, volunteers, settings, statistics and downloads.' },
    ...(allowSuperAdmin || value === 'super_admin'
      ? [{ value: 'super_admin' as Access, icon: Crown, label: 'Super admin', hint: 'An admin who can also make backups, restore them and delete volunteers.' }]
      : []),
  ];
</script>

<fieldset>
  <legend class="label">{$t('What they can do')}</legend>
  <div class="grid sm:grid-cols-2 gap-2">
    {#each choices as c (c.value)}
      <label class="access {value === c.value ? 'access-on' : ''} {disabled || (c.value === 'super_admin' && !allowSuperAdmin) ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}">
        <input
          type="radio"
          class="sr-only"
          name="access"
          value={c.value}
          bind:group={value}
          disabled={disabled || (c.value === 'super_admin' && !allowSuperAdmin)}
        />
        <span class="flex items-center gap-2 font-semibold text-slate-900">
          <svelte:component this={c.icon} size={16} class={value === c.value ? 'text-brand-700' : 'text-slate-500'} />
          {$t(c.label)}
        </span>
        <span class="mt-1 block text-sm leading-snug text-slate-600">{$t(c.hint)}</span>
      </label>
    {/each}
  </div>
</fieldset>

<style lang="postcss">
  .access {
    @apply block rounded-xl bg-white p-3 ring-1 ring-slate-200 transition hover:bg-slate-50;
  }
  .access:focus-within {
    @apply ring-2 ring-brand-500;
  }
  .access-on {
    @apply ring-2 ring-brand-500 bg-brand-50/60 hover:bg-brand-50/60;
  }
</style>
