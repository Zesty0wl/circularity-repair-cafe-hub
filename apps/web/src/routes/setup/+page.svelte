<script lang="ts">
  import { goto } from '$app/navigation';
  import { api } from '$lib/api';
  import { auth } from '$lib/stores/auth';
  import { loadCafe, loadSetupStatus, setupCompleted } from '$lib/stores/cafe';
  import { FONT_OPTIONS } from '@circularity/shared';
  import ProgressBar from '$lib/components/ProgressBar.svelte';
  import TelemetryChoice from '$lib/components/TelemetryChoice.svelte';
  import ListingPicker, { type ListingAnswer } from '$lib/components/ListingPicker.svelte';
  import IfixitKeyForm from '$lib/components/IfixitKeyForm.svelte';
  import BackupImport from '$lib/components/BackupImport.svelte';
  import { CheckCircle2 } from 'lucide-svelte';
  import { onMount } from 'svelte';
  import { t, tNow } from '$lib/i18n';

  const TOTAL = 10;
  let step = 1;

  let admin = { displayName: '', email: '', password: '', confirm: '' };
  let cafe = { name: '', tagline: '', contactEmail: '', websiteUrl: '', description: '' };
  let venue = { name: '', addressLine1: '', addressLine2: '', town: '', postcode: '', notes: '' };
  /** A cafe that meets in different places has no home venue. */
  let movesAround = false;
  let publicUrl = '';

  // Branding — all optional; unset falls back to the Circularity defaults.
  const HEX_RE = /^#[0-9a-fA-F]{6}$/;
  function normaliseHex(v: unknown, fallback: string): string {
    return typeof v === 'string' && HEX_RE.test(v) ? v : fallback;
  }
  let brand = {
    primaryColor: '#1B6B5A',
    accentEnabled: false,
    accentColor: '#ED6A42',
    headingFont: '',
    bodyFont: '',
  };

  // Sharing our numbers with the project. Ticked to start with, and the step
  // says plainly what is and is not sent, so it is a choice rather than a
  // default nobody saw.
  let telemetryLevel: 'none' | 'standard' | 'community' = 'standard';

  // Repair guides from iFixit. Off to start with, because they need a key.
  let wantGuides = false;
  let guidesKey = '';
  let guidesExpiry = '';

  // The cafe's own listing on repaircafe.org, if it has one. Suggestions come
  // from the name and venue typed in the steps before.
  let listingSlug: string | null = null;
  let notListed = false;
  let listingAvailable = true;
  $: if (listingSlug) notListed = false;

  function loadListings(q: string) {
    const params = new URLSearchParams({ name: cafe.name, town: venue.town, postcode: venue.postcode });
    if (q) params.set('q', q);
    return api<ListingAnswer>(`/api/setup/repaircafe-listings?${params}`, { autoRefresh: false });
  }

  let busy = false;
  let error = '';
  let validating = false;
  let urlOk: boolean | null = null;

  // A Cloudflare hub can take over from an existing hub instead of starting
  // empty. The status call says whether this one can.
  let canImport = false;
  let importing = false;

  onMount(async () => {
    if (typeof window !== 'undefined') publicUrl = window.location.origin;
    try {
      const status = await api<{ canImport?: boolean }>('/api/setup/status', { autoRefresh: false });
      canImport = status.canImport === true;
    } catch {
      canImport = false;
    }
  });

  async function imported() {
    await loadSetupStatus();
  }

  function passwordValid(): string | null {
    if (admin.password.length < 10) return tNow('At least 10 characters');
    if (!/[A-Z]/.test(admin.password)) return tNow('Needs an uppercase letter');
    if (!/[a-z]/.test(admin.password)) return tNow('Needs a lowercase letter');
    if (!/[0-9]/.test(admin.password)) return tNow('Needs a number');
    if (admin.password !== admin.confirm) return tNow('Passwords do not match');
    return null;
  }

  function emailValid(value = admin.email): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  }

  /** Add https:// when someone types "www.ourcafe.org", and check the result. */
  function webAddress(value: string): string | null {
    const v = value.trim();
    if (!v) return '';
    const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
    try {
      const url = new URL(withScheme);
      return url.hostname.includes('.') ? withScheme : null;
    } catch {
      return null;
    }
  }

  async function next() {
    error = '';
    if (step === 2) {
      if (!admin.displayName.trim()) return (error = tNow('Please enter your name'));
      if (admin.displayName.trim().length > 100) return (error = tNow('Your name: Use at most {n} characters.', { n: 100 }));
      if (!emailValid()) return (error = tNow('Please enter a valid email'));
      const pe = passwordValid();
      if (pe) return (error = pe);
    }
    // Check everything the server checks, so "Complete setup" does not fail
    // at the very end over a box filled in several steps before.
    if (step === 3) {
      if (!cafe.name.trim()) return (error = tNow('Please enter the cafe name'));
      if (cafe.name.trim().length > 200) return (error = tNow('Cafe name: Use at most {n} characters.', { n: 200 }));
      if (cafe.contactEmail.trim() && !emailValid(cafe.contactEmail)) {
        return (error = tNow('Contact email: Enter a valid email address.'));
      }
      const site = webAddress(cafe.websiteUrl);
      if (site === null) return (error = tNow('Website: Enter a full web address that starts with https://'));
      cafe.websiteUrl = site;
      if (cafe.description.trim().length > 2000) return (error = tNow('Description: Use at most {n} characters.', { n: 2000 }));
    }
    if (step === 4) {
      if (!venue.name.trim()) return (error = tNow('Please enter your venue name'));
      if (venue.name.trim().length > 200) return (error = tNow('Venue name: Use at most {n} characters.', { n: 200 }));
      if (venue.postcode.trim().length > 20) return (error = tNow('Postcode: Use at most {n} characters.', { n: 20 }));
      if (joinAddress().length > 500) return (error = tNow('Venue address: Use at most {n} characters.', { n: 500 }));
      if (venue.notes.trim().length > 1000) return (error = tNow('Venue notes: Use at most {n} characters.', { n: 1000 }));
    }
    if (step === 6) {
      if (!publicUrl.trim()) return (error = tNow('Public URL is required'));
      try { new URL(publicUrl); } catch { return (error = tNow('Please enter a valid URL')); }
    }
    if (step === 8 && wantGuides) {
      if (!guidesKey.trim()) return (error = tNow('Paste your iFixit key, or untick the box. You can add it later in Settings.'));
      busy = true;
      try {
        await api('/api/setup/ifixit-key', { method: 'POST', json: { key: guidesKey.trim() }, autoRefresh: false });
      } catch (err: any) {
        return (error = err?.message || tNow('That did not save. Please try again.'));
      } finally {
        busy = false;
      }
    }
    step++;
  }

  function prev() {
    error = '';
    if (step > 1) step--;
  }

  async function pingUrl() {
    validating = true;
    urlOk = null;
    try {
      const res = await fetch('/api/public/ping');
      urlOk = res.ok;
    } catch {
      urlOk = false;
    } finally {
      validating = false;
    }
  }

  function joinAddress(): string {
    return [venue.addressLine1, venue.addressLine2, venue.town].filter((x) => x.trim()).join('\n');
  }

  async function submit() {
    busy = true;
    error = '';
    try {
      const payload = {
        admin: {
          displayName: admin.displayName.trim(),
          email: admin.email.trim().toLowerCase(),
          password: admin.password,
        },
        cafe: {
          name: cafe.name.trim(),
          tagline: cafe.tagline.trim() || null,
          contactEmail: cafe.contactEmail.trim() || null,
          websiteUrl: cafe.websiteUrl.trim() || null,
          description: cafe.description.trim() || null,
          primaryColor: normaliseHex(brand.primaryColor, '#1B6B5A'),
          accentColor: brand.accentEnabled ? normaliseHex(brand.accentColor, '#ED6A42') : null,
          headingFont: brand.headingFont || null,
          bodyFont: brand.bodyFont || null,
        },
        venue: {
          name: venue.name.trim(),
          address: joinAddress() || null,
          postcode: venue.postcode.trim() || null,
          notes: venue.notes.trim() || null,
          isHomeVenue: !movesAround,
        },
        publicUrl: publicUrl.trim(),
        telemetry: { level: telemetryLevel },
        guides: wantGuides ? { key: guidesKey.trim(), expiresOn: guidesExpiry || null } : { key: null },
        // Left out when the directory could not be reached, so the dashboard
        // asks once the hub is running.
        repaircafeListing: listingAvailable ? { slug: listingSlug, notListed } : undefined,
      };
      const body = await api<{ accessToken: string; user: any }>('/api/setup/complete', {
        method: 'POST',
        json: payload,
        autoRefresh: false,
      });
      auth.set({ accessToken: body.accessToken, user: body.user });
      await loadSetupStatus();
      await loadCafe();
      goto('/admin/dashboard');
    } catch (err: any) {
      error = err?.message || tNow('Setup failed');
    } finally {
      busy = false;
    }
  }
</script>

<main class="min-h-screen bg-slate-100 py-10 px-4">
  <div class="max-w-xl mx-auto">
    <div class="mb-8">
      <span class="font-semibold text-lg text-pine">Repair Cafe Hub</span>
    </div>
    <ProgressBar current={step} total={TOTAL} />

    <div class="mt-6 card p-8">
      {#if step === 1 && importing}
        <h1 class="text-2xl font-semibold">{$t('Move from an existing hub')}</h1>
        <p class="mt-3 text-slate-700">
          {$t('Bring everything across from the hub you use now: accounts, sessions, repairs, photos and settings. Your volunteers keep their passwords.')}
        </p>
        <div class="mt-6">
          <BackupImport mode="setup" on:done={imported} />
        </div>
        <div class="mt-6 flex gap-3">
          <button class="btn-secondary" on:click={() => (importing = false)}>{$t('Back')}</button>
          {#if $setupCompleted}
            <button class="btn-primary flex-1" on:click={() => goto('/login')}>{$t('Sign in')}</button>
          {/if}
        </div>
      {:else if step === 1}
        <h1 class="text-2xl font-semibold">{$t('Welcome')}</h1>
        <p class="mt-3 text-slate-700">{$t('This wizard sets up your repair cafe hub. You will create your admin account, add your cafe details and say where you meet. It takes a few minutes.')}</p>
        <button class="btn-primary mt-8 w-full" on:click={next}>{$t("Let's get started")}</button>
        {#if canImport}
          <div class="mt-6 border-t border-slate-200 pt-6">
            <p class="text-sm text-slate-700">{$t('Already running a hub somewhere else?')}</p>
            <button class="btn-secondary mt-3 w-full" on:click={() => (importing = true)}>{$t('Move from an existing hub')}</button>
          </div>
        {/if}
      {:else if step === 2}
        <h1 class="text-2xl font-semibold">{$t('Create your admin account')}</h1>
        <p class="mt-2 text-slate-600">{$t('This account will be the system administrator. You can add more team members later.')}</p>
        <div class="mt-6 space-y-4">
          <div>
            <label class="label" for="dn">{$t('Your name')}</label>
            <input id="dn" class="input" maxlength="100" bind:value={admin.displayName} autocomplete="name" />
          </div>
          <div>
            <label class="label" for="em">{$t('Email address')}</label>
            <input id="em" type="email" class="input" bind:value={admin.email} autocomplete="email" />
          </div>
          <div>
            <label class="label" for="pw">{$t('Password')}</label>
            <input id="pw" type="password" class="input" bind:value={admin.password} autocomplete="new-password" />
            <p class="mt-1 text-xs text-slate-500">{$t('Use at least 10 characters, with upper and lower case letters and a number.')}</p>
          </div>
          <div>
            <label class="label" for="cf">{$t('Confirm password')}</label>
            <input id="cf" type="password" class="input" bind:value={admin.confirm} autocomplete="new-password" />
          </div>
        </div>
      {:else if step === 3}
        <h1 class="text-2xl font-semibold">{$t('Your repair cafe')}</h1>
        <div class="mt-6 space-y-4">
          <div>
            <label class="label" for="cn">{$t('Repair cafe name')}</label>
            <input id="cn" class="input" maxlength="200" bind:value={cafe.name} />
          </div>
          <div>
            <label class="label" for="ct">{$t('Tagline (optional)')}</label>
            <input id="ct" class="input" maxlength="120" bind:value={cafe.tagline} />
          </div>
          <div>
            <label class="label" for="ce">{$t('Contact email (optional)')}</label>
            <input id="ce" type="email" class="input" bind:value={cafe.contactEmail} />
          </div>
          <div>
            <label class="label" for="cw">{$t('Website (optional)')}</label>
            <input id="cw" type="url" class="input" placeholder="https://..." bind:value={cafe.websiteUrl} />
          </div>
          <div>
            <label class="label" for="cd">{$t('About (optional)')}</label>
            <textarea id="cd" class="input" rows="4" bind:value={cafe.description}></textarea>
          </div>
        </div>
      {:else if step === 4}
        <h1 class="text-2xl font-semibold">{$t('Where you meet')}</h1>
        <p class="mt-2 text-slate-600">{$t('Where do you usually hold events? If you meet in different places, add the first one you will use. You can add more venues later, under Venues.')}</p>
        <div class="mt-6 space-y-4">
          <label class="flex items-start gap-3 text-sm cursor-pointer rounded-xl bg-slate-50 ring-1 ring-slate-200 p-3">
            <input type="checkbox" class="h-5 w-5 rounded border-slate-300 text-brand-600 mt-0.5" bind:checked={movesAround} />
            <span>
              <span class="font-medium text-slate-900">{$t('We move between different venues')}</span>
              <span class="block text-slate-600">{$t('Then this is not your home venue. Each session shows its own venue on your website.')}</span>
            </span>
          </label>
          <div>
            <label class="label" for="vn">{$t('Venue name')}</label>
            <input id="vn" class="input" maxlength="200" bind:value={venue.name} />
          </div>
          <div>
            <label class="label" for="va1">{$t('Address line 1')}</label>
            <input id="va1" class="input" bind:value={venue.addressLine1} />
          </div>
          <div>
            <label class="label" for="va2">{$t('Address line 2 (optional)')}</label>
            <input id="va2" class="input" bind:value={venue.addressLine2} />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label" for="vt">{$t('Town / city')}</label>
              <input id="vt" class="input" bind:value={venue.town} />
            </div>
            <div>
              <label class="label" for="vp">{$t('Postcode')}</label>
              <input id="vp" class="input" maxlength="20" bind:value={venue.postcode} />
            </div>
          </div>
          <div>
            <label class="label" for="vno">{$t('Notes (parking, accessibility, optional)')}</label>
            <textarea id="vno" class="input" rows="3" bind:value={venue.notes}></textarea>
          </div>
        </div>
      {:else if step === 5}
        <h1 class="text-2xl font-semibold">{$t('Find your cafe on repaircafe.org')}</h1>
        <p class="mt-2 text-slate-600">
          {$t('Repair Café International lists Repair Cafés around the world on repaircafe.org. If your cafe is listed, choose it here. Your cafe is then picked out on the Worldwide map, and "Repair Cafes near us" is measured from it. You can change this later.')}
        </p>
        <div class="mt-6">
          <ListingPicker load={loadListings} bind:selected={listingSlug} bind:available={listingAvailable} />
        </div>
        {#if listingAvailable}
          <label class="mt-5 flex items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600" bind:checked={notListed} disabled={Boolean(listingSlug)} />
            <span>{$t("We're not on repaircafe.org yet")}</span>
          </label>
        {/if}
      {:else if step === 6}
        <h1 class="text-2xl font-semibold">{$t('Your public URL')}</h1>
        <p class="mt-2 text-slate-600">{$t('This is the web address where your hub is hosted. We need this to generate QR codes for your customers.')}</p>
        <div class="mt-6 space-y-3">
          <div>
            <label class="label" for="pu">{$t('Public URL')}</label>
            <input id="pu" type="url" class="input" bind:value={publicUrl} />
          </div>
          <div class="flex items-center gap-3">
            <button class="btn-secondary" type="button" on:click={pingUrl} disabled={validating}>{validating ? $t('Checking…') : $t('Check URL')}</button>
            {#if urlOk === true}<span class="text-emerald-700 text-sm">{$t('✓ Server reachable')}</span>{/if}
            {#if urlOk === false}<span class="text-amber-700 text-sm">{$t('Could not verify (you can still continue)')}</span>{/if}
          </div>
        </div>
      {:else if step === 7}
        <h1 class="text-2xl font-semibold">{$t('Your branding')}</h1>
        <p class="mt-2 text-slate-600">{$t('Make the hub yours. You can change any of this later under Admin → Settings, and upload your logo there too.')}</p>
        <div class="mt-6 space-y-5">
          <div>
            <span class="label">{$t('Brand colour')}</span>
            <div class="flex items-center gap-3">
              <input class="h-10 w-16 rounded-lg border border-slate-300 cursor-pointer p-1" type="color" bind:value={brand.primaryColor} />
              <input class="input w-32 font-mono" type="text" maxlength="7" bind:value={brand.primaryColor} />
            </div>
            <p class="text-xs text-slate-500 mt-1">{$t('Used for links, headings and accents. Pick a colour dark enough to read as text.')}</p>
          </div>
          <div>
            <span class="label">{$t('Accent / button colour')}</span>
            <label class="flex items-center gap-2 text-sm text-slate-700 mb-2">
              <input type="checkbox" class="h-4 w-4 rounded border-slate-300 text-brand-600" bind:checked={brand.accentEnabled} />
              {$t('Use a separate colour for call-to-action buttons')}
            </label>
            {#if brand.accentEnabled}
              <div class="flex items-center gap-3">
                <input class="h-10 w-16 rounded-lg border border-slate-300 cursor-pointer p-1" type="color" bind:value={brand.accentColor} />
                <input class="input w-32 font-mono" type="text" maxlength="7" bind:value={brand.accentColor} />
              </div>
            {/if}
            <p class="text-xs text-slate-500 mt-1">{$t('Optional. Handy when your brand colour is dark but you want a brighter call-to-action button.')}</p>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label" for="shf">{$t('Heading font')}</label>
              <select id="shf" class="input" bind:value={brand.headingFont}>
                <option value="">{$t('Default (Fraunces)')}</option>
                {#each FONT_OPTIONS as f}<option value={f.value}>{$t(f.label)}</option>{/each}
              </select>
            </div>
            <div>
              <label class="label" for="sbf">{$t('Body font')}</label>
              <select id="sbf" class="input" bind:value={brand.bodyFont}>
                <option value="">{$t('Default (Mulish)')}</option>
                {#each FONT_OPTIONS as f}<option value={f.value}>{$t(f.label)}</option>{/each}
              </select>
            </div>
          </div>
        </div>
      {:else if step === 8}
        <h1 class="text-2xl font-semibold">{$t('Repair guides')}</h1>
        <p class="mt-2 text-slate-600">
          {$t('Add a Repair guides page to your website, with thousands of free step-by-step guides from iFixit. Visitors can search them before they come, and repairers can follow them at the table.')}
        </p>
        <label class="mt-6 flex items-start gap-3 text-sm cursor-pointer rounded-xl bg-slate-50 ring-1 ring-slate-200 p-3">
          <input type="checkbox" class="h-5 w-5 rounded border-slate-300 text-brand-600 mt-0.5" bind:checked={wantGuides} />
          <span>
            <span class="font-medium text-slate-900">{$t('Show repair guides from iFixit')}</span>
            <span class="block text-slate-600">{$t('This needs a free key from iFixit. You can also do it later in Settings.')}</span>
          </span>
        </label>
        {#if wantGuides}
          <div class="mt-6"><IfixitKeyForm bind:key={guidesKey} bind:expiresOn={guidesExpiry} /></div>
        {/if}
      {:else if step === 9}
        <h1 class="text-2xl font-semibold">{$t('One last thing')}</h1>
        <p class="mt-2 text-slate-600">{$t('Entirely up to you, and easy to change later.')}</p>
        <div class="mt-6">
          <TelemetryChoice bind:level={telemetryLevel} cafeName={cafe.name || $t('Your Repair Café')} />
        </div>

      {:else if step === 10}
        <h1 class="text-2xl font-semibold">{$t('Ready')}</h1>
        <p class="mt-2 text-slate-600">{$t('Review your setup:')}</p>
        <dl class="mt-6 space-y-2 text-sm">
          <div class="flex justify-between border-b border-slate-100 pb-2"><dt class="text-slate-500">{$t('Cafe name')}</dt><dd class="font-medium">{cafe.name}</dd></div>
          <div class="flex justify-between border-b border-slate-100 pb-2"><dt class="text-slate-500">{$t('Admin email')}</dt><dd class="font-medium">{admin.email}</dd></div>
          <div class="flex justify-between border-b border-slate-100 pb-2"><dt class="text-slate-500">{movesAround ? $t('First venue') : $t('Home venue')}</dt><dd class="font-medium">{venue.name}</dd></div>
          <div class="flex justify-between border-b border-slate-100 pb-2"><dt class="text-slate-500">repaircafe.org</dt><dd class="font-medium">{listingSlug ? $t('Linked') : notListed ? $t('Not listed yet') : $t('Not chosen')}</dd></div>
          <div class="flex justify-between border-b border-slate-100 pb-2"><dt class="text-slate-500">{$t('Public URL')}</dt><dd class="font-medium break-all">{publicUrl}</dd></div>
          <div class="flex justify-between border-b border-slate-100 pb-2"><dt class="text-slate-500">{$t('Repair guides')}</dt><dd class="font-medium">{wantGuides ? $t('On') : $t('Off')}</dd></div>
        </dl>
        <button class="btn-primary mt-8 w-full" disabled={busy} on:click={submit}>
          <CheckCircle2 size={18} /> {$t('Complete setup and open my hub')}
        </button>
      {/if}

      {#if error}
        <p class="mt-4 text-sm text-rose-600">{error}</p>
      {/if}

      {#if step > 1 && step < TOTAL}
        <div class="mt-8 flex justify-between">
          <button class="btn-ghost" type="button" on:click={prev}>{$t('Back')}</button>
          <button class="btn-primary" type="button" disabled={busy} on:click={next}>{busy ? $t('Checking…') : $t('Next')}</button>
        </div>
      {:else if step === TOTAL}
        <div class="mt-3"><button class="btn-ghost" type="button" on:click={prev}>{$t('Back')}</button></div>
      {/if}
    </div>
  </div>
</main>
