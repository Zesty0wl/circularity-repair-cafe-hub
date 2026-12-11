<script lang="ts">
  import { relativeDay } from '$lib/dates';
  import { statusLabel } from '$lib/staff/queue';
  import { page } from '$app/stores';
  import { beforeNavigate, goto } from '$app/navigation';
  import { onDestroy, onMount } from 'svelte';
  import { api } from '$lib/api';
  import { t, tNow, dateLocale } from '$lib/i18n';
  import { auth } from '$lib/stores/auth';
  import { cafe } from '$lib/stores/cafe';
  import PatBadge from '$lib/components/PatBadge.svelte';
  import { ArrowLeft, CheckCircle2, House, Zap } from 'lucide-svelte';
  import { PAT_RESULTS, type PatResult } from '@circularity/shared';

  $: id = $page.params.id;
  let detail: any = null;
  let categories: any[] = [];
  let allUsers: any[] = [];
  let busy = false;
  let claiming = false;
  let assigning = false;
  let assignError = '';
  let deleting = false;
  let saveError = '';
  /** When the form was last saved, to say so next to the Save button. */
  let savedAt: Date | null = null;
  /** Shown for a few seconds at the bottom of the screen after a save. */
  let toast = '';
  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  /** The form as it was last loaded or saved, to spot unsaved changes. */
  let savedSnapshot = '';
  /** Set by whoever is at the desk before an item goes offsite. */
  let contactChecked = false;
  /** What kind of thing it is, which the carbon saving is worked out from. */
  let factors: Array<{ id: string; label: string; category: string; co2eKg: number | null }> = [];
  let displacementRate = 0.5;
  /** Recording a PAT result from this page. */
  let patChoice: PatResult | null = null;
  let patNotes = '';
  let changingPat = false;
  let savingPat = false;
  let patError = '';

  $: myId = $auth?.user.id ?? null;
  $: status = detail?.job?.status as string | undefined;
  $: isMine = !!detail && detail.job.repairerId === myId && status === 'in_progress';
  $: canClaim = !!detail && (status === 'waiting' || status === 'awaiting_return' || status === 'offsite' || (status === 'in_progress' && detail.job.repairerId !== myId));
  // Repairers + admins can be assigned to a job. We exclude inactive accounts
  // so the dropdown stays short and only shows people who can actually work.
  $: assignableUsers = allUsers
    .filter((u) => u.isActive && (u.role === 'repairer' || u.role === 'admin' || u.role === 'super_admin'))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  let form = {
    itemDescription: '',
    itemBrand: '',
    faultDescription: '',
    categoryId: '',
    customerName: '',
    customerContact: '',
    outcomeNotes: '',
    partsUsed: '',
    environmentalSavingKg: '' as string | number,
    weightKg: '' as string | number,
    /** 'yes', 'no', or '' when nobody answered. */
    firstVisit: '' as '' | 'yes' | 'no',
    satisfaction: '' as '' | 'satisfied' | 'not_satisfied',
    satisfactionComment: '',
    cardNumber: '' as string | number,
    co2FactorId: '' as string,
    status: 'waiting',
  };

  /**
   * A number box's value, or null when it is empty. An emptied number box
   * gives null, not '', and Number(null) is 0. That once saved a carbon
   * saving of 0 kg, typed in, over the figure worked out for the item.
   */
  function numberOrNull(value: unknown): number | null {
    if (value === '' || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  /** The form as text, so an emptied number box matches an empty one. */
  function snapshot(f: typeof form): string {
    return JSON.stringify(Object.entries(f).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)]));
  }
  $: dirty = savedSnapshot !== '' && snapshot(form) !== savedSnapshot;

  function showToast(message: string) {
    toast = message;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = ''), 4000);
  }
  onDestroy(() => {
    if (toastTimer) clearTimeout(toastTimer);
  });

  // Leaving with unsaved changes loses them, so ask first.
  let leaving = false;
  beforeNavigate(({ cancel }) => {
    if (dirty && !leaving && !confirm(tNow('You have changes that are not saved. Leave this page and lose them?'))) cancel();
  });

  $: factorGroups = Array.from(
    factors.reduce((map, f) => {
      const list = map.get(f.category) ?? [];
      list.push(f);
      map.set(f.category, list);
      return map;
    }, new Map<string, typeof factors>()),
  ).map(([name, types]) => ({ name, types }));
  $: chosenFactor = factors.find((f) => f.id === form.co2FactorId) ?? null;
  $: estimate = chosenFactor?.co2eKg ? Math.round(chosenFactor.co2eKg * displacementRate * 10) / 10 : null;
  $: negativeSaving = (numberOrNull(form.environmentalSavingKg) ?? 0) < 0;
  // Going offsite: a repairer must be taking it, and the visitor's details
  // must have been read back to them.
  $: goingOffsite = form.status === 'offsite' && detail?.job.status !== 'offsite';
  $: offsiteBlocked = goingOffsite && (!detail?.job.repairerId || !form.customerContact.trim() || !contactChecked);
  $: if (!goingOffsite) contactChecked = false;

  /** Fetch the repair again without touching the form, so unsaved edits stay. */
  async function reloadDetail() {
    detail = await api(`/api/admin/repairs/${id}`);
  }

  async function load() {
    [detail, categories, allUsers] = await Promise.all([
      api(`/api/admin/repairs/${id}`),
      api('/api/admin/skill-categories'),
      api('/api/admin/users'),
    ]);
    form = {
      ...form,
      itemDescription: detail.job.itemDescription ?? '',
      itemBrand: detail.job.itemBrand ?? '',
      faultDescription: detail.job.faultDescription ?? '',
      categoryId: detail.job.itemCategoryId ?? '',
      customerName: detail.job.customerName ?? '',
      customerContact: detail.job.customerContact ?? '',
      outcomeNotes: detail.job.outcomeNotes ?? '',
      partsUsed: detail.job.partsUsed ?? '',
      environmentalSavingKg: detail.job.environmentalSavingKg ?? '',
      weightKg: detail.job.weightKg ?? '',
      firstVisit: detail.job.isFirstVisit === true ? 'yes' : detail.job.isFirstVisit === false ? 'no' : '',
      satisfaction: detail.job.satisfaction ?? '',
      satisfactionComment: detail.job.satisfactionComment ?? '',
      cardNumber: detail.job.cardNumber ?? '',
      co2FactorId: detail.job.co2FactorId ?? '',
      status: detail.job.status,
    };
    savedSnapshot = snapshot(form);
  }

  onMount(async () => {
    await load();
    try {
      const res = await fetch('/api/public/co2-factors');
      if (!res.ok) return;
      const body = (await res.json()) as { enabled: boolean; displacementRate: number; factors: typeof factors };
      if (!body.enabled) return;
      factors = body.factors;
      displacementRate = body.displacementRate;
    } catch {
      /* the picker just stays hidden */
    }
  });

  async function save() {
    saveError = '';
    if (negativeSaving) {
      saveError = tNow('The carbon saving cannot be less than 0 kg.');
      return;
    }
    if (offsiteBlocked) {
      saveError = !detail?.job.repairerId
        ? tNow('Choose the repairer who is taking the item home.')
        : !form.customerContact.trim()
          ? tNow("Add the visitor's phone number or email before the item goes offsite, so you can reach them when it is ready.")
          : tNow("Read the visitor's details back to them, then tick the box to say they are correct.");
      return;
    }
    busy = true;
    try {
      await api(`/api/admin/repairs/${id}`, {
        method: 'PATCH',
        json: {
          status: form.status,
          itemDescription: form.itemDescription,
          faultDescription: form.faultDescription,
          itemBrand: form.itemBrand || null,
          itemCategoryId: form.categoryId || null,
          ...(factors.length ? { co2FactorId: form.co2FactorId || null } : {}),
          customerName: form.customerName || null,
          customerContact: form.customerContact || null,
          outcomeNotes: form.outcomeNotes || null,
          partsUsed: form.partsUsed || null,
          environmentalSavingKg: numberOrNull(form.environmentalSavingKg),
          weightKg: numberOrNull(form.weightKg),
          isFirstVisit: form.firstVisit === 'yes' ? true : form.firstVisit === 'no' ? false : null,
          satisfaction: form.satisfaction || null,
          satisfactionComment: form.satisfactionComment || null,
          cardNumber: numberOrNull(form.cardNumber),
        },
      });
      await load();
      savedAt = new Date();
      showToast(tNow('Changes saved'));
    } catch (e: any) {
      saveError = e?.message ?? tNow('Could not save this repair');
    } finally { busy = false; }
  }

  function clock(d: Date): string {
    return d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
  }

  // Say whether this one item is electrical, whatever its category says.
  async function setElectrical(value: boolean) {
    patError = '';
    try {
      await api(`/api/repairer/jobs/${id}/electrical`, { method: 'PATCH', json: { isElectrical: value } });
      await reloadDetail();
      showToast(tNow('Changes saved'));
    } catch (e: any) {
      patError = e?.message ?? tNow('Could not save that change');
    }
  }

  // Record the PAT result. The hub saves your name and the time with it.
  async function savePat() {
    if (!patChoice) {
      patError = tNow('Choose Passed, Failed or Not needed');
      return;
    }
    savingPat = true;
    patError = '';
    try {
      await api(`/api/repairer/jobs/${id}/pat`, {
        method: 'PATCH',
        json: { result: patChoice, notes: patNotes.trim() || null },
      });
      patChoice = null;
      patNotes = '';
      changingPat = false;
      await reloadDetail();
      showToast(tNow('PAT result saved'));
    } catch (e: any) {
      patError = e?.message ?? tNow('Could not save the PAT result');
    } finally {
      savingPat = false;
    }
  }

  async function claim() {
    if (status === 'in_progress' && detail.job.repairerId && detail.job.repairerId !== myId) {
      const owner = detail.repairer?.displayName ?? tNow('another repairer');
      if (!confirm(tNow('Take over this repair from {owner}? It will be yours instead of theirs.', { owner }))) return;
    }
    claiming = true;
    try {
      await api(`/api/repairer/jobs/${id}/accept`, { method: 'PATCH', json: {} });
      await load();
    } finally { claiming = false; }
  }

  // Admin reassignment. We only set repairerId here — the job's status is left
  // as-is so admins can pre-assign a "waiting" job to a volunteer without
  // misreporting it as already in progress. The assignee can then accept it
  // (or the admin can flip the status manually via the form below).
  async function assignTo(userId: string) {
    assigning = true;
    assignError = '';
    try {
      await api(`/api/admin/repairs/${id}`, {
        method: 'PATCH',
        json: { repairerId: userId || null },
      });
      // Only the assignment changed, so keep any other edits in the form.
      await reloadDetail();
      showToast(userId ? tNow('Repairer assigned') : tNow('Repairer removed'));
    } catch (e: any) {
      assignError = e?.message ?? tNow('Could not reassign');
    } finally {
      assigning = false;
    }
  }

  // Permanently delete the repair (and its photos). Irreversible, so we confirm
  // first and then return to the list once the server has removed it.
  async function deleteRepair() {
    if (!detail) return;
    if (!confirm(tNow('Permanently delete repair {number}? This also removes its photos and cannot be undone.', { number: detail.job.jobNumber }))) return;
    deleting = true;
    try {
      await api(`/api/admin/repairs/${id}`, { method: 'DELETE' });
      leaving = true;
      await goto('/admin/repairs');
    } catch (e: any) {
      alert(e?.message ?? tNow('Could not delete repair'));
      deleting = false;
    }
  }
</script>

<svelte:head><title>{detail?.job?.itemDescription ?? $t('Repair')}</title></svelte:head>

{#if detail}
  <a href="/admin/repairs" class="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-700"><ArrowLeft size={14} /> {$t('Back to repairs')}</a>
  <!-- The item's name is what people remember, so it is the title. The
       number is there for matching paper cards and labels. -->
  <h1 class="text-2xl font-bold mt-1">{detail.job.itemDescription || detail.job.jobNumber}</h1>
  <p class="text-slate-600"><span class="tabular-nums">{detail.job.jobNumber}</span> · {detail.event?.name} · {relativeDay(detail.event?.date, { weekday: 'long', year: true })}</p>

  <div class="mt-3 flex flex-wrap items-center gap-3 text-sm">
    <span class="badge badge-{detail.job.status}">{statusLabel(detail.job.status)}</span>
    {#if detail.repairer}
      <span class="text-slate-600">{$t('Repairer:')} <strong>{isMine ? $t('you') : detail.repairer.displayName}</strong></span>
    {:else}
      <span class="text-slate-500">{$t('No repairer assigned')}</span>
    {/if}
    {#if canClaim}
      <button class="btn-primary ml-auto" disabled={claiming} on:click={claim}>
        {status === 'waiting' ? $t('Claim this repair') : status === 'offsite' ? $t('It is back: carry on') : status === 'awaiting_return' ? $t('They are back: carry on') : $t('Take over this repair')}
      </button>
    {/if}
  </div>


  {#if detail.preRegistration}
    <div class="card p-4 mt-4 max-w-2xl">
      <h2 class="font-semibold">{$t('Pre-registered')}</h2>
      <p class="mt-1 text-sm text-slate-600">{$t('The visitor told us about this item on {date}, before the session.', { date: new Date(detail.preRegistration.createdAt).toLocaleDateString(dateLocale(), { dateStyle: 'medium' }) })}</p>
      {#if detail.preRegistration.researchNotes}
        <p class="mt-2 text-sm text-slate-700 whitespace-pre-line">{detail.preRegistration.researchNotes}</p>
      {/if}
    </div>
  {/if}

  <div class="card p-4 mt-4 max-w-2xl">
    <label class="label" for="assign">{$t('Assign to repairer')}</label>
    <div class="flex flex-wrap items-center gap-2">
      <select
        id="assign"
        class="input flex-1 min-w-[200px]"
        disabled={assigning}
        value={detail.job.repairerId ?? ''}
        on:change={(e) => assignTo((e.currentTarget as HTMLSelectElement).value)}
      >
        <option value="">{$t('Unassigned')}</option>
        {#each assignableUsers as u}
          <option value={u.id}>
            {u.displayName}{u.id === myId ? $t(' (you)') : ''}{u.role !== 'repairer' ? ` · ${$t(u.role.replace('_', ' '))}` : ''}
          </option>
        {/each}
      </select>
      {#if detail.job.repairerId}
        <button class="btn-ghost" disabled={assigning} on:click={() => assignTo('')}>{$t('Unassign')}</button>
      {/if}
      {#if assigning}<span class="text-xs text-slate-500">{$t('Saving…')}</span>{/if}
    </div>
    {#if assignError}<p class="text-sm text-rose-600 mt-2">{assignError}</p>{/if}
    <p class="text-xs text-slate-500 mt-2">{$t('This saves straight away.')}</p>
  </div>

  <div class="card p-6 mt-4 max-w-2xl space-y-4">
    <div>
      <!-- First in the form, in the same words as the badge at the top. It
           used to be at the very bottom, worded differently. -->
      <!-- Big labelled buttons, like the repairer's own page, instead of a
           dropdown that hid the choices. Saved with "Save changes". -->
      <p class="label" id="st-label">{$t('Where is it up to?')}</p>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-labelledby="st-label">
        {#each ['waiting', 'in_progress', 'completed', 'cannot_repair', 'awaiting_return', 'offsite'] as st}
          <label class="flex items-center gap-2 rounded-xl px-3 py-3 cursor-pointer ring-1 transition-colors {form.status === st ? 'bg-brand-50 ring-2 ring-brand-600 font-semibold text-slate-900' : 'bg-white ring-slate-300 text-slate-800 hover:bg-slate-50'}">
            <input type="radio" class="sr-only" name="status" value={st} bind:group={form.status} />
            <span class="status-dot status-dot-{st}"></span> {statusLabel(st)}
          </label>
        {/each}
      </div>
    </div>
    {#if goingOffsite}
      <!-- Before an item leaves the hall, check how to reach the visitor. -->
      <div class="rounded-xl bg-amber-50 ring-1 ring-amber-200 p-4 space-y-3">
        <p class="font-medium text-amber-950 flex items-center gap-2"><House size={18} /> {$t('Before the item leaves, check the visitor’s details')}</p>
        <p class="text-sm text-amber-900">{$t('Read the name and phone number back to the visitor. A wrong digit is hard to find out later, when the item is ready.')}</p>
        {#if !detail.job.repairerId}
          <p class="text-sm text-rose-700">{$t('First, use “Assign to repairer” above to choose who is taking it home.')}</p>
        {:else}
          <p class="text-sm text-amber-900">{$t('{name} is taking it home.', { name: detail.repairer?.displayName ?? '' })}</p>
        {/if}
        <div class="grid sm:grid-cols-2 gap-3">
          <div><label class="label" for="ocn">{$t('Visitor’s name')}</label><input id="ocn" class="input" maxlength="50" bind:value={form.customerName} /></div>
          <div><label class="label" for="occ">{$t('Phone number or email')}</label><input id="occ" class="input" maxlength="100" bind:value={form.customerContact} /></div>
        </div>
        <label class="flex items-start gap-3 text-sm cursor-pointer">
          <input type="checkbox" class="h-5 w-5 rounded border-slate-300 text-brand-600 mt-0.5" bind:checked={contactChecked} />
          <span class="text-slate-900">{$t('I have read these details back to the visitor, and they are correct.')}</span>
        </label>
      </div>
    {/if}
    <div class="grid sm:grid-cols-2 gap-3">
      <div><label class="label" for="im">{$t('Item')}</label><input id="im" class="input" bind:value={form.itemDescription} /></div>
      <div><label class="label" for="br">{$t('Brand')}</label><input id="br" class="input" bind:value={form.itemBrand} /></div>
    </div>
    {#if $cafe?.cardNumbersEnabled || form.cardNumber !== ''}
      <div class="grid sm:grid-cols-2 gap-3">
        <div><label class="label" for="cn2">{$t('Card number')}</label><input id="cn2" class="input" type="number" min="1" max="999" bind:value={form.cardNumber} /></div>
      </div>
    {/if}
    <div>
      <label class="label" for="cat">{$t('Category')}</label>
      <select id="cat" class="input" bind:value={form.categoryId}>
        <option value="">{$t('No category')}</option>
        {#each categories as c}<option value={c.id}>{$t(c.name)}</option>{/each}
      </select>
    </div>
    <div><label class="label" for="ft">{$t('What is wrong')}</label><textarea id="ft" class="input" rows="3" bind:value={form.faultDescription}></textarea></div>
    <div class="grid sm:grid-cols-2 gap-3">
      <div><label class="label" for="cn">{$t('Visitor')}</label><input id="cn" class="input" bind:value={form.customerName} /></div>
      <div><label class="label" for="cc">{$t('Contact')}</label><input id="cc" class="input" bind:value={form.customerContact} /></div>
    </div>
    <div><label class="label" for="on">{$t('Notes')} <span class="font-normal text-slate-600">{$t('(the visitor sees these)')}</span></label><textarea id="on" class="input" rows="3" bind:value={form.outcomeNotes}></textarea></div>
    <div><label class="label" for="pa">{$t('Parts used')}</label><input id="pa" class="input" bind:value={form.partsUsed} /></div>
    <!-- The carbon saving, the same choices a repairer has when they finish. -->
    <div class="rounded-xl ring-1 ring-slate-200 p-4 space-y-3">
      <p class="font-medium text-slate-900">{$t('Carbon saving')}</p>
      {#if factors.length}
        <div>
          <label class="label" for="ctype">{$t('What kind of thing is it?')}</label>
          <select id="ctype" class="input" bind:value={form.co2FactorId}>
            <option value="">{$t('Not recorded')}</option>
            {#each factorGroups as group}
              <optgroup label={$t(group.name)}>
                {#each group.types as type (type.id)}
                  <option value={type.id}>{$t(type.label)}</option>
                {/each}
              </optgroup>
            {/each}
          </select>
          <p class="text-xs text-slate-500 mt-1">
            {#if estimate !== null}{$t('This gives about {n} kg.', { n: estimate })} {:else if chosenFactor}{$t('There is no figure for this kind of thing.')} {/if}
            <a class="underline" href="/about#carbon" target="_blank">{$t('How the figure is worked out')}</a>
          </p>
        </div>
      {/if}
      <div>
        <label class="label" for="es">{factors.length ? $t('Or type a figure (kg, optional)') : $t('Saving (kg)')}</label>
        <input id="es" class="input" type="number" min="0" max="10000" step="0.001" aria-invalid={negativeSaving} bind:value={form.environmentalSavingKg} />
        {#if negativeSaving}
          <p class="text-sm text-rose-700 mt-1">{$t('The carbon saving cannot be less than 0 kg.')}</p>
        {:else if factors.length}
          <p class="text-xs text-slate-500 mt-1">{$t('A figure you type in is used instead of the one worked out from the kind of thing.')}</p>
        {/if}
      </div>
      {#if detail.job.co2SavingKg !== null && detail.job.co2SavingKg !== undefined && !dirty}
        <p class="text-sm text-slate-600">{detail.job.co2SavingSource === 'manual' ? $t('Recorded: {n} kg, typed in.', { n: Number(detail.job.co2SavingKg) }) : $t('Recorded: {n} kg, worked out from the kind of thing.', { n: Number(detail.job.co2SavingKg) })}</p>
      {/if}
    </div>
    <!-- Shown while the cafe asks for them, or when this repair already has an answer. -->
    {#if $cafe?.weighItemsEnabled || $cafe?.askFirstVisitEnabled || form.weightKg !== '' || form.firstVisit !== ''}
      <div class="grid sm:grid-cols-2 gap-3">
        {#if $cafe?.weighItemsEnabled || form.weightKg !== ''}
          <div><label class="label" for="wt">{$t('Weight (kg)')}</label><input id="wt" class="input" type="number" min="0" step="0.001" bind:value={form.weightKg} /></div>
        {/if}
        {#if $cafe?.askFirstVisitEnabled || form.firstVisit !== ''}
          <div>
            <label class="label" for="fv">{$t('First visit')}</label>
            <select id="fv" class="input" bind:value={form.firstVisit}>
              <option value="">{$t('Not answered')}</option>
              <option value="yes">{$t('Yes')}</option>
              <option value="no">{$t('No')}</option>
            </select>
          </div>
        {/if}
      </div>
    {/if}
    {#if $cafe?.askSatisfactionEnabled || form.satisfaction !== '' || form.satisfactionComment !== ''}
    <div class="grid sm:grid-cols-2 gap-3">
      <div>
        <label class="label" for="sat">{$t('Satisfaction')}</label>
        <select id="sat" class="input" bind:value={form.satisfaction}>
          <option value="">{$t('Not recorded')}</option>
          <option value="satisfied">{$t('Satisfied')}</option>
          <option value="not_satisfied">{$t('Not satisfied')}</option>
        </select>
      </div>
      <div><label class="label" for="satc">{$t('Comment')}</label><input id="satc" class="input" maxlength="500" bind:value={form.satisfactionComment} /></div>
    </div>
    {/if}
    {#if saveError}<p class="text-sm text-rose-700">{saveError}</p>{/if}
    <!-- While there are unsaved changes the Save button stays in view at the
         bottom of the screen, so nobody has to scroll to find it or wonder
         whether their change was kept. -->
    <div class="flex flex-wrap items-center justify-end gap-3 {dirty ? 'sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 z-10 -mx-6 -mb-6 px-6 py-4 bg-amber-50 ring-1 ring-amber-200 rounded-b-2xl' : ''}">
      {#if dirty}
        <p class="text-sm text-amber-900 font-medium">{$t('You have changes that are not saved yet.')}</p>
      {:else if savedAt}
        <p class="text-sm text-emerald-700 flex items-center gap-1.5"><CheckCircle2 size={16} /> {$t('Saved at {time}.', { time: clock(savedAt) })}</p>
      {/if}
      <button class="btn-primary" on:click={save} disabled={busy || negativeSaving || offsiteBlocked}>{busy ? $t('Saving…') : $t('Save changes')}</button>
    </div>
  </div>

  <!-- Below the main details: most people open this page to correct
       something, not to record the electrical test. -->
  {#if detail.pat}
    <!-- The PAT test, while the cafe does PAT tests. An admin can record the
         result here at any time, also after the repair is finished. -->
    <div class="card p-4 mt-4 max-w-2xl space-y-3">
      <h2 class="font-semibold flex items-center gap-1.5"><Zap size={16} class="text-amber-700" /> {$t('Electrical safety test (PAT)')}</h2>
      <label class="flex items-start gap-3 text-sm cursor-pointer">
        <input
          type="checkbox"
          class="h-5 w-5 rounded border-slate-300 text-brand-600 mt-0.5"
          checked={detail.pat.needed}
          on:change={(e) => setElectrical(e.currentTarget.checked)}
        />
        <span>
          <span class="font-medium text-slate-900">{$t('This is an electrical item')}</span>
          <span class="block text-xs text-slate-500">
            {#if detail.pat.itemIsElectrical === null}{$t('Set from its category.')}{:else}{$t('Changed for this item.')}{/if}
            {$t('Electrical items need a PAT test.')}
          </span>
        </span>
      </label>

      {#if detail.pat.result && !changingPat}
        <div class="text-sm">
          <p class="flex flex-wrap items-center gap-2">
            <PatBadge result={detail.pat.result} />
            <span class="text-slate-600">
              {#if detail.pat.testedByName && detail.pat.testedAt}{$t('Recorded by {name} on {date}', { name: detail.pat.testedByName, date: new Date(detail.pat.testedAt).toLocaleString(dateLocale(), { dateStyle: 'medium', timeStyle: 'short' }) })}{:else if detail.pat.testedByName}{$t('Recorded by {name}', { name: detail.pat.testedByName })}{:else if detail.pat.testedAt} {$t('on {date}', { date: new Date(detail.pat.testedAt).toLocaleString(dateLocale(), { dateStyle: 'medium', timeStyle: 'short' }) })}{/if}
            </span>
          </p>
          {#if detail.pat.notes}<p class="mt-1 text-slate-700 whitespace-pre-line">{detail.pat.notes}</p>{/if}
          {#if detail.pat.result === 'fail' && detail.job.status === 'completed'}
            <p class="mt-2 text-amber-900 bg-amber-50 rounded-lg px-3 py-2">{$t('This item failed its PAT test, but its status is Completed. Change the status to Cannot repair, or record a new result.')}</p>
          {/if}
          <button type="button" class="mt-2 text-sm text-slate-600 underline underline-offset-2" on:click={() => { changingPat = true; patChoice = null; patNotes = ''; patError = ''; }}>{$t('Record a new result')}</button>
        </div>
      {:else if detail.pat.needed || changingPat}
        <div>
          {#if !detail.pat.result}<p class="text-sm text-slate-600">{$t('No result recorded yet.')}</p>{/if}
          <p class="mt-2 text-sm font-medium text-slate-900">{$t('Test result')}</p>
          <div class="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label={$t('Test result')}>
            {#each PAT_RESULTS as r}
              <button
                type="button"
                role="radio"
                aria-checked={patChoice === r.value}
                class="rounded-lg px-2 py-2 text-sm font-medium ring-1 transition {patChoice === r.value
                  ? r.value === 'pass'
                    ? 'ring-2 ring-emerald-500 bg-emerald-50 text-emerald-900'
                    : r.value === 'fail'
                      ? 'ring-2 ring-rose-500 bg-rose-50 text-rose-900'
                      : 'ring-2 ring-slate-500 bg-slate-50 text-slate-900'
                  : 'ring-slate-200 bg-white hover:bg-slate-50 text-slate-700'}"
                on:click={() => (patChoice = r.value)}
              >{$t(r.label)}</button>
            {/each}
          </div>
          <label class="label mt-3" for="patnotes">{$t('Notes about the test')} <span class="font-normal text-slate-600">{$t('(optional)')}</span></label>
          <input id="patnotes" class="input" maxlength="500" placeholder={$t('For example: battery only, or why it failed')} bind:value={patNotes} />
          <p class="mt-1 text-xs text-slate-500">{$t('Your name and the time are saved with the result.')}</p>
          <div class="mt-3 flex flex-wrap items-center justify-end gap-2">
            {#if changingPat}
              <button type="button" class="btn-ghost" disabled={savingPat} on:click={() => { changingPat = false; patChoice = null; patError = ''; }}>{$t('Cancel')}</button>
            {/if}
            {#if !patChoice}<p class="text-sm text-slate-600 mr-auto">{$t('Choose a result first.')}</p>{/if}
            <button type="button" class="btn-primary" disabled={savingPat || !patChoice} on:click={savePat}>{savingPat ? $t('Saving…') : $t('Save test result')}</button>
          </div>
        </div>
      {/if}
      {#if patError}<p class="text-sm text-rose-700">{patError}</p>{/if}
    </div>
  {/if}

  {#if detail.images?.length}
    <section class="mt-6">
      <h2 class="text-lg font-semibold mb-2">{$t('Photos')}</h2>
      <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {#each detail.images as img}
          <a href={`/uploads/${img.filePath}`} target="_blank" rel="noopener">
            <img src={`/uploads/${img.filePath}`} alt={$t(img.stage)} class="w-full aspect-square object-cover rounded-xl ring-1 ring-slate-200" />
          </a>
        {/each}
      </div>
    </section>
  {/if}

  <section class="mt-8 max-w-2xl">
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-rose-50 ring-1 ring-rose-200 p-4">
      <div class="min-w-0">
        <p class="font-semibold text-rose-900">{$t('Delete this repair')}</p>
        <p class="text-sm text-rose-700">{$t('Permanently removes this repair record and any photos. This cannot be undone.')}</p>
      </div>
      <button class="btn-danger-outline shrink-0" disabled={deleting} on:click={deleteRepair}>
        {deleting ? $t('Deleting…') : $t('Delete repair')}
      </button>
    </div>
  </section>
{/if}

<!-- Says a save worked, wherever on the page you are. -->
<div class="fixed inset-x-0 bottom-4 z-50 flex justify-center pointer-events-none" role="status" aria-live="polite">
  {#if toast}
    <p class="pointer-events-auto rounded-xl bg-emerald-700 text-white px-4 py-2.5 shadow-lg flex items-center gap-2 text-sm font-medium">
      <CheckCircle2 size={18} /> {toast}
    </p>
  {/if}
</div>
