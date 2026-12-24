import { writable, derived } from 'svelte/store';
import { api } from '../api';
import type { AnalyticsProvider, QwaEventKey } from '@circularity/shared';

export interface HomePageContent {
  intro?: { heading?: string; body?: string };
  howItWorks?: Array<{ title: string; body: string }>;
  whatToBring?: { heading?: string; body?: string };
  faqs?: Array<{ q: string; a: string }>;
  showStats?: boolean;
  showEventStats?: boolean;
}

/**
 * The wording on the Linux Repair Cafe page, all of it editable by an admin.
 * Every field is optional: a section with nothing in it is left out of the
 * page rather than shown empty.
 */
export interface LinuxPageContent {
  /** What the menu item is called. Defaults to "Linux Repair Cafe". */
  navLabel?: string;
  hero?: { heading?: string; tagline?: string };
  intro?: { heading?: string; body?: string };
  howItWorks?: Array<{ title: string; body: string }>;
  whatToBring?: { heading?: string; body?: string };
  faqs?: Array<{ q: string; a: string }>;
  /** The card on the home page that explains what this is and links here. */
  homeCard?: { heading?: string; body?: string; ctaLabel?: string };
  /** Show how many computers have been saved so far. */
  showStats?: boolean;
}

export interface GalleryImage {
  id: string;
  url: string;
  caption: string | null;
  /** Set when the photo came from a session, so we can link back to it. */
  eventId?: string | null;
  eventName?: string | null;
  eventDate?: string | null;
}

export interface CafeInfo {
  name: string;
  tagline: string | null;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  contactPhone?: string | null;
  address: string | null;
  socialLinks: Record<string, string>;
  homePage: HomePageContent;
  /**
   * Whether this cafe helps people move a computer to Linux. Off unless an
   * admin turns it on. While it is off there is no menu item, no home page
   * card and no /linux page.
   */
  linuxEnabled?: boolean;
  /** Only sent while the feature is on. Null otherwise. */
  linuxPage?: LinuxPageContent | null;
  /** Visitors can tell us about an item before a session. Off unless an admin turns it on. */
  preRegistrationEnabled?: boolean;
  /** Repair guides from iFixit. Off unless an admin turns it on and adds a key. */
  guidesEnabled?: boolean;
  /** Repairers record a PAT test for electrical items. Off unless an admin turns it on. */
  patTestingEnabled?: boolean;
  /** Ask for the item's weight at check-in. Off unless an admin turns it on. */
  weighItemsEnabled?: boolean;
  /** Ask whether this is the visitor's first visit. Off unless an admin turns it on. */
  askFirstVisitEnabled?: boolean;
  /** Ask the visitor at the exit if they are satisfied. Off unless an admin turns it on. */
  askSatisfactionEnabled?: boolean;
  /** Visitors get a numbered card at check-in. Off unless an admin turns it on. */
  cardNumbersEnabled?: boolean;
  /** Show figures for each repairer. On unless an admin turns it off. */
  repairerStatsEnabled?: boolean;
  gallery: GalleryImage[];
  primaryColor: string | null;
  accentColor: string | null;
  headingFont: string | null;
  bodyFont: string | null;
  donateUrl: string | null;
  /** Where "Review us on Google" goes. Null when the cafe has not set it. */
  googleReviewUrl?: string | null;
  // SEO + analytics (all optional)
  faviconUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImageUrl: string | null;
  /**
   * The analytics service that is running. The fields of any other service
   * come back empty, so only one script ever loads.
   */
  analyticsProvider?: AnalyticsProvider;
  plausibleDomain: string | null;
  plausibleSrc: string | null;
  /** Quick Web Analytics: the site name and the address of its script. */
  qwaSite?: string | null;
  qwaSrc?: string | null;
  /** The QWA events this cafe counts. */
  qwaEvents?: QwaEventKey[];
  /** Slug of this cafe's own listing on repaircafe.org, when it has one. */
  repaircafeSlug: string | null;
  // Hash of the branding the home screen icons are built from. Used to point
  // the apple-touch-icon at the current, immutable icon file.
  pwaIconVersion?: string | null;
  /**
   * True only on a public try-it-out site, where the login details are
   * published and everything is wiped and rebuilt regularly. Shows the banner
   * and keeps the whole site out of search results.
   */
  demoMode?: boolean;
  /** Which version of the hub software this cafe is running. */
  appVersion?: string;
}

export const cafe = writable<CafeInfo | null>(null);

export async function loadCafe(): Promise<void> {
  try {
    const c = await api<CafeInfo>('/api/public/cafe');
    cafe.set(c);
  } catch {
    cafe.set(null);
  }
}

export const setupCompleted = writable<boolean | null>(null);

export async function loadSetupStatus(): Promise<boolean> {
  try {
    const res = await api<{ setupCompleted: boolean }>('/api/setup/status');
    setupCompleted.set(res.setupCompleted);
    return res.setupCompleted;
  } catch {
    setupCompleted.set(false);
    return false;
  }
}
