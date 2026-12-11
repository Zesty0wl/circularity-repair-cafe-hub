<script lang="ts">
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import { goto } from '$app/navigation';
  import { Printer, Download, RotateCw, Copy, Images, Trash2, Play, Undo2, Globe, Check } from 'lucide-svelte';
  import StartSessionDialog from '$lib/components/StartSessionDialog.svelte';
  // Aliased: this page already has its own `cafe` holding the admin settings.
  import { cafe as cafeProfile } from '$lib/stores/cafe';
  import { t, tNow } from '$lib/i18n';
  import { dayDate } from '$lib/dates';
  import { sessionStatusLabel, statusLabel } from '$lib/staff/queue';

  $: id = $page.params.id;
  let detail: any = null;
  let venues: any[] = [];
  let users: any[] = [];
  let cafe: any = null;
  // How many photos this session has, and how many a visitor can see. Shown
  // so the "Photos" button says whether there is anything to look at.
  let photoCounts: { total: number; published: number } | null = null;

  async function load() {
    [detail, venues, users, cafe] = await Promise.all([
      api(`/api/admin/events/${id}`),
      api('/api/admin/venues'),
      api('/api/admin/users'),
      api('/api/admin/settings'),
    ]);
    await loadPhotoCounts();
  }

  async function loadPhotoCounts() {
    try {
      const res = await api<{ photos: any[]; repairPhotos: any[] }>(`/api/event-gallery/${id}`);
      const all = [...(res.photos ?? []), ...(res.repairPhotos ?? [])];
      photoCounts = {
        total: all.length,
        published: all.filter((p) => p.isPublished).length,
      };
    } catch {
      photoCounts = null;
    }
  }

  onMount(load);

  let error = '';

  async function update(data: any) {
    error = '';
    try {
      await api(`/api/admin/events/${id}`, { method: 'PATCH', json: data });
      await load();
    } catch (err: any) {
      error = err?.message || tNow('Could not save that change');
    }
  }

  /**
   * Remove a session entirely.
   *
   * Only for one entered by mistake. A session that happened should be
   * cancelled, so the record of it survives. The server refuses to delete
   * anything with repairs against it and says so, which is the case worth
   * protecting.
   */
  async function remove() {
    const jobs = detail?.jobs?.length ?? 0;
    if (jobs > 0) {
      alert(
        (jobs === 1
          ? tNow('This session has {n} repair recorded against it, so it cannot be deleted.', { n: jobs })
          : tNow('This session has {n} repairs recorded against it, so it cannot be deleted.', { n: jobs })) +
          '\n\n' +
          tNow('Use "Cancel this session" instead. That keeps the record of what happened.'),
      );
      return;
    }
    const ok = confirm(
      tNow('Delete "{name}" on {date}?', { name: detail.event.name, date: dayDate(detail.event.date, { weekday: 'long', year: true }) }) +
        '\n\n' +
        tNow('Its photographs and the list of who was coming go with it. This cannot be undone.') +
        '\n\n' +
        tNow('If this session actually happened, use "Cancel this session" instead so the record survives.'),
    );
    if (!ok) return;
    error = '';
    try {
      await api(`/api/admin/events/${id}`, { method: 'DELETE' });
      goto('/admin/events');
    } catch (err: any) {
      error = err?.message || tNow('Could not delete this session');
    }
  }

  // Starting asks first, in a dialog that explains what starting does. See
  // StartSessionDialog.svelte for why.
  let showStart = false;

  function localToday(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  $: isToday = detail?.event?.date === localToday();
  // A session started or ended by mistake can go back to planned, as long as
  // nothing was recorded at it. The server checks this too.
  $: canUnstart =
    !!detail &&
    detail.jobs.length === 0 &&
    (detail.event.status === 'active' || (detail.event.status === 'completed' && detail.event.date >= localToday()));

  async function unstart() {
    error = '';
    try {
      await api(`/api/admin/events/${id}/unstart`, { method: 'POST', json: {} });
      await load();
    } catch (err: any) {
      error = err?.message || tNow('Could not save that change');
    }
  }

  async function complete() {
    const message = canUnstart && detail.event.date > localToday()
      ? tNow('End this session?') +
        '\n\n' +
        tNow('Nothing has been recorded yet, and the session is not until {date}. If you started it by mistake, choose "Undo start" instead, so it stays planned.', { date: dayDate(detail.event.date, { weekday: 'long', year: true }) })
      : tNow('End this session?') + '\n\n' + tNow('Visitors can no longer check in, and repairers stop seeing its queue.');
    if (!confirm(message)) return;
    await api(`/api/admin/events/${id}/complete`, { method: 'POST', json: {} });
    await load();
  }
  async function cancel() {
    if (!confirm(tNow('Cancel this session? It stays in your records and shows as cancelled.'))) return;
    await api(`/api/admin/events/${id}/cancel`, { method: 'POST', json: {} });
    await load();
  }
  async function regenerate() {
    // Posters already on the wall stop working, so ask first.
    if (!confirm(tNow('Make a new QR code? Posters and links you have already shared for this session will stop working.'))) return;
    await api(`/api/admin/events/${id}/regenerate-qr`, { method: 'POST', json: {} });
    await load();
  }
  // "Make a copy" opens a small panel with a date picker. It used to ask
  // people to type a date as YYYY-MM-DD into a browser prompt.
  let copying = false;
  let copyDate = '';
  let copyError = '';
  async function clone() {
    copyError = '';
    if (!copyDate) return (copyError = tNow('Choose a date for the copy.'));
    try {
      const res = await api<any>(`/api/admin/events/${id}/clone`, { method: 'POST', json: { date: copyDate } });
      copying = false;
      goto(`/admin/events/${res.id}`);
    } catch (err: any) {
      copyError = err?.message || tNow('Could not make the copy.');
    }
  }

  async function toggleAttendance(userId: string, checked: boolean) {
    const current = detail.attending.map((a: any) => ({ userId: a.userId, confirmed: a.confirmed }));
    const filtered = current.filter((a: any) => a.userId !== userId);
    if (checked) filtered.push({ userId, confirmed: false });
    await api(`/api/admin/events/${id}/attendance`, { method: 'PUT', json: { repairers: filtered } });
    await load();
  }

  function checkInUrl(): string {
    if (!cafe?.publicUrl || !detail?.event?.checkInToken) return '';
    return `${cafe.publicUrl.replace(/\/$/, '')}/checkin/${detail.event.checkInToken}`;
  }
  let unlockDetails = false;
  $: detailsLocked = detail?.event?.status === 'active' && !unlockDetails;
</script>

<svelte:head><title>{detail?.event?.name ?? $t('Session')}</title></svelte:head>

{#if !detail}
  <p class="text-slate-500">{$t('Loading…')}</p>
{:else}
  <div class="flex justify-between items-start gap-3">
    <div>
      <h1 class="text-2xl font-bold">{detail.event.name}</h1>
      <p class="text-slate-600">{dayDate(detail.event.date, { weekday: 'long', year: true })} · {detail.event.startTime.slice(0,5)}–{detail.event.endTime.slice(0,5)} · {detail.venue.name}</p>
      <span class="badge badge-{detail.event.status} mt-2">{sessionStatusLabel(detail.event.status)}</span>
    </div>
    <div class="flex flex-wrap gap-2 justify-end">
      {#if detail.event.status === 'scheduled'}
        <!-- Only the main button on the day itself. On other days it looked
             like the way to put a session on the website. -->
        <button class={isToday ? 'btn-primary' : 'btn-secondary'} on:click={() => (showStart = true)}><Play size={16} /> {$t('Start session')}</button>
      {/if}
      {#if canUnstart}
        <button class="btn-secondary" on:click={unstart}><Undo2 size={16} /> {detail.event.status === 'active' ? $t('Undo start') : $t('Set back to planned')}</button>
      {/if}
      {#if detail.event.status === 'active'}
        <!-- Outlined, not solid red: during a session it was the loudest
             button on the page, and ending a session by mistake stops
             check-in for everyone. It still asks first. -->
        <button class="btn-danger-outline" on:click={complete}>{$t('End session')}</button>
      {/if}
      <a class="btn-secondary" href={`/admin/events/${id}/gallery`}>
        <Images size={16} /> {$t('Photos')}{#if photoCounts && photoCounts.total > 0}<span class="font-normal text-slate-500"> ({photoCounts.total})</span>{/if}
      </a>
      <button class="btn-secondary" on:click={() => { copying = !copying; copyError = ''; }} aria-expanded={copying}><Copy size={16} /> {$t('Make a copy')}</button>
    </div>
  </div>

  {#if copying}
    <form class="mt-4 card p-4 flex flex-wrap items-end gap-3" on:submit|preventDefault={clone}>
      <div>
        <label class="label" for="copy-date">{$t('Date of the new session')}</label>
        <input id="copy-date" type="date" class="input" bind:value={copyDate} min={new Date().toLocaleDateString('en-CA')} />
      </div>
      <p class="text-sm text-slate-600 basis-full sm:basis-auto sm:flex-1">{$t('The copy has the same name, times, venue and description. You can change them after.')}</p>
      <div class="flex gap-2">
        <button type="submit" class="btn-primary">{$t('Make the copy')}</button>
        <button type="button" class="btn-ghost" on:click={() => (copying = false)}>{$t('Close')}</button>
      </div>
      {#if copyError}<p class="basis-full text-sm text-red-700" role="alert">{copyError}</p>{/if}
    </form>
  {/if}

  {#if error}
    <p class="mt-4 rounded-lg bg-red-50 text-red-800 px-4 py-2 text-sm">{error}</p>
  {/if}

  <!-- Whether the session is on the website, said near the top. It used to be
       only a checkbox further down, so admins pressed the start button to
       make a session public. -->
  {#if detail.event.status !== 'cancelled'}
    {#if detail.event.isPublished}
      <div class="mt-4 rounded-xl bg-emerald-50 ring-1 ring-emerald-200 px-4 py-3 text-sm flex flex-wrap items-center gap-3">
        <Check size={18} class="text-emerald-700 shrink-0" />
        <p class="flex-1 min-w-[12rem] text-emerald-900">{$t('This session is on your website. Visitors can see it on your public calendar.')}</p>
        <button class="btn-ghost btn-sm" on:click={() => update({ isPublished: false })}>{$t('Take it off the website')}</button>
      </div>
    {:else}
      <div class="mt-4 rounded-xl bg-slate-50 ring-1 ring-slate-200 px-4 py-3 text-sm flex flex-wrap items-center gap-3">
        <Globe size={18} class="text-slate-500 shrink-0" />
        <p class="flex-1 min-w-[12rem] text-slate-700">{$t('This session is not on your website yet. Publish it so people know to come.')}</p>
        <button class="btn-primary btn-sm" on:click={() => update({ isPublished: true })}><Globe size={14} /> {$t('Publish on the website')}</button>
      </div>
    {/if}
  {/if}

  {#if detail.event.status === 'active' && canUnstart}
    <p class="mt-3 text-sm {isToday ? 'text-slate-600' : 'rounded-xl bg-amber-50 ring-1 ring-amber-200 px-4 py-3 text-amber-900'}">{$t('Started by mistake? Nothing has been recorded yet, so "Undo start" puts it back to planned. It takes pre-registrations again and shows as coming up on your website.')}</p>
  {/if}

  {#if photoCounts && photoCounts.total === 0}
    <p class="mt-3 text-sm text-slate-500">
      {$t("No photos yet. Adding a few makes this session's page on the public site far more interesting.")}
    </p>
  {/if}

  <div class="grid md:grid-cols-2 gap-4 mt-6">
    <div class="card p-5">
      <h2 class="text-lg font-semibold">{$t('QR code')}</h2>
      {#if detail.event.qrCodeUrl}
        <img src={detail.event.qrCodeUrl} alt={$t('QR Code')} class="mt-3 w-48 h-48" />
        <p class="mt-2 text-xs text-slate-500 break-all">{checkInUrl()}</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <a href={detail.event.qrCodeUrl} download class="btn-secondary btn-sm"><Download size={14} /> {$t('Download the QR code')}</a>
          <a href={`/admin/events/${id}/print`} target="_blank" class="btn-secondary btn-sm"><Printer size={14} /> {$t('Print view')}</a>
          {#if detail.event.status !== 'active'}
            <!-- Not during a session: the posters on the wall would stop working. -->
            <button class="btn-ghost btn-sm" on:click={regenerate}><RotateCw size={14} /> {$t('New QR code')}</button>
          {/if}
        </div>
      {:else}
        <p class="mt-3 text-sm text-slate-500">{$t('QR not yet generated')}</p>
        <button class="btn-secondary mt-3" on:click={regenerate}>{$t('Generate QR')}</button>
      {/if}
    </div>

    <!-- Everything about the session is editable here. It used to offer only
         the venue, the notes and whether it was published, so a session put in
         with the wrong date or a typo in its name could never be corrected. -->
    <div class="card p-5">
      <h2 class="text-lg font-semibold">{$t('Details')}</h2>
      {#if detailsLocked}
        <!-- While the session is running the boxes are locked, so a stray tap
             cannot move today's session on the public calendar. -->
        <p class="text-sm text-slate-600 mt-1">{$t('Locked while the session is running.')}</p>
        <button class="btn-secondary btn-sm mt-2" on:click={() => (unlockDetails = true)}>{$t('Change the details')}</button>
      {:else}
        <p class="text-xs text-slate-500 mt-1">{$t('Changes save as you go.')}</p>
      {/if}
      <fieldset disabled={detailsLocked} class="contents">

      <div class="mt-3">
        <label class="label" for="ename">{$t('Name')}</label>
        <input id="ename" class="input" value={detail.event.name}
          on:blur={(e) => e.currentTarget.value !== detail.event.name && update({ name: e.currentTarget.value })} />
      </div>

      <div class="mt-3">
        <label class="label" for="edate">{$t('Date')}</label>
        <input id="edate" type="date" class="input" value={detail.event.date}
          on:change={(e) => update({ date: e.currentTarget.value })} />
      </div>

      <div class="mt-3 grid grid-cols-2 gap-3">
        <div>
          <label class="label" for="estart">{$t('Starts')}</label>
          <input id="estart" type="time" class="input" value={detail.event.startTime.slice(0, 5)}
            on:change={(e) => update({ startTime: e.currentTarget.value })} />
        </div>
        <div>
          <label class="label" for="eend">{$t('Ends')}</label>
          <input id="eend" type="time" class="input" value={detail.event.endTime.slice(0, 5)}
            on:change={(e) => update({ endTime: e.currentTarget.value })} />
        </div>
      </div>

      <div class="mt-3">
        <label class="label" for="vid">{$t('Venue')}</label>
        <select id="vid" class="input" value={detail.event.venueId} on:change={(e) => update({ venueId: e.currentTarget.value })}>
          {#each venues as v}<option value={v.id}>{v.name}</option>{/each}
        </select>
      </div>

      <div class="mt-3">
        <label class="label" for="edesc">{$t('Description')}</label>
        <textarea id="edesc" class="input" rows="3"
          on:blur={(e) => e.currentTarget.value !== (detail.event.description ?? '') && update({ description: e.currentTarget.value || null })}
        >{detail.event.description ?? ''}</textarea>
        <p class="mt-1 text-xs text-slate-500">{$t('Shown to visitors on the public events page.')}</p>
      </div>

      <!-- The website switch is the banner at the top of the page; a second
           tick box here did the same thing in different words. -->

      {#if $cafeProfile?.linuxEnabled}
        <label class="mt-3 flex items-start gap-2">
          <input type="checkbox" class="mt-1" checked={detail.event.supportsLinux} on:change={(e) => update({ supportsLinux: e.currentTarget.checked })} />
          <span>
            {$t('Linux help at this session')}
            <span class="block text-xs text-slate-500">
              {$t('Says so on your public calendar, and lets you file Linux installs against this session.')}
            </span>
          </span>
        </label>
      {/if}

      <div class="mt-3">
        <label class="label" for="notes">{$t('Notes for organisers')}</label>
        <textarea id="notes" class="input" rows="3" on:blur={(e) => update({ notes: e.currentTarget.value })}>{detail.event.notes ?? ''}</textarea>
        <p class="mt-1 text-xs text-slate-500">{$t('Only visible here, never to visitors.')}</p>
      </div>
      </fieldset>
    </div>
  </div>

  <section class="mt-6">
    <h2 class="text-lg font-semibold mb-2">{$t('Repairers coming to this session')}</h2>
    <div class="card p-4 grid sm:grid-cols-2 md:grid-cols-3 gap-2">
      {#each users.filter((u: any) => u.isActive) as u}
        {@const attending = detail.attending.find((a: any) => a.userId === u.id)}
        <label class="flex items-center gap-2">
          <input type="checkbox" checked={!!attending} on:change={(e) => toggleAttendance(u.id, e.currentTarget.checked)} />
          <span>{u.displayName}</span>
        </label>
      {/each}
    </div>
  </section>

  <section class="mt-6">
    <h2 class="text-lg font-semibold mb-2">{$t('Items brought in ({n})', { n: detail.jobs.length })}</h2>
    <div class="card overflow-x-auto">
      <table class="w-full text-sm">
        <thead class="bg-slate-50 text-left text-slate-600">
          <tr><th class="px-3 py-2">{$t('Item')}</th><th class="px-3 py-2">{$t('Number')}</th><th class="px-3 py-2">{$t('Visitor')}</th><th class="px-3 py-2">{$t('Status')}</th></tr>
        </thead>
        <tbody class="divide-y divide-slate-100">
          {#each detail.jobs as j}
            <tr>
              <td class="px-3 py-2"><a href={`/admin/repairs/${j.id}`} class="font-medium text-brand-700 hover:underline">{j.itemDescription}</a></td>
              <td class="px-3 py-2 tabular-nums text-slate-600">{j.jobNumber}</td>
              <td class="px-3 py-2">{j.customerName ?? '-'}</td>
              <td class="px-3 py-2"><span class="badge badge-{j.status}">{statusLabel(j.status)}</span></td>
            </tr>
          {:else}
            <tr><td colspan="4" class="px-3 py-4 text-center text-slate-500">{$t('No items yet')}</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <!-- Rare, final actions live here, away from the everyday buttons at the
       top, so nobody cancels or deletes a session by mistake. Tinted panel,
       no coloured edge (see CLAUDE.md). -->
  {#if detail.event.status !== 'active'}
  <section class="mt-8 rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-5">
    <h2 class="font-semibold text-rose-900">{$t('Cancel or delete this session')}</h2>
    <p class="mt-1 text-sm text-rose-900/80">{$t('Cancel it if it is not going ahead. It stays in your records and shows as cancelled. Delete it only if you made it by mistake. A session with repairs recorded at it cannot be deleted.')}</p>
    <div class="mt-3 flex flex-wrap gap-2">
      {#if detail.event.status === 'scheduled'}
        <button class="btn-secondary" on:click={cancel}>{$t('Cancel this session')}</button>
      {/if}
      <button class="btn-danger-outline" on:click={remove}><Trash2 size={16} /> {$t('Delete this session')}</button>
    </div>
  </section>
  {/if}

  {#if showStart}
    <StartSessionDialog
      session={detail.event}
      on:close={() => (showStart = false)}
      on:published={load}
      on:started={async () => {
        showStart = false;
        await load();
      }}
    />
  {/if}
{/if}
