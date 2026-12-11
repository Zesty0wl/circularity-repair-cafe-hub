<script lang="ts">
  // The welcome desk: checking visitors in, who is here, and giving repairs
  // to repairers. For admins, desk volunteers, and repairers who also run the
  // desk. The frame, the menu and the sign-in checks are in StaffShell.
  import StaffShell from '$lib/components/StaffShell.svelte';
</script>

<StaffShell>
  <slot />
</StaffShell>
