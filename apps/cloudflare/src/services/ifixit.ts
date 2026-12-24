/**
 * Repair guides from iFixit.
 *
 * We call iFixit from our server rather than from the browser for the same
 * reasons as the Repair Café directory: visitors' searches stay between them
 * and us, popular searches are answered from memory instead of going out
 * again, and we can trim the reply down to what the page actually draws. It
 * also keeps the cafe's key off the web.
 *
 * Every request needs the cafe's own key (services/ifixitKey.ts). A free key
 * allows 1,000 guides and 10,000 searches or lists a month, so we remember
 * answers for as long as we can. iFixit allows 24 hours at most.
 *
 * Guide text and photographs belong to iFixit and its contributors, and are
 * published under Creative Commons BY-NC-SA. Every guide we show names its
 * author and links back to the original. iFixit also requires that the links to
 * its parts and tools stay with a guide.
 *
 * API reference: https://www.ifixit.com/api-docs
 */

import { readCached, writeCached } from '../lib/cache.js';
import { noteKeyState, savedKey } from './ifixitKey.js';

const API_ROOT = 'https://www.ifixit.com/api/2.0';

/** Searches change slowly, so an answer is good for a few hours. */
const TTL_MS = 6 * 60 * 60 * 1000;

/**
 * A guide is kept longer, because guides have the small allowance. Browsers
 * keep it for up to 6 hours more, which makes the 24 hours iFixit allows.
 */
const GUIDE_TTL_MS = 18 * 60 * 60 * 1000;

const FETCH_TIMEOUT_MS = 15_000;

const USER_AGENT =
  'CircularityRepairCafeHub/1.0 (+https://github.com/Zesty0wl/circularity-repair-cafe-hub)';

/** A guide as our pages use it. */
export interface GuideSummary {
  id: number;
  title: string;
  /** What the guide is about, e.g. "iPhone 13". */
  category: string | null;
  /** The part being worked on, e.g. "Battery". */
  subject: string | null;
  /** "Easy", "Moderate", "Difficult" and so on. */
  difficulty: string | null;
  summary: string | null;
  /** How long iFixit thinks it takes. */
  timeRequired: string | null;
  /** Picture for a card, and a larger one for a page heading. */
  thumbnail: string | null;
  image: string | null;
  /** The guide on ifixit.com. */
  url: string;
}

export interface GuideStep {
  title: string | null;
  /** One instruction per line, with the colour iFixit gives it. */
  lines: Array<{ text: string; bullet: string }>;
  images: string[];
}

/** A part or a tool, with its page in iFixit's shop or elsewhere. */
export interface GuideItem {
  name: string;
  url: string | null;
}

export interface GuideDetail extends GuideSummary {
  /** Who wrote it, and their page on iFixit. */
  author: { name: string; url: string } | null;
  introduction: string | null;
  conclusion: string | null;
  tools: GuideItem[];
  parts: GuideItem[];
  steps: GuideStep[];
}

export interface GuideSearchResult {
  guides: GuideSummary[];
  /** True when there are more to fetch after this page. */
  moreResults: boolean;
  query: string;
}

// Answers are kept in memory and in Cloudflare's cache. See lib/cache.ts.
async function readCache<T>(key: string): Promise<T | null> {
  return readCached<T>(`ifixit:${key}`);
}

async function writeCache(key: string, value: unknown, ttl = TTL_MS): Promise<void> {
  await writeCached(`ifixit:${key}`, value, ttl);
}

class IfixitError extends Error {
  constructor(readonly status: number) {
    super(`iFixit responded ${status}`);
  }
}

function request(path: string, key: string): Promise<Response> {
  return fetch(`${API_ROOT}${path}`, {
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
}

async function callApi<T>(path: string): Promise<T> {
  const saved = await savedKey();
  if (!saved) throw new Error('No iFixit key');
  const res = await request(path, saved.key);
  // Remember a refusal so the admin hears about it, and a recovery so the
  // warning goes away by itself.
  const state = res.status === 401 ? 'rejected' : res.status === 429 ? 'limited' : res.ok ? 'ok' : null;
  if (state && state !== saved.state) await noteKeyState(saved.key, state);
  if (!res.ok) throw new IfixitError(res.status);
  return (await res.json()) as T;
}

export const KEY_REJECTED = 'iFixit did not accept this key. Copy the whole key and try again.';
export const KEY_UNCHECKED = 'We could not reach iFixit to check the key. Please try again in a few minutes.';

/**
 * Does iFixit accept this key? Asks who the key belongs to, because that needs
 * a sign-in. Asking for a guide would not do: iFixit treats a wrong key as no
 * key there, and may answer anyway.
 */
export async function checkKey(key: string): Promise<'ok' | 'rejected' | 'unknown'> {
  try {
    const res = await request('/user', key);
    if (res.ok) return 'ok';
    return res.status === 401 || res.status === 403 ? 'rejected' : 'unknown';
  } catch {
    return 'unknown';
  }
}

/** Strip iFixit's HTML back to plain text. Our pages render text, not markup. */
function toText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text || null;
}

/** Pick one of iFixit's image sizes, falling back through what is offered. */
function pickImage(image: unknown, sizes: string[]): string | null {
  if (!image || typeof image !== 'object') return null;
  const bag = image as Record<string, unknown>;
  for (const size of sizes) {
    const url = bag[size];
    if (typeof url === 'string' && url.startsWith('https://')) return url;
  }
  return null;
}

/** A link we can show. iFixit gives some as a path on its own site. */
function webLink(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value, 'https://www.ifixit.com');
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function toSummary(raw: Record<string, unknown>): GuideSummary | null {
  const id = Number(raw.guideid);
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!Number.isFinite(id) || !title) return null;

  const url =
    typeof raw.url === 'string' && raw.url.startsWith('https://')
      ? raw.url
      : `https://www.ifixit.com/Guide/-/${id}`;

  return {
    id,
    title,
    category: typeof raw.category === 'string' ? raw.category : null,
    subject: typeof raw.subject === 'string' ? raw.subject : null,
    difficulty: typeof raw.difficulty === 'string' ? raw.difficulty : null,
    summary: toText(raw.summary),
    timeRequired:
      typeof raw.time_required === 'string' && raw.time_required !== 'No estimate'
        ? raw.time_required
        : null,
    thumbnail: pickImage(raw.image, ['200x150', 'thumbnail', 'standard', 'medium']),
    image: pickImage(raw.image, ['440x330', 'standard', 'medium', 'large']),
    url,
  };
}

/**
 * Guides matching what someone typed.
 *
 * iFixit's search covers questions and wiki pages too, so it is filtered down
 * to guides, which are the step-by-step instructions people actually want.
 */
export async function searchGuides(
  query: string,
  offset: number,
  limit: number,
): Promise<GuideSearchResult> {
  const q = query.trim();
  if (!q) return { guides: [], moreResults: false, query: q };

  const key = `search:${q.toLowerCase()}:${offset}:${limit}`;
  const cached = await readCache<GuideSearchResult>(key);
  if (cached) return cached;

  const body = await callApi<{
    results?: Array<Record<string, unknown>>;
    moreResults?: boolean;
  }>(
    `/search/${encodeURIComponent(q)}?filter=guide&offset=${offset}&limit=${limit}`,
  );

  const guides: GuideSummary[] = [];
  for (const row of body.results ?? []) {
    const guide = toSummary(row);
    if (guide) guides.push(guide);
  }

  const result: GuideSearchResult = {
    guides,
    moreResults: Boolean(body.moreResults),
    query: q,
  };
  await writeCache(key, result);
  return result;
}

/** One guide, with its steps. Null when iFixit has no such guide. */
export async function getGuide(id: number): Promise<GuideDetail | null> {
  // "guide2" because the shape changed: an older answer may still be cached.
  const key = `guide2:${id}`;
  const cached = await readCache<GuideDetail>(key);
  if (cached) return cached;

  let raw: Record<string, unknown>;
  try {
    raw = await callApi<Record<string, unknown>>(`/guides/${id}`);
  } catch (err) {
    // Not there, or not public. Anything else is a fault, not a missing guide.
    if (err instanceof IfixitError && [403, 404, 410].includes(err.status)) return null;
    throw err;
  }

  const summary = toSummary(raw);
  if (!summary) return null;

  const steps: GuideStep[] = [];
  for (const step of (raw.steps as Array<Record<string, unknown>>) ?? []) {
    const lines: GuideStep['lines'] = [];
    for (const line of (step.lines as Array<Record<string, unknown>>) ?? []) {
      const text = toText(line.text_rendered ?? line.text_raw);
      if (text) lines.push({ text, bullet: String(line.bullet ?? 'black') });
    }

    const images: string[] = [];
    const media = step.media as Record<string, unknown> | undefined;
    if (media?.type === 'image' && Array.isArray(media.data)) {
      for (const item of media.data) {
        const url = pickImage(item, ['standard', 'medium', '440x330', 'large']);
        if (url) images.push(url);
      }
    }

    if (lines.length > 0 || images.length > 0) {
      steps.push({ title: toText(step.title), lines, images });
    }
  }

  const items = (list: unknown): GuideItem[] => {
    if (!Array.isArray(list)) return [];
    const out: GuideItem[] = [];
    for (const item of list as Array<Record<string, unknown>>) {
      const name = toText(item?.text);
      if (name) out.push({ name, url: webLink(item.url) ?? webLink(item.wiki_url) });
    }
    return out;
  };

  const writer = raw.author as { userid?: unknown; username?: unknown } | undefined;
  const writerName = toText(writer?.username);

  const detail: GuideDetail = {
    ...summary,
    author:
      writerName && Number.isInteger(writer?.userid)
        ? { name: writerName, url: `https://www.ifixit.com/User/${writer!.userid}` }
        : null,
    introduction: toText(raw.introduction_rendered ?? raw.introduction_raw),
    conclusion: toText(raw.conclusion_rendered ?? raw.conclusion_raw),
    tools: items(raw.tools),
    parts: items(raw.parts),
    steps,
  };
  await writeCache(key, detail, GUIDE_TTL_MS);
  return detail;
}

/**
 * Guides iFixit has just published or updated.
 *
 * The guides page used to be blank until somebody typed something, which made
 * a whole section of the site look broken. This fills it with real, current
 * work from the wider repair community.
 *
 * The raw list is not usable as it comes. Of the fifty most recently touched
 * guides, thirty-two were unfinished drafts, one was marked for deletion, and
 * two were flagged by iFixit as improper. Rather more than half had no picture
 * at all, which makes a card look broken. So we take a page of recent guides
 * and keep the ones that are actually finished, illustrated and in English.
 *
 * GUIDE_IMPROPER_ACTION is the flag that matters most: iFixit uses it for
 * guides that describe something unsafe or wrong, and a repair cafe is the last
 * place that should be recommending one.
 */

/** Flags that mean a guide is not fit to put in front of a visitor. */
const REJECT_FLAGS = new Set([
  'GUIDE_IN_PROGRESS',      // an unfinished draft
  'GUIDE_DELETE',           // on its way out
  'GUIDE_IMPROPER_ACTION',  // iFixit says this describes something wrong
  'GUIDE_INCORRECT_TOOLS',  // known to call for the wrong tools
  'GUIDE_PREREQ_ONLY',      // a fragment of another guide, not a guide
]);

/** How many to look through. One page has reliably yielded well over nine. */
const RECENT_SCAN = 50;

function isShowable(raw: Record<string, unknown>): boolean {
  const flags = Array.isArray(raw.flags) ? (raw.flags as string[]) : [];
  if (flags.some((f) => REJECT_FLAGS.has(f))) return false;
  if (raw.public === false) return false;
  // A card with no picture is a grey box, and nine of them look like a fault.
  if (!raw.image && !raw.thumbnail) return false;
  // Only guides in the language the rest of the page is written in.
  if ((raw.locale ?? 'en') !== 'en') return false;
  const title = typeof raw.title === 'string' ? raw.title : '';
  if (title.trim().length < 8) return false;
  return true;
}

/**
 * The most recently updated guides worth showing, newest first.
 * Cached like everything else here, so the page costs one upstream call a day
 * however many people visit it.
 */
export async function recentGuides(limit = 9): Promise<GuideSummary[]> {
  const wanted = Math.max(1, Math.min(24, limit));
  const key = `recent:${wanted}`;
  const hit = await readCache(key);
  if (hit) return hit as GuideSummary[];

  const raw = await callApi<unknown>(`/guides?limit=${RECENT_SCAN}&order=DESC`);
  if (!Array.isArray(raw)) return [];

  const guides: GuideSummary[] = [];
  for (const row of raw as Array<Record<string, unknown>>) {
    if (!isShowable(row)) continue;
    const guide = toSummary(row);
    if (guide) guides.push(guide);
    if (guides.length >= wanted) break;
  }

  await writeCache(key, guides);
  return guides;
}
