<script lang="ts">
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import { auth } from '$lib/stores/auth';
  import { loadCafe, cafe as publicCafe } from '$lib/stores/cafe';
  import { DEFAULT_QWA_EVENTS, FONT_OPTIONS, PLACE_ID_FINDER_URL, QWA_EVENTS, activeAnalytics, googleReviewLink, isMapsShortLink, type AnalyticsProvider } from '@circularity/shared';
  import { Trash2, Plus, Download, Upload, AlertTriangle, ExternalLink, Printer, Star } from 'lucide-svelte';
  import ImageDropzone from '$lib/components/ImageDropzone.svelte';
  import GalleryManager from '$lib/components/GalleryManager.svelte';
  import type { ManagedPhoto } from '$lib/gallery';
  import { MAX_LOCAL_CAFES, formatDistance, repairCafeOrgUrl, type LocalCafe } from '$lib/localCafes';
  import TelemetryChoice from '$lib/components/TelemetryChoice.svelte';
  import GuidesSettings from '$lib/components/GuidesSettings.svelte';
  import BackupImport from '$lib/components/BackupImport.svelte';
  import { downloadBackup as buildBackupInBrowser, saveBlob, type TransferProgress } from '$lib/backup/transfer';
  import { prepareImage } from '$lib/imagePrep';
  import { t, tNow, dateLocale } from '$lib/i18n';

  // Split a translated sentence at its {placeholders}, so a link or a piece of
  // code can sit inside it: 'Go to {link}.' gives ['Go to ', '{link}', '.'].
  function pieces(text: string): string[] {
    return text.split(/(\{\w+\})/).filter((p) => p !== '');
  }

  let cafe: any = null;
  let busy = false;
  type Tab = 'profile' | 'home' | 'linux' | 'gallery' | 'guides' | 'local' | 'preferences' | 'seo' | 'gdpr' | 'telemetry' | 'backup' | 'about';
  let tab: Tab = 'profile';

  $: isSuperAdmin = $auth?.user.role === 'super_admin';

  // ─── Backup & restore state ───
  let backupInfo: {
    appVersion: string;
    backupFormatVersion: number;
    confirmPhrase: string;
  } | null = null;
  let backupProgress: TransferProgress | null = null;
  let backupBusy = false;
  let backupDownloadError = '';
  let logoFile: FileList | null = null;
  let bannerFile: FileList | null = null;
  let faviconFile: FileList | null = null;
  let ogFile: FileList | null = null;

  // Home-page editable content (loaded from cafe.homePage)
  type Step = { title: string; body: string };
  type Faq = { q: string; a: string };
  let intro = { heading: '', body: '' };
  let howItWorks: Step[] = [];
  let whatToBring = { heading: '', body: '' };
  let faqs: Faq[] = [];
  // Show the headline numbers (repairs, CO2 saved, volunteers) on the home page.
  let showStats = false;
  // Show what happened at each session on its own page in Past events.
  let showEventStats = true;

  // ── Linux Repair Cafe ─────────────────────────────────────────────
  // Off unless an admin turns it on. Everything below is the wording of the
  // page that switch turns on, in the same shape as the home page above.
  let linuxEnabled = false;
  let linuxNavLabel = '';
  let linuxHero = { heading: '', tagline: '' };
  let linuxIntro = { heading: '', body: '' };
  let linuxHowItWorks: Step[] = [];
  let linuxWhatToBring = { heading: '', body: '' };
  let linuxFaqs: Faq[] = [];
  let linuxHomeCard = { heading: '', body: '', ctaLabel: '' };
  let linuxShowStats = true;
  let linuxSaved = false;

  async function saveLinux() {
    busy = true;
    linuxSaved = false;
    try {
      const linuxPage = {
        navLabel: linuxNavLabel || '',
        hero: { heading: linuxHero.heading || '', tagline: linuxHero.tagline || '' },
        intro: { heading: linuxIntro.heading || '', body: linuxIntro.body || '' },
        howItWorks: linuxHowItWorks.filter((s) => s.title || s.body),
        whatToBring: { heading: linuxWhatToBring.heading || '', body: linuxWhatToBring.body || '' },
        faqs: linuxFaqs.filter((f) => f.q || f.a),
        homeCard: {
          heading: linuxHomeCard.heading || '',
          body: linuxHomeCard.body || '',
          ctaLabel: linuxHomeCard.ctaLabel || '',
        },
        showStats: linuxShowStats,
      };
      await api('/api/admin/settings/linux', {
        method: 'PATCH',
        json: { linuxEnabled, linuxPage },
      });
      linuxSaved = true;
      // Reload the shared cafe profile so the menu item appears or disappears
      // straight away, rather than after the next full page load.
      await loadCafe();
      await load();
    } finally { busy = false; }
  }

  // Gallery
  let gallery: ManagedPhoto[] = [];

  // ── Sharing our numbers with the project ──────────────────────────
  let telemetry: {
    level: 'none' | 'standard' | 'community';
    lastSentAt: string | null;
    disabledByEnv: boolean;
    verified: boolean | null;
    verifyReason: string | null;
  } | null = null;
  let telemetryLevel: 'none' | 'standard' | 'community' = 'none';
  let telemetryPayload: unknown = null;
  let telemetryMsg = '';
  let telemetryErr = '';
  let telemetryLoaded = false;

  async function loadTelemetry() {
    try {
      telemetry = await api('/api/admin/telemetry');
      telemetryLevel = telemetry?.level ?? 'none';
      // The real payload, built from this cafe's own data. The whole point is
      // that nobody has to take our word for what leaves the building.
      const preview = await api<{ payload: unknown }>('/api/admin/telemetry/preview');
      telemetryPayload = preview?.payload ?? null;
      telemetryErr = '';
    } catch (err: any) {
      telemetryErr = err?.message ?? tNow('Could not read the telemetry settings');
    } finally {
      telemetryLoaded = true;
    }
  }

  async function saveTelemetry() {
    busy = true; telemetryMsg = ''; telemetryErr = '';
    try {
      const res = await api<{ sent: boolean; error: string | null }>('/api/admin/telemetry', {
        method: 'PATCH', json: { level: telemetryLevel },
      });
      telemetryMsg = telemetryLevel === 'none'
        ? tNow('Saved. Nothing more will be sent.')
        : res.sent ? tNow('Saved and sent. Thank you.') : tNow('Saved. We could not reach the collector just now, so it will try again later.');
      await loadTelemetry();
    } catch (err: any) {
      telemetryErr = err?.message ?? tNow('Could not save');
    } finally { busy = false; }
  }

  async function forgetTelemetry() {
    if (!confirm(tNow('Ask the project to delete everything it holds about this cafe, and stop sending?'))) return;
    busy = true; telemetryMsg = ''; telemetryErr = '';
    try {
      await api('/api/admin/telemetry/forget', { method: 'POST', json: {} });
      telemetryMsg = tNow('Deleted. Nothing more will be sent.');
      await loadTelemetry();
    } catch (err: any) {
      telemetryErr = err?.message ?? tNow('Could not reach the collector');
    } finally { busy = false; }
  }

  $: if (tab === 'telemetry' && !telemetryLoaded) void loadTelemetry();

  // ── Neighbouring cafes we know and support ────────────────────────
  let localQuery = '';
  let localResults: LocalCafe[] = [];
  let localChosen: LocalCafe[] = [];
  let localSelected: string[] = [];
  let localAnchor: { name: string; lat: number; lng: number } | null = null;
  let localMax = MAX_LOCAL_CAFES;
  let localLoading = false;
  let localError = '';
  let localSaved = false;
  let localSearchTimer: ReturnType<typeof setTimeout> | null = null;
  let localLoadedOnce = false;

  async function loadLocalCafes() {
    localLoading = true;
    try {
      const res = await api<{
        anchor: { name: string; lat: number; lng: number } | null;
        max: number;
        selected: string[];
        chosen: LocalCafe[];
        results: LocalCafe[];
      }>(`/api/admin/local-cafes?q=${encodeURIComponent(localQuery)}`);
      localAnchor = res.anchor;
      localMax = res.max ?? MAX_LOCAL_CAFES;
      localSelected = res.selected ?? [];
      localChosen = res.chosen ?? [];
      localResults = res.results ?? [];
      localError = '';
      localLoadedOnce = true;
    } catch (err: any) {
      localError = err?.message ?? tNow('Could not reach the Repair Café directory');
    } finally {
      localLoading = false;
    }
  }

  /** Wait for a pause in typing before searching, so each key is not a call. */
  function onLocalSearch() {
    if (localSearchTimer) clearTimeout(localSearchTimer);
    localSearchTimer = setTimeout(() => void loadLocalCafes(), 300);
  }

  function toggleLocalCafe(cafe: LocalCafe, checked: boolean) {
    if (!cafe.slug) return;
    localSaved = false;
    if (checked) {
      if (localSelected.includes(cafe.slug) || localSelected.length >= localMax) return;
      localSelected = [...localSelected, cafe.slug];
      localChosen = [...localChosen, cafe];
    } else {
      localSelected = localSelected.filter((s) => s !== cafe.slug);
      localChosen = localChosen.filter((c) => c.slug !== cafe.slug);
    }
  }

  async function saveLocalCafes() {
    busy = true;
    localError = '';
    try {
      await api('/api/admin/settings/local-cafes', { method: 'PATCH', json: { slugs: localSelected } });
      localSaved = true;
      await loadCafe();
    } catch (err: any) {
      localError = err?.message ?? tNow('Could not save your choices');
    } finally {
      busy = false;
    }
  }

  // Load the directory the first time the tab is opened, not on every page
  // load: it is the only part of Settings that talks to another service.
  $: if (tab === 'local' && !localLoadedOnce && !localLoading) {
    void loadLocalCafes();
  }

  // Brand colour — <input type="color"> requires #rrggbb. We normalise on load
  // and via the change handler so an empty/legacy value never reaches the
  // native control (which otherwise logs a console error).
  const DEFAULT_PRIMARY = '#1B6B5A';
  const HEX_RE = /^#[0-9a-fA-F]{6}$/;
  function normaliseHex(v: unknown): string {
    return typeof v === 'string' && HEX_RE.test(v) ? v : DEFAULT_PRIMARY;
  }
  let primaryColorInput = DEFAULT_PRIMARY;

  // Accent (button) colour is optional — when disabled, call-to-action buttons
  // follow the brand colour. Font choices default to the Circularity typefaces
  // (empty string = use default).
  let accentEnabled = false;
  let accentColorInput = DEFAULT_PRIMARY;
  let headingFontInput = '';
  let bodyFontInput = '';

  async function load() {
    cafe = await api('/api/admin/settings');
    const links = (cafe?.socialLinks ?? {}) as Record<string, string>;
    socials = { facebook: links.facebook ?? '', twitter: links.twitter ?? '', instagram: links.instagram ?? '' };
    savedGoogleReview = (cafe?.googleReview ?? '').trim();
    if (cafe) cafe.primaryColor = normaliseHex(cafe.primaryColor);
    primaryColorInput = normaliseHex(cafe?.primaryColor);
    accentEnabled = Boolean(cafe?.accentColor);
    accentColorInput = normaliseHex(cafe?.accentColor ?? cafe?.primaryColor);
    headingFontInput = cafe?.headingFont ?? '';
    bodyFontInput = cafe?.bodyFont ?? '';
    const hp = cafe?.homePage ?? {};
    intro = { heading: hp.intro?.heading ?? '', body: hp.intro?.body ?? '' };
    howItWorks = Array.isArray(hp.howItWorks) ? hp.howItWorks.map((s: any) => ({ title: s.title ?? '', body: s.body ?? '' })) : [];
    whatToBring = { heading: hp.whatToBring?.heading ?? '', body: hp.whatToBring?.body ?? '' };
    faqs = Array.isArray(hp.faqs) ? hp.faqs.map((f: any) => ({ q: f.q ?? '', a: f.a ?? '' })) : [];
    showStats = hp.showStats === true;
    // On unless it has been turned off, so cafes that saved their home page
    // before this setting existed still get the session summaries.
    showEventStats = hp.showEventStats !== false;

    // Older hubs have no service saved. Show what they actually run.
    analyticsProvider = (cafe?.analyticsProvider as AnalyticsProvider | null) ?? activeAnalytics(cafe);
    qwaEvents = Array.isArray(cafe?.qwaEvents) ? [...cafe.qwaEvents] : [...DEFAULT_QWA_EVENTS];

    linuxEnabled = cafe?.linuxEnabled === true;
    const lp = cafe?.linuxPage ?? {};
    linuxNavLabel = lp.navLabel ?? '';
    linuxHero = { heading: lp.hero?.heading ?? '', tagline: lp.hero?.tagline ?? '' };
    linuxIntro = { heading: lp.intro?.heading ?? '', body: lp.intro?.body ?? '' };
    linuxHowItWorks = Array.isArray(lp.howItWorks)
      ? lp.howItWorks.map((s: any) => ({ title: s.title ?? '', body: s.body ?? '' }))
      : [];
    linuxWhatToBring = { heading: lp.whatToBring?.heading ?? '', body: lp.whatToBring?.body ?? '' };
    linuxFaqs = Array.isArray(lp.faqs) ? lp.faqs.map((f: any) => ({ q: f.q ?? '', a: f.a ?? '' })) : [];
    linuxHomeCard = {
      heading: lp.homeCard?.heading ?? '',
      body: lp.homeCard?.body ?? '',
      ctaLabel: lp.homeCard?.ctaLabel ?? '',
    };
    linuxShowStats = lp.showStats !== false;
  }
  async function loadGallery() {
    gallery = await api<ManagedPhoto[]>('/api/admin/gallery');
  }
  // Other pages can open a tab directly, for example the update banner's
  // "How to update" opens /admin/settings?tab=about#updating.
  const TABS: Tab[] = ['profile', 'home', 'linux', 'gallery', 'guides', 'local', 'preferences', 'seo', 'gdpr', 'telemetry', 'backup', 'about'];
  onMount(async () => {
    const asked = new URLSearchParams(window.location.search).get('tab') as Tab | null;
    if (asked && TABS.includes(asked)) tab = asked;
    await load();
    await loadGallery();
    if (window.location.hash) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'start' });
    }
  });

  // What the Google review setting gives: a link, or a problem to show.
  $: googleReviewText = (cafe?.googleReview ?? '').trim();
  $: googleReview = googleReviewLink(googleReviewText);
  // A short link from the Share button in Google Maps that is not saved yet:
  // the hub finds the place behind it when it saves. Once saved, a short link
  // that is still there is one the hub could not read, and it opens the
  // cafe's listing instead.
  let savedGoogleReview = '';
  $: googleReviewShort = isMapsShortLink(googleReviewText) && googleReviewText !== savedGoogleReview;
  let profileError = '';

  // The cafe's social media pages, kept as { platform: address }. The three
  // boxes on this page edit these keys. Any other key is kept as it is.
  let socials = { facebook: '', twitter: '', instagram: '' };

  /** Add https:// when someone types "facebook.com/ourcafe". */
  function webAddress(value: string): string {
    const v = value.trim();
    if (!v) return '';
    return /^https?:\/\//i.test(v) ? v : `https://${v.replace(/^\/+/, '')}`;
  }

  function socialLinksToSave(): Record<string, string> {
    const out: Record<string, string> = { ...((cafe?.socialLinks ?? {}) as Record<string, string>) };
    for (const key of ['facebook', 'twitter', 'instagram'] as const) {
      const v = webAddress(socials[key]);
      if (v) out[key] = v;
      else delete out[key];
    }
    return out;
  }

  async function save() {
    busy = true;
    profileError = '';
    try {
      await api('/api/admin/settings', {
        method: 'PATCH',
        json: {
          name: cafe.name, tagline: cafe.tagline || null, description: cafe.description || null,
          contactEmail: cafe.contactEmail, contactPhone: cafe.contactPhone || null,
          publicUrl: cafe.publicUrl, primaryColor: normaliseHex(primaryColorInput),
          accentColor: accentEnabled ? normaliseHex(accentColorInput) : null,
          headingFont: headingFontInput || null,
          bodyFont: bodyFontInput || null,
          donateUrl: cafe.donateUrl || null,
          googleReview: googleReviewText || null,
          repaircafeSlug: cafe.repaircafeSlug || null,
          ordsCountry: cafe.ordsCountry || null,
          socialLinks: socialLinksToSave(),
        },
      });
      await loadCafe();
      await load();
    } catch (err: any) {
      profileError = err?.message ?? tNow('Could not save');
    } finally { busy = false; }
  }

  async function savePrefs() {
    busy = true;
    try {
      await api('/api/admin/settings/preferences', {
        method: 'PATCH',
        json: {
          allowSkipPhoto: cafe.allowSkipPhoto,
          enableContactField: cafe.enableContactField,
          dataRetentionDays: cafe.dataRetentionDays,
          patTestingEnabled: cafe.patTestingEnabled === true,
          preRegistrationEnabled: cafe.preRegistrationEnabled === true,
          weighItemsEnabled: cafe.weighItemsEnabled === true,
          askFirstVisitEnabled: cafe.askFirstVisitEnabled === true,
          askSatisfactionEnabled: cafe.askSatisfactionEnabled === true,
          cardNumbersEnabled: cafe.cardNumbersEnabled === true,
          repairerStatsEnabled: cafe.repairerStatsEnabled !== false,
        },
      });
      // The menu and the public pages read these from the cafe profile.
      await loadCafe();
      await load();
    } finally { busy = false; }
  }

  async function saveHome() {
    busy = true;
    try {
      const homePage = {
        intro: { heading: intro.heading || '', body: intro.body || '' },
        howItWorks: howItWorks.filter((s) => s.title || s.body),
        whatToBring: { heading: whatToBring.heading || '', body: whatToBring.body || '' },
        faqs: faqs.filter((f) => f.q || f.a),
        showStats,
        showEventStats,
      };
      await api('/api/admin/settings/home-page', { method: 'PATCH', json: { homePage } });
      await loadCafe();
      await load();
    } finally { busy = false; }
  }

  async function uploadAsset(kind: 'logo' | 'banner' | 'favicon' | 'og', files: FileList | null) {
    if (!files || !files[0]) return;
    // Shrunk in the browser first, to the size the server keeps. Logos and
    // favicons keep their see-through background.
    const longest = kind === 'favicon' ? 256 : kind === 'og' ? 1200 : 1600;
    const prepared = await prepareImage(files[0], {
      maxLongestEdge: longest,
      quality: 0.85,
      keepTransparency: kind === 'logo' || kind === 'favicon',
    });
    const fd = new FormData();
    fd.append('image', prepared, files[0].name);
    await api(`/api/admin/uploads/branding?kind=${kind}`, { method: 'POST', formData: fd });
    await loadCafe();
    await load();
  }

  // ── Analytics ─────────────────────────────────────────────────────
  // One service at a time. The other service's fields stay saved, so
  // switching back does not mean typing them in again.
  let analyticsProvider: AnalyticsProvider = 'none';
  // Every QWA event starts ticked. An admin turns off the ones they do not want.
  let qwaEvents: string[] = [...DEFAULT_QWA_EVENTS];
  let seoSaved = false;
  let seoError = '';

  function chooseAnalytics(next: AnalyticsProvider) {
    analyticsProvider = next;
    // Most cafes register the address of this site, so offer it.
    if (next === 'qwa' && cafe && !cafe.qwaSite) cafe.qwaSite = window.location.hostname;
  }

  async function saveSeo() {
    busy = true;
    seoSaved = false;
    seoError = '';
    try {
      await api('/api/admin/settings/seo', {
        method: 'PATCH',
        json: {
          seoTitle: cafe.seoTitle ?? null,
          seoDescription: cafe.seoDescription ?? null,
          analyticsProvider,
          plausibleDomain: cafe.plausibleDomain ?? null,
          plausibleSrc: cafe.plausibleSrc ?? null,
          qwaSite: cafe.qwaSite ?? null,
          qwaSrc: cafe.qwaSrc ?? null,
          qwaEvents,
        },
      });
      seoSaved = true;
      await loadCafe();
      await load();
    } catch (err) {
      seoError = (err as Error).message || tNow('Your changes could not be saved. Please try again.');
    } finally { busy = false; }
  }

  // ── Gallery actions, handed to <GalleryManager> ──────────────────
  async function saveGalleryCaption(photo: ManagedPhoto, caption: string) {
    await api(`/api/admin/gallery/${photo.id}`, { method: 'PATCH', json: { caption } });
    await loadCafe();
  }
  async function deleteGalleryPhoto(photo: ManagedPhoto) {
    await api(`/api/admin/gallery/${photo.id}`, { method: 'DELETE' });
    await loadCafe();
  }
  async function reorderGallery(ids: string[]) {
    await api('/api/admin/gallery/reorder', { method: 'POST', json: { ids } });
    await loadCafe();
  }
  async function onGalleryUploaded() {
    await loadGallery();
    await loadCafe();
  }

  async function purgePii() {
    if (!confirm(tNow('Delete the old visitors’ names and contact details now? This cannot be undone.'))) return;
    const res = await api<{ purged: number }>('/api/admin/repairs/purge-expired-pii', { method: 'POST', json: {} });
    alert(tNow('Deleted the details from {count} repairs.', { count: res.purged }));
  }

  async function loadBackupInfo() {
    if (!isSuperAdmin) return;
    try {
      backupInfo = await api('/api/admin/backup/info');
    } catch (err: any) {
      backupDownloadError = err?.message ?? tNow('Failed to load backup info');
    }
  }

  async function downloadBackup() {
    backupBusy = true;
    backupDownloadError = '';
    // The hub cannot build the zip itself in the time a Worker is given, so
    // this browser does, fetching the data and the photos a piece at a time.
    try {
      const { blob, filename } = await buildBackupInBrowser(
        { id: cafe?.id ?? null, name: cafe?.name ?? '' },
        (p) => (backupProgress = p),
      );
      saveBlob(blob, filename);
    } catch (err: any) {
      backupDownloadError = err?.message ?? tNow('Backup failed');
    } finally {
      backupBusy = false;
      backupProgress = null;
    }
  }

  $: if (tab === 'backup' && isSuperAdmin && !backupInfo) {
    void loadBackupInfo();
  }
</script>

<svelte:head><title>{$t('Settings')}</title></svelte:head>

<h1 class="text-2xl font-bold">{$t('Settings')}</h1>

<!-- Two short rows instead of one long one: the tabs most cafes need, then
     the ones set once and rarely touched. -->
<div class="mt-3 space-y-2">
  <div class="flex gap-3 items-start">
    <span class="text-sm font-medium text-slate-600 w-28 shrink-0 pt-2">{$t('Most used')}</span>
    <div class="flex gap-2 flex-wrap">
    {#each [['profile','Your cafe'],['home','Home page'],['gallery','Photo gallery'],['preferences','Check-in and options']] as [key, label]}
      <button class="btn-{tab === key ? 'primary' : 'secondary'} btn-sm" on:click={() => (tab = key as Tab)}>{$t(label)}</button>
    {/each}
    </div>
  </div>
  <div class="flex gap-3 items-start">
    <span class="text-sm font-medium text-slate-600 w-28 shrink-0 pt-2">{$t('Less often')}</span>
    <div class="flex gap-2 flex-wrap">
    {#each [['local','Local cafes'],['guides','Repair guides'],['linux','Linux Repair Cafe'],['seo','Search engines and visitor counts'],['gdpr','Privacy'],['telemetry','Sharing our numbers'], ...(isSuperAdmin ? [['backup','Backup and restore']] : []),['about','About']] as [key, label]}
      <button class="btn-{tab === key ? 'primary' : 'secondary'} btn-sm" on:click={() => (tab = key as Tab)}>{$t(label)}</button>
    {/each}
    <a href="/admin/settings/users" class="btn-secondary btn-sm">{$t('Users…')}</a>
    </div>
  </div>
</div>

{#if cafe}
  {#if tab === 'profile'}
    <div class="card p-6 mt-4 max-w-2xl space-y-4">
      <div><label class="label" for="cn">{$t('Cafe name')}</label><input id="cn" class="input" bind:value={cafe.name} /></div>
      <div><label class="label" for="tg">{$t('Tagline')}</label><input id="tg" class="input" bind:value={cafe.tagline} /></div>
      <div><label class="label" for="de">{$t('Short description')}</label><textarea id="de" class="input" rows="3" bind:value={cafe.description}></textarea><p class="text-xs text-slate-500 mt-1">{$t('Shown under the big heading on your home page. For more text, use the Home page tab.')}</p></div>
      <div class="grid sm:grid-cols-2 gap-3">
        <div><label class="label" for="em">{$t('Contact email')}</label><input id="em" class="input" type="email" bind:value={cafe.contactEmail} /></div>
        <div><label class="label" for="ph">{$t('Phone')}</label><input id="ph" class="input" bind:value={cafe.contactPhone} /></div>
      </div>
      <div><label class="label" for="pu">{$t('Public URL')}</label><input id="pu" class="input" bind:value={cafe.publicUrl} /><p class="text-xs text-slate-500 mt-1">{$t('The web address people use to reach this hub, for example https://repair.yourtown.org. QR codes and links use it.')}</p></div>
      <div>
        <label class="label" for="du">{$t('Donate link')} <span class="font-normal text-slate-500">{$t('(optional)')}</span></label>
        <input id="du" class="input" type="url" placeholder="https://www.justgiving.com/…" bind:value={cafe.donateUrl} />
        <p class="text-xs text-slate-500 mt-1">{$t('Shown to guests after they check in and on their live tracker. Leave blank to hide.')}</p>
      </div>
      <div>
        <label class="label" for="gr">{$t('Google reviews')} <span class="font-normal text-slate-500">{$t('(optional)')}</span></label>
        <p class="text-xs text-slate-600 mb-1">{$t('Ask visitors to review your cafe on Google. You do not need to manage your Google listing. To set it up:')}</p>
        <ol class="list-decimal pl-5 text-xs text-slate-600 space-y-0.5 mb-2">
          <li>{$t('Open Google Maps and find your cafe.')}</li>
          <li>{$t('Press Share, then Copy link.')}</li>
          <li>{$t('Paste the link here and press Save changes.')}</li>
          <li>{$t('Press Test the link. Check that Google opens a review box for your cafe.')}</li>
        </ol>
        <input id="gr" class="input font-mono text-sm" placeholder="https://maps.app.goo.gl/…" bind:value={cafe.googleReview} />
        {#if googleReviewText && !googleReview}
          <p class="text-xs text-rose-700 mt-1">{$t('Paste a link from Google Maps, or a Google Place ID (it usually starts with ChIJ).')}</p>
        {:else if googleReviewShort}
          <p class="text-xs text-slate-600 mt-1">{$t('Now press Save changes. The hub then finds your cafe on Google from this link.')}</p>
        {:else if googleReview}
          <p class="text-xs text-slate-600 mt-1 inline-flex items-center gap-1">
            <Star size={12} class="text-amber-500" aria-hidden="true" />
            {googleReview.direct ? $t('This opens the "write a review" box on Google.') : $t('This opens your Google listing. Visitors then press "Write a review".')}
          </p>
          <div class="mt-2 flex flex-wrap gap-2">
            <a href={googleReview.url} target="_blank" rel="noopener" class="btn-secondary btn-sm"><ExternalLink size={14} /> {$t('Test the link')}</a>
            {#if $publicCafe?.googleReviewUrl}
              <a href="/admin/review-cards" class="btn-secondary btn-sm"><Printer size={14} /> {$t('Print review cards')}</a>
            {/if}
          </div>
        {/if}
        <p class="text-xs text-slate-500 mt-2">{$t('Visitors see a "Write a review" button on their live tracker once an item is finished, whether or not it was fixed. Google does not allow asking only the people who were happy.')}</p>
        <p class="text-xs text-slate-500 mt-1">
          {$t('Instead of a link, you can paste your Place ID from')}
          <a href={PLACE_ID_FINDER_URL} class="text-brand-700 underline underline-offset-2" target="_blank" rel="noopener">{$t("Google's Place ID Finder")}</a>.
        </p>
      </div>
      <div>
        <label class="label" for="rc">{$t('Your page on repaircafe.org')} <span class="font-normal text-slate-500">{$t('(optional)')}</span></label>
        <input id="rc" class="input" placeholder="https://www.repaircafe.org/cafe/your-cafe" bind:value={cafe.repaircafeSlug} />
        <p class="text-xs text-slate-500 mt-1">
          {$t("Paste the address of your cafe's page on repaircafe.org. We use it to highlight you on the")}
          <a href="/world" class="text-brand-700 underline underline-offset-2" target="_blank" rel="noopener">{$t('world map')}</a>.
          {$t('Leave blank if you are not listed yet.')}
        </p>
      </div>
      <div>
        <label class="label" for="oc">{$t('Country code')} <span class="font-normal text-slate-500">{$t('(optional)')}</span></label>
        <input id="oc" class="input w-32 uppercase" maxlength="3" placeholder="GBR" bind:value={cafe.ordsCountry} />
        <p class="text-xs text-slate-500 mt-1">
          {$t('The 3-letter code for your country, such as GBR, FRA or NLD. It goes in the Open Repair export on the Repairs page.')}
        </p>
      </div>
      <div>
        <label class="label" for="pc">{$t('Primary colour')}</label>
        <div class="flex items-center gap-3">
          <input
            id="pc"
            class="h-10 w-16 rounded-lg border border-slate-300 cursor-pointer p-1"
            type="color"
            value={primaryColorInput}
            on:input={(e) => (primaryColorInput = normaliseHex((e.currentTarget as HTMLInputElement).value))}
          />
          <input
            class="input w-32 font-mono"
            type="text"
            maxlength="7"
            placeholder="#1B6B5A"
            value={primaryColorInput}
            on:change={(e) => (primaryColorInput = normaliseHex((e.currentTarget as HTMLInputElement).value))}
          />
          <button type="button" class="btn-ghost btn-sm" on:click={() => (primaryColorInput = DEFAULT_PRIMARY)}>{$t('Reset')}</button>
        </div>
        <p class="text-xs text-slate-500 mt-1">{$t("Used for links and headings across your site. Keep the standard teal, or choose your cafe's own colour.")}</p>
      </div>
      <div>
        <span class="label">{$t('Accent / button colour')}</span>
        <label class="flex items-center gap-2 text-sm text-slate-700 mb-2">
          <input type="checkbox" class="h-4 w-4 rounded border-slate-300 text-brand-600" bind:checked={accentEnabled} />
          {$t('Use a different colour for the main buttons')}
        </label>
        {#if accentEnabled}
          <div class="flex items-center gap-3">
            <input
              id="ac"
              class="h-10 w-16 rounded-lg border border-slate-300 cursor-pointer p-1"
              type="color"
              value={accentColorInput}
              on:input={(e) => (accentColorInput = normaliseHex((e.currentTarget as HTMLInputElement).value))}
            />
            <input
              class="input w-32 font-mono"
              type="text"
              maxlength="7"
              placeholder="#ED6A42"
              value={accentColorInput}
              on:change={(e) => (accentColorInput = normaliseHex((e.currentTarget as HTMLInputElement).value))}
            />
          </div>
        {/if}
        <p class="text-xs text-slate-500 mt-1">{$t('The main buttons use this colour instead. Useful when your own colour is dark and you want brighter buttons.')}</p>
      </div>
      <div class="grid sm:grid-cols-2 gap-3">
        <div>
          <label class="label" for="hf">{$t('Heading font')}</label>
          <select id="hf" class="input" bind:value={headingFontInput}>
            <option value="">{$t('Default (Fraunces)')}</option>
            {#each FONT_OPTIONS as f}<option value={f.value}>{$t(f.label)}</option>{/each}
          </select>
        </div>
        <div>
          <label class="label" for="bf">{$t('Body font')}</label>
          <select id="bf" class="input" bind:value={bodyFontInput}>
            <option value="">{$t('Default (Mulish)')}</option>
            {#each FONT_OPTIONS as f}<option value={f.value}>{$t(f.label)}</option>{/each}
          </select>
        </div>
      </div>
      <div class="grid sm:grid-cols-3 gap-3">
        <div><label class="label" for="fb">Facebook</label><input id="fb" class="input" type="url" inputmode="url" placeholder="https://facebook.com/…" bind:value={socials.facebook} /></div>
        <div><label class="label" for="tw">Twitter / X</label><input id="tw" class="input" type="url" inputmode="url" placeholder="https://x.com/…" bind:value={socials.twitter} /></div>
        <div><label class="label" for="ig">Instagram</label><input id="ig" class="input" type="url" inputmode="url" placeholder="https://instagram.com/…" bind:value={socials.instagram} /></div>
      </div>

      <div class="grid sm:grid-cols-2 gap-3 pt-2">
        <div>
          <span class="label">{$t('Logo')}</span>
          {#if cafe.logoUrl}<img src={cafe.logoUrl} alt={$t('logo')} class="h-16 mb-2 bg-slate-100 rounded-lg p-1" />{/if}
          <input type="file" accept="image/png,image/jpeg,image/webp" bind:files={logoFile} on:change={() => uploadAsset('logo', logoFile)} />
          <p class="text-xs text-slate-500 mt-1">{$t('A square picture works best. It is shown at the top of every page.')}</p>
        </div>
        <div>
          <span class="label">{$t('Banner')}</span>
          {#if cafe.bannerUrl}<img src={cafe.bannerUrl} alt={$t('banner')} class="h-16 mb-2 rounded-lg object-cover" />{/if}
          <input type="file" accept="image/png,image/jpeg,image/webp" bind:files={bannerFile} on:change={() => uploadAsset('banner', bannerFile)} />
          <p class="text-xs text-slate-500 mt-1">{$t('A wide picture, about 1600 by 600 pixels. It goes behind the big heading at the top of your home page.')}</p>
        </div>
      </div>

      {#if profileError}<p class="text-sm text-rose-700" role="alert">{profileError}</p>{/if}
      <div class="flex justify-end pt-2"><button class="btn-primary" on:click={save} disabled={busy || (!!googleReviewText && !googleReview)}>{$t('Save changes')}</button></div>
    </div>
  {/if}

  {#if tab === 'home'}
    <div class="card p-6 mt-4 max-w-2xl space-y-6">
      <p class="text-sm text-slate-600">{$t('All sections are optional. Leave anything blank to hide it from the home page.')}</p>

      <section>
        <h2 class="text-lg font-semibold">{$t('Our numbers')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">
          {$t('Show what your cafe has achieved: repairs done, waste kept out of landfill, and how many volunteers help.')}
        </p>
        <label class="mt-3 flex items-start gap-3 cursor-pointer">
          <input type="checkbox" class="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" bind:checked={showStats} />
          <span class="text-sm text-slate-700">
            {$t('Show our numbers on the home page')}
            <span class="block text-xs text-slate-500">
              {$t('Figures come from your own records and update on their own. Numbers that are still zero stay hidden, so a new cafe never shows an empty row.')}
            </span>
          </span>
        </label>
        <label class="mt-3 flex items-start gap-3 cursor-pointer">
          <input type="checkbox" class="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" bind:checked={showEventStats} />
          <span class="text-sm text-slate-700">
            {$t('Show what happened at each past session')}
            <span class="block text-xs text-slate-500">
              {$t("Adds a short summary to every past event's page: how many items came in, how many went home working, and what kinds of thing they were. No visitor names or item details are shown.")}
            </span>
          </span>
        </label>
      </section>

      <section>
        <h2 class="text-lg font-semibold">{$t('Intro / About section')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">{$t('Like the “What & Who” paragraph at the top of your page.')}</p>
        <div class="mt-2 space-y-2">
          <input class="input" placeholder={$t('Heading (e.g. What & Who)')} bind:value={intro.heading} />
          <textarea class="input" rows="6" placeholder={$t('Body text. Blank lines start a new paragraph.')} bind:value={intro.body}></textarea>
        </div>
      </section>

      <section>
        <h2 class="text-lg font-semibold">{$t('How it works')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">{$t('Numbered steps that show customers what to expect.')}</p>
        <div class="mt-2 space-y-3">
          {#each howItWorks as step, i}
            <div class="border border-slate-200 rounded-lg p-3 space-y-2">
              <div class="flex items-center gap-2">
                <span class="text-xs font-mono text-slate-500 w-6">{i + 1}</span>
                <input class="input flex-1" placeholder={$t('Step title')} bind:value={step.title} />
                <button class="p-2 rounded-lg text-rose-600 hover:bg-rose-50" type="button" on:click={() => howItWorks = howItWorks.filter((_, k) => k !== i)} title={$t('Remove')} aria-label={$t('Remove step')}><Trash2 size={16} /></button>
              </div>
              <textarea class="input" rows="2" placeholder={$t('Short description')} bind:value={step.body}></textarea>
            </div>
          {/each}
          <button class="btn-secondary btn-sm" type="button" on:click={() => howItWorks = [...howItWorks, { title: '', body: '' }]}><Plus size={14} /> {$t('Add step')}</button>
        </div>
      </section>

      <section>
        <h2 class="text-lg font-semibold">{$t('What to bring')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">{$t('Advice for visitors. A short list works well: start each line with “• ”.')}</p>
        <div class="mt-2 space-y-2">
          <input class="input" placeholder={$t('Heading (e.g. What to bring)')} bind:value={whatToBring.heading} />
          <textarea class="input" rows="5" placeholder={$t('One line per bullet.')} bind:value={whatToBring.body}></textarea>
        </div>
      </section>

      <section>
        <h2 class="text-lg font-semibold">{$t('FAQs')}</h2>
        <div class="mt-2 space-y-3">
          {#each faqs as faq, i}
            <div class="border border-slate-200 rounded-lg p-3 space-y-2">
              <div class="flex items-center gap-2">
                <input class="input flex-1" placeholder={$t('Question')} bind:value={faq.q} />
                <button class="p-2 rounded-lg text-rose-600 hover:bg-rose-50" type="button" on:click={() => faqs = faqs.filter((_, k) => k !== i)} title={$t('Remove')} aria-label={$t('Remove FAQ')}><Trash2 size={16} /></button>
              </div>
              <textarea class="input" rows="2" placeholder={$t('Answer')} bind:value={faq.a}></textarea>
            </div>
          {/each}
          <button class="btn-secondary btn-sm" type="button" on:click={() => faqs = [...faqs, { q: '', a: '' }]}><Plus size={14} /> {$t('Add FAQ')}</button>
        </div>
      </section>

      <div class="flex justify-end pt-2 border-t">
        <button class="btn-primary" on:click={saveHome} disabled={busy}>{$t('Save home page')}</button>
      </div>
    </div>
  {/if}

  {#if tab === 'linux'}
    <div class="card p-6 mt-4 max-w-2xl space-y-6">
      <section>
        <h2 class="text-lg font-semibold">{$t('Linux Repair Cafe')}</h2>
        <p class="text-sm text-slate-600 mt-1">
          {$t('A Linux Repair Cafe helps people move an ageing computer to Linux instead of throwing it away. Microsoft stopped supporting Windows 10 in October 2025, so a lot of working computers are being called too old. Linux keeps them going, and it is free.')}
        </p>
        <p class="text-sm text-slate-600 mt-2">
          {$t('This is an extra you offer at your normal sessions, not a separate event. You tick the sessions where Linux help is available, and most cafes tick all of them.')}
        </p>
        <p class="text-sm text-slate-600 mt-2">
          {$t('Read about the movement at')}
          <a
            href="https://www.repaircafe.org/en/linux-repair-cafe/"
            target="_blank"
            rel="noopener"
            class="text-brand-700 underline underline-offset-2"
          >repaircafe.org</a>.
        </p>

        <label class="mt-4 flex items-start gap-3 cursor-pointer rounded-xl bg-slate-50 ring-1 ring-slate-200 p-4">
          <input
            type="checkbox"
            class="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            bind:checked={linuxEnabled}
          />
          <span class="text-sm text-slate-700">
            <span class="font-semibold text-slate-800">{$t('We are a Linux Repair Cafe')}</span>
            <span class="block text-xs text-slate-500 mt-0.5">
              {$t('Adds a Linux Repair Cafe menu item to your site, a page explaining what it is, and a card about it on your home page. It also adds a Linux section to your admin area for recording installs. Leave this off if you do not offer Linux help.')}
            </span>
          </span>
        </label>

        {#if !linuxEnabled}
          <p class="mt-3 text-xs text-slate-500">
            {$t('Everything below is saved either way. You can write your page first, then switch it on when you are ready.')}
          </p>
        {:else}
          <div class="mt-3 rounded-xl bg-emerald-50 ring-1 ring-emerald-200 p-3 text-sm text-emerald-900">
            <p class="font-semibold">{$t('Two more things to do.')}</p>
            <ol class="list-decimal ml-5 mt-1 space-y-0.5">
              <li>
                {#each pieces($t('Tick {option} on the sessions where you offer it, under {events}.')) as p}{#if p === '{option}'}<span class="font-medium">{$t('Linux help at this session')}</span>{:else if p === '{events}'}<a href="/admin/events" class="underline underline-offset-2">{$t('Events')}</a>{:else}{p}{/if}{/each}
              </li>
              <li>
                {#each pieces($t('Mark your Linux volunteers under {repairers}, so visitors can see who will help them.')) as p}{#if p === '{repairers}'}<a href="/admin/repairers" class="underline underline-offset-2">{$t('Repairers')}</a>{:else}{p}{/if}{/each}
              </li>
            </ol>
          </div>
        {/if}
      </section>

      <section class="pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('Menu item')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">{$t('What the menu item on your site is called.')}</p>
        <input class="input mt-2" placeholder={$t('Linux Repair Cafe')} bind:value={linuxNavLabel} />
      </section>

      <section class="pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('Top of the page')}</h2>
        <div class="mt-2 space-y-2">
          <input class="input" placeholder={$t('Heading (e.g. Linux Repair Cafe)')} bind:value={linuxHero.heading} />
          <input class="input" placeholder={$t('One line under it (e.g. Give your old computer years more life, for free.)')} bind:value={linuxHero.tagline} />
        </div>
      </section>

      <section class="pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('Card on your home page')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">
          {$t('A short explanation on your home page that links to the Linux page. This is what most visitors will read first, so keep it plain.')}
        </p>
        <div class="mt-2 space-y-2">
          <input class="input" placeholder={$t('Heading (e.g. We are a Linux Repair Cafe)')} bind:value={linuxHomeCard.heading} />
          <textarea class="input" rows="3" placeholder={$t('A sentence or two explaining what it is.')} bind:value={linuxHomeCard.body}></textarea>
          <input class="input" placeholder={$t('Button label (e.g. Find out about Linux)')} bind:value={linuxHomeCard.ctaLabel} />
        </div>
      </section>

      <section class="pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('What a Linux Repair Cafe is')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">{$t('The opening explanation on the Linux page.')}</p>
        <div class="mt-2 space-y-2">
          <input class="input" placeholder={$t('Heading (e.g. What is a Linux Repair Cafe?)')} bind:value={linuxIntro.heading} />
          <textarea class="input" rows="8" placeholder={$t('Body text. Blank lines start a new paragraph.')} bind:value={linuxIntro.body}></textarea>
        </div>
      </section>

      <section class="pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('How it works')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">{$t('Numbered steps that show visitors what to expect.')}</p>
        <div class="mt-2 space-y-3">
          {#each linuxHowItWorks as step, i}
            <div class="border border-slate-200 rounded-lg p-3 space-y-2">
              <div class="flex items-center gap-2">
                <span class="text-xs font-mono text-slate-500 w-6">{i + 1}</span>
                <input class="input flex-1" placeholder={$t('Step title')} bind:value={step.title} />
                <button class="p-2 rounded-lg text-rose-600 hover:bg-rose-50" type="button" on:click={() => linuxHowItWorks = linuxHowItWorks.filter((_, k) => k !== i)} title={$t('Remove')} aria-label={$t('Remove step')}><Trash2 size={16} /></button>
              </div>
              <textarea class="input" rows="2" placeholder={$t('Short description')} bind:value={step.body}></textarea>
            </div>
          {/each}
          <button class="btn-secondary btn-sm" type="button" on:click={() => linuxHowItWorks = [...linuxHowItWorks, { title: '', body: '' }]}><Plus size={14} /> {$t('Add step')}</button>
        </div>
      </section>

      <section class="pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('What to bring')}</h2>
        <p class="text-xs text-slate-500 mt-0.5">
          {$t('Bullet points work well (start each line with “• ”). Please keep the reminder about backing up files: installing Linux erases the whole computer.')}
        </p>
        <div class="mt-2 space-y-2">
          <input class="input" placeholder={$t('Heading (e.g. What to bring)')} bind:value={linuxWhatToBring.heading} />
          <textarea class="input" rows="6" placeholder={$t('One line per bullet.')} bind:value={linuxWhatToBring.body}></textarea>
        </div>
      </section>

      <section class="pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('FAQs')}</h2>
        <div class="mt-2 space-y-3">
          {#each linuxFaqs as faq, i}
            <div class="border border-slate-200 rounded-lg p-3 space-y-2">
              <div class="flex items-center gap-2">
                <input class="input flex-1" placeholder={$t('Question')} bind:value={faq.q} />
                <button class="p-2 rounded-lg text-rose-600 hover:bg-rose-50" type="button" on:click={() => linuxFaqs = linuxFaqs.filter((_, k) => k !== i)} title={$t('Remove')} aria-label={$t('Remove FAQ')}><Trash2 size={16} /></button>
              </div>
              <textarea class="input" rows="2" placeholder={$t('Answer')} bind:value={faq.a}></textarea>
            </div>
          {/each}
          <button class="btn-secondary btn-sm" type="button" on:click={() => linuxFaqs = [...linuxFaqs, { q: '', a: '' }]}><Plus size={14} /> {$t('Add FAQ')}</button>
        </div>
      </section>

      <section class="pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('Our numbers')}</h2>
        <label class="mt-2 flex items-start gap-3 cursor-pointer">
          <input type="checkbox" class="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" bind:checked={linuxShowStats} />
          <span class="text-sm text-slate-700">
            {$t('Show how many computers we have saved')}
            <span class="block text-xs text-slate-500">
              {$t('Counted from the installs your volunteers write up. Figures that are still zero stay hidden, so a cafe that has just started never shows an empty row.')}
            </span>
          </span>
        </label>
      </section>

      <div class="flex items-center justify-end gap-3 pt-2 border-t">
        {#if linuxSaved}<span class="text-sm text-emerald-700">{$t('Saved')}</span>{/if}
        {#if linuxEnabled}
          <a href="/linux" target="_blank" rel="noopener" class="btn-secondary">{$t('Preview the page')}</a>
        {/if}
        <button class="btn-primary" on:click={saveLinux} disabled={busy}>{$t('Save Linux settings')}</button>
      </div>
    </div>
  {/if}

  {#if tab === 'gallery'}
    <div class="card p-6 mt-4 max-w-4xl space-y-6">
      <div>
        <h2 class="text-lg font-semibold">{$t('Photo gallery')}</h2>
        <p class="text-sm text-slate-600 mt-1">
          {#each pieces($t('These photos fill the gallery on your home page. Volunteers can also add photos to each session under {events}, and you can star any of those to bring them in here too.')) as p}{#if p === '{events}'}<a href="/admin/events" class="text-brand-700 underline underline-offset-2">{$t('Events')}</a>{:else}{p}{/if}{/each}
        </p>
      </div>

      <ImageDropzone
        endpoint="/api/admin/gallery"
        title={$t('Add photos to the gallery')}
        hint={$t('Drag photos here, paste one from your clipboard, or browse your device. JPEG, PNG or WebP.')}
        on:done={onGalleryUploaded}
      />

      <div>
        <h3 class="text-base font-semibold mb-2">
          {$t('Photos in the gallery')}
          {#if gallery.length > 0}<span class="font-normal text-slate-500">({gallery.length})</span>{/if}
        </h3>
        <GalleryManager
          bind:photos={gallery}
          onSaveCaption={saveGalleryCaption}
          onDelete={deleteGalleryPhoto}
          onReorder={reorderGallery}
          emptyMessage={$t('No photos yet. Add a few to fill the gallery on your home page.')}
        />
      </div>
    </div>
  {/if}

  {#if tab === 'guides'}
    <GuidesSettings />
  {/if}

  {#if tab === 'local'}
    <div class="card p-6 mt-4 max-w-3xl space-y-5">
      <div>
        <h2 class="text-lg font-semibold">{$t('Repair Cafes near us')}</h2>
        <p class="text-sm text-slate-600 mt-1">
          {$t('Pick up to {max} nearby Repair Cafes you know and want to support. They show as a small map and list on your home page, so a visitor you cannot help can find someone who can. Names, addresses and pins come from repaircafe.org, so they stay right on their own.', { max: localMax })}
        </p>
      </div>

      {#if !localAnchor && localLoadedOnce}
        <div class="rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-amber-900">
          <p class="font-semibold">{$t('We do not know where you are yet.')}</p>
          <p class="mt-1">
            {#each pieces($t('Add your own page on repaircafe.org under {profile}, and this list will start with your closest neighbours. Until then you can still search by name or town.')) as p}{#if p === '{profile}'}<button class="underline underline-offset-2 font-medium" type="button" on:click={() => (tab = 'profile')}>{$t('Cafe profile')}</button>{:else}{p}{/if}{/each}
          </p>
        </div>
      {/if}

      <div>
        <label class="label" for="local-search">{$t('Search by name or town')}</label>
        <input
          id="local-search"
          class="input"
          type="search"
          placeholder={localAnchor ? $t('Leave blank to see your closest cafes') : $t('For example: Sheffield')}
          bind:value={localQuery}
          on:input={onLocalSearch}
        />
        {#if localAnchor}
          <p class="text-xs text-slate-500 mt-1">{$t('Distances are measured from {name}, in a straight line.', { name: localAnchor.name })}</p>
        {/if}
      </div>

      {#if localError}
        <p class="text-sm text-rose-700">{localError}</p>
      {/if}

      <!-- What is ticked, kept in view even when a search hides it. -->
      <div>
        <h3 class="text-base font-semibold">
          {$t('Chosen')} <span class="font-normal text-slate-500">({$t('{n} of {total}', { n: localSelected.length, total: localMax })})</span>
        </h3>
        {#if localChosen.length === 0}
          <p class="text-sm text-slate-500 mt-1">{$t('None yet. Tick a cafe below to add it.')}</p>
        {:else}
          <ul class="mt-2 flex flex-wrap gap-2">
            {#each localChosen as cafe (cafe.slug)}
              <li class="inline-flex items-center gap-2 rounded-full bg-brand-50 ring-1 ring-brand-200 pl-3 pr-1.5 py-1 text-sm">
                <span class="text-brand-900">{cafe.name}</span>
                {#if formatDistance(cafe.distanceKm)}
                  <span class="text-xs text-slate-500">{formatDistance(cafe.distanceKm)}</span>
                {/if}
                <button
                  class="p-1 rounded-full text-slate-500 hover:bg-white hover:text-rose-700"
                  type="button"
                  aria-label={$t('Remove {name}', { name: cafe.name })}
                  on:click={() => toggleLocalCafe(cafe, false)}
                >
                  <Trash2 size={13} />
                </button>
              </li>
            {/each}
          </ul>
        {/if}
      </div>

      <div>
        <h3 class="text-base font-semibold">
          {localQuery.trim() ? $t('Search results') : $t('Closest to you')}
        </h3>
        {#if localLoading}
          <p class="text-sm text-slate-500 mt-2">{$t('Looking…')}</p>
        {:else if localResults.length === 0}
          <p class="text-sm text-slate-500 mt-2">
            {localQuery.trim() ? $t('No cafes match that. Try a town name.') : $t('No cafes to show.')}
          </p>
        {:else}
          <ul class="mt-2 divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {#each localResults as cafe (cafe.slug)}
              {@const isOn = !!cafe.slug && localSelected.includes(cafe.slug)}
              {@const isFull = localSelected.length >= localMax && !isOn}
              <li class="flex items-start gap-3 p-3 {isOn ? 'bg-brand-50' : 'bg-white'}">
                <input
                  type="checkbox"
                  class="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 disabled:opacity-40"
                  checked={isOn}
                  disabled={isFull}
                  aria-label={$t('Show {name} on our home page', { name: cafe.name })}
                  on:change={(e) => toggleLocalCafe(cafe, e.currentTarget.checked)}
                />
                <div class="min-w-0 flex-1">
                  <p class="font-medium text-slate-800">{cafe.name}</p>
                  {#if cafe.address}
                    <p class="text-sm text-slate-500">{cafe.address}</p>
                  {/if}
                  <p class="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    {#if formatDistance(cafe.distanceKm)}
                      <span class="text-slate-500">{formatDistance(cafe.distanceKm)}</span>
                    {/if}
                    {#if repairCafeOrgUrl(cafe.slug)}
                      <a href={repairCafeOrgUrl(cafe.slug)} target="_blank" rel="noopener" class="text-brand-700 underline underline-offset-2">{$t('Their page on repaircafe.org')}</a>
                    {/if}
                    {#if cafe.website}
                      <a href={cafe.website} target="_blank" rel="noopener" class="text-brand-700 underline underline-offset-2">{$t('Their own website')}</a>
                    {/if}
                  </p>
                </div>
              </li>
            {/each}
          </ul>
          {#if localSelected.length >= localMax}
            <p class="text-xs text-amber-800 mt-2">
              {$t('That is {max}, the most we show. Remove one to add another.', { max: localMax })}
            </p>
          {/if}
        {/if}
      </div>

      <div class="flex items-center justify-end gap-3 pt-2 border-t">
        {#if localSaved}<span class="text-sm text-emerald-700">{$t('Saved')}</span>{/if}
        <button class="btn-primary" on:click={saveLocalCafes} disabled={busy}>{$t('Save local cafes')}</button>
      </div>
    </div>
  {/if}

  {#if tab === 'telemetry'}
    <div class="card p-6 mt-4 max-w-3xl space-y-5">
      {#if telemetry?.disabledByEnv}
        <div class="rounded-xl bg-slate-100 ring-1 ring-slate-200 p-3 text-sm text-slate-700">
          <p class="font-semibold">{$t('Switched off for this whole install.')}</p>
          <p class="mt-1">
            {#each pieces($t('{setting} is set, so nothing is sent whatever is chosen here. Whoever runs this server decided that.')) as p}{#if p === '{setting}'}<code>TELEMETRY_DISABLED=true</code>{:else}{p}{/if}{/each}
          </p>
        </div>
      {/if}

      <TelemetryChoice bind:level={telemetryLevel} payload={telemetryPayload} cafeName={cafe?.name ?? ''} />

      {#if telemetry?.lastSentAt}
        <p class="text-xs text-slate-500">
          {$t('Last sent {date}.', { date: new Date(telemetry.lastSentAt).toLocaleString(dateLocale()) })}
        </p>
      {:else}
        <p class="text-xs text-slate-500">{$t('Nothing has been sent yet.')}</p>
      {/if}

      <!-- Whether the project could check us. Without this, a cafe whose
           public address is wrong sees nothing at all: it sends happily, and
           its numbers simply never appear in the community figures. -->
      {#if telemetry && telemetry.level !== 'none' && telemetry.lastSentAt}
        {#if telemetry.verified === true}
          <div class="rounded-xl bg-emerald-50 ring-1 ring-emerald-200 p-3 text-sm text-emerald-900">
            <p class="font-semibold">{$t('Your numbers are counted.')}</p>
            <p class="mt-1">
              {$t('The project checked your public site and found this hub, so your figures are included in the community totals.')}
            </p>
          </div>
        {:else if telemetry.verified === false}
          <div class="rounded-xl bg-amber-50 ring-1 ring-amber-200 p-3 text-sm text-amber-900">
            <p class="font-semibold">{$t('Your numbers are not being counted yet.')}</p>
            <p class="mt-1">{telemetry.verifyReason ?? $t('The project could not check your site.')}</p>
            <p class="mt-1">
              {#each pieces($t('Your public web address is {address}. It has to be the address visitors use, over https, and reachable from outside your network. Change it under {profile}, then press Save here to try again.')) as p}{#if p === '{address}'}<code class="bg-white/70 rounded px-1">{cafe?.publicUrl || $t('not set')}</code>{:else if p === '{profile}'}<button class="underline underline-offset-2 font-medium" type="button" on:click={() => (tab = 'profile')}>{$t('Cafe profile')}</button>{:else}{p}{/if}{/each}
            </p>
          </div>
        {/if}
      {/if}

      {#if telemetryMsg}<p class="text-sm text-emerald-700">{telemetryMsg}</p>{/if}
      {#if telemetryErr}<p class="text-sm text-rose-700">{telemetryErr}</p>{/if}

      <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t">
        <button class="btn-ghost btn-sm text-rose-700" type="button" disabled={busy} on:click={forgetTelemetry}>
          {$t('Delete everything you hold about us')}
        </button>
        <button class="btn-primary" type="button" disabled={busy} on:click={saveTelemetry}>{$t('Save')}</button>
      </div>
    </div>
  {/if}

  {#if tab === 'preferences'}
    <div class="card p-6 mt-4 max-w-2xl space-y-4">
      <label class="flex items-center gap-3"><input type="checkbox" bind:checked={cafe.allowSkipPhoto} /> {$t('Allow customers to skip the "before" photo step')}</label>
      <label class="flex items-center gap-3"><input type="checkbox" bind:checked={cafe.enableContactField} /> {$t('Show optional contact (phone/email) field on check-in')}</label>
      <div>
        <label class="label" for="rd">{$t('Data retention period (days)')}</label>
        <input id="rd" class="input w-32" type="number" min="30" max="3650" bind:value={cafe.dataRetentionDays} />
        <p class="text-xs text-slate-500 mt-1">{$t('Visitors’ names and contact details are deleted this many days after the session.')}</p>
      </div>

      <section class="pt-4 border-t border-slate-200 space-y-2">
        <h2 class="text-lg font-semibold">{$t('PAT testing')}</h2>
        <label class="flex items-start gap-3">
          <input type="checkbox" class="mt-1" bind:checked={cafe.patTestingEnabled} />
          <span>{$t('Ask repairers for a PAT test on electrical items')}</span>
        </label>
        <p class="text-sm text-slate-600">
          {$t('When this is on, electrical items have a "PAT test" label in the repair queue. Before a repairer can mark an electrical item as fixed, they must record the result: passed, failed or not needed. The hub saves the result, the time and the name of the repairer. An item that failed cannot be marked as fixed.')}
        </p>
        <p class="text-sm text-slate-600">
          {#each pieces($t('To choose which kinds of item are electrical, go to {skills}.')) as p}{#if p === '{skills}'}<a class="underline" href="/admin/skills">{$t('Skills')}</a>{:else}{p}{/if}{/each}
          {$t('A repairer can also change this for a single item.')}
        </p>
      </section>

      <section class="pt-4 border-t border-slate-200 space-y-2">
        <h2 class="text-lg font-semibold">{$t('Pre-registration')}</h2>
        <label class="flex items-start gap-3">
          <input type="checkbox" class="mt-1" bind:checked={cafe.preRegistrationEnabled} />
          <span>{$t('Let visitors pre-register their items before a session')}</span>
        </label>
        <p class="text-sm text-slate-600">
          {$t('When this is on, each upcoming published session has a "Pre-register your item" button on its page. Repairers see the items under "Pre-registered items". They can take an item and make notes before the day, for example to find a manual or a diagram.')}
        </p>
        <p class="text-sm text-slate-600">
          {$t('The repair does not start until the item is checked in on the day. The visitor can check in by scanning the QR code, or a volunteer can do it on the "Check in a visitor" page. The repair time starts at check-in.')}
        </p>
      </section>

      <section class="pt-4 border-t border-slate-200 space-y-2">
        <h2 class="text-lg font-semibold">{$t('Extra questions at check-in')}</h2>
        <label class="flex items-start gap-3">
          <input type="checkbox" class="mt-1" bind:checked={cafe.weighItemsEnabled} />
          <span>{$t("Ask for the item's weight")}</span>
        </label>
        <label class="flex items-start gap-3">
          <input type="checkbox" class="mt-1" bind:checked={cafe.askFirstVisitEnabled} />
          <span>{$t("Ask whether this is the visitor's first visit")}</span>
        </label>
        <p class="text-sm text-slate-600">
          {$t(`Each question appears on the visitor's check-in form and on the "Check in a visitor" page. Both are optional, so nobody has to answer. The weight helps you report how much was kept out of the bin: the Statistics page shows the total weight of the items that were fixed. Both answers are in the repairs export.`)}
        </p>
      </section>

      <section class="pt-4 border-t border-slate-200 space-y-2">
        <h2 class="text-lg font-semibold">{$t('Question at the exit')}</h2>
        <label class="flex items-start gap-3">
          <input type="checkbox" class="mt-1" bind:checked={cafe.askSatisfactionEnabled} />
          <span>{$t('Ask visitors if they are satisfied when they collect their item')}</span>
        </label>
        <p class="text-sm text-slate-600">
          {$t(`When this is on, a finished repair's page has two buttons, "Satisfied" and "Not satisfied", and a box for a comment. Any volunteer can record the answer, so the person at the door does not have to be the repairer. The Statistics page shows the share of visitors who were satisfied. A comment is removed with the visitor's other personal details at the end of the data retention period.`)}
        </p>
      </section>

      <section class="pt-4 border-t border-slate-200 space-y-2">
        <h2 class="text-lg font-semibold">{$t('Numbered cards')}</h2>
        <label class="flex items-start gap-3">
          <input type="checkbox" class="mt-1" bind:checked={cafe.cardNumbersEnabled} />
          <span>{$t('Give each visitor a numbered card at check-in')}</span>
        </label>
        <p class="text-sm text-slate-600">
          {$t('Some cafes keep a set of numbered cards, from 1 to 50 or fewer. A volunteer hands one to each visitor and uses the number to call them. When this is on, the "Check in a visitor" page asks which card was handed out, and the waiting-room screen shows the card number instead of the repair number. A number is free again once the item is collected, so the same cards can be used all session.')}
        </p>
      </section>

      <section class="pt-4 border-t border-slate-200 space-y-2">
        <h2 class="text-lg font-semibold">{$t('Figures for each repairer')}</h2>
        <label class="flex items-start gap-3">
          <input type="checkbox" class="mt-1" bind:checked={cafe.repairerStatsEnabled} />
          <span>{$t('Show how many repairs each person has done')}</span>
        </label>
        <p class="text-sm text-slate-600">
          {$t('Some people enjoy these figures. For others they can feel like a competition. When this is off, nobody sees totals, success rates or repair times for one person, not even their own. This includes the public team pages. You still see the figures for the whole cafe, and who worked on each repair. Nothing is deleted, so you can turn this on again at any time.')}
        </p>
      </section>

      <div class="flex justify-end"><button class="btn-primary" on:click={savePrefs} disabled={busy}>{$t('Save preferences')}</button></div>
    </div>
  {/if}

  {#if tab === 'seo'}
    <div class="card p-6 mt-4 max-w-2xl space-y-6">
      <section class="space-y-3">
        <h2 class="text-lg font-semibold">{$t('Search engine listing')}</h2>
        <p class="text-xs text-slate-500 -mt-1">{$t('How your home page appears in Google results and on social shares.')}</p>
        <div>
          <label class="label" for="st">{$t('Page title')}</label>
          <input id="st" class="input" maxlength="70" bind:value={cafe.seoTitle} placeholder={cafe.tagline ? `${cafe.name}: ${cafe.tagline}` : cafe.name} />
          <p class="text-xs text-slate-500 mt-1">{$t('Leave blank to auto-generate from cafe name + tagline. ~60 chars works best.')}</p>
        </div>
        <div>
          <label class="label" for="sd">{$t('Meta description')}</label>
          <textarea id="sd" class="input" rows="3" maxlength="200" bind:value={cafe.seoDescription} placeholder={cafe.description ?? ''}></textarea>
          <p class="text-xs text-slate-500 mt-1">{$t('Leave blank to use the short description. ~150 chars works best.')}</p>
        </div>
      </section>

      <section class="space-y-3 pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('Icons & share image')}</h2>
        <div class="grid sm:grid-cols-2 gap-4">
          <div>
            <span class="label">{$t('Favicon')}</span>
            {#if cafe.faviconUrl}<img src={cafe.faviconUrl} alt={$t('favicon')} class="h-12 w-12 mb-2 bg-slate-100 rounded-lg p-1 object-contain" />{/if}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" bind:files={faviconFile} on:change={() => uploadAsset('favicon', faviconFile)} />
            <p class="text-xs text-slate-500 mt-1">{$t('Square, 32–256px. Shown in browser tabs.')}</p>
          </div>
          <div>
            <span class="label">{$t('Social share image (Open Graph)')}</span>
            {#if cafe.ogImageUrl}<img src={cafe.ogImageUrl} alt={$t('How your site looks when someone shares it')} class="h-16 mb-2 rounded-lg object-cover" />{/if}
            <input type="file" accept="image/png,image/jpeg,image/webp" bind:files={ogFile} on:change={() => uploadAsset('og', ogFile)} />
            <p class="text-xs text-slate-500 mt-1">{$t('~1200×630 works best. Falls back to your banner if blank.')}</p>
          </div>
        </div>
      </section>

      <section class="space-y-3 pt-2 border-t">
        <h2 class="text-lg font-semibold">{$t('Analytics')} <span class="text-xs text-slate-500 font-normal">{$t('(optional)')}</span></h2>
        <p class="text-xs text-slate-500 -mt-1">
          {$t('Count your visitors with a privacy-friendly service. Both choices set no cookies, so you do not need a cookie banner. Only one service can run at a time.')}
        </p>
        <div class="grid sm:grid-cols-3 gap-2" role="radiogroup" aria-label={$t('Analytics service')}>
          {#each [['none', 'None', 'No analytics.'], ['plausible', 'Plausible', 'plausible.io, or your own copy.'], ['qwa', 'Quick Web Analytics', 'Cookie-free, with events.']] as [key, label, hint]}
            <label
              class="flex items-start gap-2 rounded-xl border p-3 cursor-pointer {analyticsProvider === key ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'}"
            >
              <input
                type="radio"
                name="analytics"
                class="mt-1 h-4 w-4 border-slate-300 text-brand-600 focus:ring-brand-500"
                value={key}
                checked={analyticsProvider === key}
                on:change={() => chooseAnalytics(key as AnalyticsProvider)}
              />
              <span class="text-sm text-slate-700">
                <span class="font-semibold">{$t(label)}</span>
                <span class="block text-xs text-slate-500">{$t(hint)}</span>
              </span>
            </label>
          {/each}
        </div>

        {#if analyticsProvider === 'plausible'}
          <div>
            <label class="label" for="pd">{$t('Site domain')}</label>
            <input id="pd" class="input" bind:value={cafe.plausibleDomain} placeholder="repaircafe.example.org" />
            <p class="text-xs text-slate-500 mt-1">{$t('The domain you registered in Plausible.')}</p>
          </div>
          <div>
            <label class="label" for="ps">{$t('Script URL')}</label>
            <input id="ps" class="input" bind:value={cafe.plausibleSrc} placeholder="https://plausible.io/js/script.js" />
            <p class="text-xs text-slate-500 mt-1">
              {#each pieces($t('Use {managed} for managed Plausible, or the same path on your own server. Plausible also offers a per-site script whose address looks like {perSite}. Either works here.')) as p}{#if p === '{managed}'}<code>https://plausible.io/js/script.js</code>{:else if p === '{perSite}'}<code>/js/pa-XXXX.js</code>{:else}{p}{/if}{/each}
            </p>
          </div>
        {/if}

        {#if analyticsProvider === 'qwa'}
          <div>
            <label class="label" for="qd">{$t('Site domain')}</label>
            <input id="qd" class="input" bind:value={cafe.qwaSite} placeholder="repaircafe.example.org" />
            <p class="text-xs text-slate-500 mt-1">
              {#each pieces($t('The site name you added in your QWA dashboard. It is the {attribute} value in the tag QWA gives you.')) as p}{#if p === '{attribute}'}<code>data-site</code>{:else}{p}{/if}{/each}
            </p>
          </div>
          <div>
            <label class="label" for="qs">{$t('Script URL')}</label>
            <input id="qs" class="input" bind:value={cafe.qwaSrc} placeholder="https://analytics.example.org/t.js" />
            <p class="text-xs text-slate-500 mt-1">
              {#each pieces($t('The {attribute} address in the tag QWA gives you. It ends in {file}.')) as p}{#if p === '{attribute}'}<code>src</code>{:else if p === '{file}'}<code>/t.js</code>{:else}{p}{/if}{/each}
            </p>
          </div>
          <fieldset class="space-y-2">
            <legend class="label">{$t('Events to count')}</legend>
            <p class="text-xs text-slate-500 -mt-1">
              {$t('As well as page views, QWA can count these actions. No names or contact details are sent.')}
            </p>
            {#each QWA_EVENTS as event}
              <label class="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  class="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  value={event.key}
                  bind:group={qwaEvents}
                />
                <span class="text-sm text-slate-700">
                  {$t(event.label)}
                  <span class="block text-xs text-slate-500">{$t(event.help)} {$t('Shows in QWA as "{name}".', { name: event.name })}</span>
                </span>
              </label>
            {/each}
          </fieldset>
        {/if}
      </section>

      <div class="flex items-center justify-end gap-3 pt-2 border-t">
        {#if seoSaved}<span class="text-sm text-brand-700">{$t('Saved.')}</span>{/if}
        {#if seoError}<span class="text-sm text-red-700">{seoError}</span>{/if}
        <button class="btn-primary" on:click={saveSeo} disabled={busy}>{$t('Save')}</button>
      </div>
    </div>
  {/if}

  {#if tab === 'gdpr'}
    <div class="card p-6 mt-4 max-w-2xl space-y-3">
      <h2 class="text-lg font-semibold">{$t('Data retention')}</h2>
      <p class="text-sm text-slate-600">{$t('Visitors’ names and contact details are deleted by themselves after the number of days you set. You can also delete the old details now.')}</p>
      <button class="btn-danger" on:click={purgePii}>{$t('Purge expired PII now')}</button>
    </div>
  {/if}

  {#if tab === 'backup' && isSuperAdmin}
    <div class="mt-4 max-w-2xl space-y-4">
      <div class="card p-6 space-y-3">
        <h2 class="text-lg font-semibold flex items-center gap-2"><Download class="w-4 h-4" /> {$t('Download a backup')}</h2>
        <p class="text-sm text-slate-600">{$t("Creates a zip containing the entire database (all tables including audit log) plus every uploaded photo and branding asset. Keep this somewhere safe. Anyone with the file can restore your cafe's data.")}</p>
        <p class="text-sm text-slate-600">{#each pieces($t('The same file moves your hub to another Cloudflare account. See {link}.')) as p}{#if p === '{link}'}<a class="text-brand-700 hover:underline" href="https://github.com/Zesty0wl/circularity-repair-cafe-hub/blob/main/docs/backups-and-moving.md" target="_blank" rel="noopener">{$t('backups and moving a hub')}</a>{:else}{p}{/if}{/each}</p>
        {#if backupInfo}
          <p class="text-xs text-slate-500">{#each pieces($t('App version {version} · backup format v{format}', { format: backupInfo.backupFormatVersion })) as p}{#if p === '{version}'}<span class="font-mono">{backupInfo.appVersion}</span>{:else}{p}{/if}{/each}</p>
        {/if}
        {#if backupDownloadError}
          <p class="text-sm text-rose-700">{backupDownloadError}</p>
        {/if}
        <button class="btn-primary inline-flex items-center gap-2" on:click={downloadBackup} disabled={backupBusy}>
          <Download class="w-4 h-4" />
          {backupBusy ? $t('Preparing backup…') : $t('Download backup zip')}
        </button>
        {#if backupProgress}
          <p class="text-sm text-slate-700">{backupProgress.message} ({$t('{n} of {total}', { n: backupProgress.done, total: backupProgress.total })})</p>
        {/if}
        <p class="text-xs text-slate-500">{$t('This browser builds the backup, so keep this page open until the download starts. Big cafes with lots of photos may take a few minutes.')}</p>
      </div>

      <div class="card p-6 space-y-3 ring-rose-200">
        <h2 class="text-lg font-semibold text-rose-800 flex items-center gap-2"><AlertTriangle class="w-4 h-4" /> {$t('Restore from a backup')}</h2>
        <p class="text-sm text-slate-600">{$t('Restore a backup from this hub, or from an old Docker hub you are moving away from.')}</p>
        <BackupImport
          mode="admin"
          confirmPhrase={backupInfo?.confirmPhrase ?? 'WIPE AND RESTORE'}
          on:done={() => {
            auth.set(null);
            setTimeout(() => (window.location.href = '/login'), 6000);
          }}
        />
      </div>
    </div>
  {/if}

  {#if tab === 'about'}
    <div class="card p-6 mt-4 max-w-2xl text-sm space-y-2">
      <p><strong>Repair Cafe Hub</strong></p>
      <p>{$t('Free, open-source software for grass-roots repair cafes, running on Cloudflare.')}</p>
      <p>{$t('Source:')} <a class="text-brand-700 hover:underline" href="https://github.com/Zesty0wl/circularity-repair-cafe-hub" target="_blank" rel="noopener">github.com/Zesty0wl/circularity-repair-cafe-hub</a></p>
      <p>{$t('Released under the MIT licence.')}</p>
    </div>

    <div id="updating" class="card p-6 mt-4 max-w-2xl text-sm space-y-3 scroll-mt-20">
      <h2 class="font-semibold text-base">{$t('Updating')}</h2>
      <p class="text-slate-700">
        {$t('This hub runs on Cloudflare, so there is no machine to log in to. On the computer you set it up from, open a terminal in the project folder and run:')}
      </p>
      <pre class="bg-slate-900 text-slate-100 rounded-lg p-3 overflow-x-auto text-xs leading-relaxed"><code>git pull
pnpm install
pnpm cf:deploy</code></pre>
      <p class="text-slate-700">
        {$t('The site stays up while it updates. Database changes are applied by themselves on the first visit after the update.')}
      </p>
      <p class="text-slate-600">
        {#each pieces($t('The full guide is in {link}.')) as p}{#if p === '{link}'}<a class="text-brand-700 hover:underline" href="https://github.com/Zesty0wl/circularity-repair-cafe-hub/blob/main/docs/running-your-hub.md#updating" target="_blank" rel="noopener">docs/running-your-hub.md</a>{:else}{p}{/if}{/each}
      </p>
    </div>
  {/if}
{/if}
