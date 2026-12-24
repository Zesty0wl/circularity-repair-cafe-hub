import { redirect } from '@sveltejs/kit';
import { buildSeo } from '@circularity/shared';
import type { PageLoad } from './$types';

/**
 * Searches are made in the browser as somebody types. The recently updated
 * guides are fetched here instead, so the page has something real on it the
 * moment it opens rather than an empty box, and so a crawler sees it too.
 */
export const load: PageLoad = async ({ fetch, url, parent }) => {
  const { cafe, locale } = await parent();
  // Off until an admin adds the cafe's iFixit key. Not a permanent redirect,
  // because they may well add one tomorrow.
  if (!cafe?.guidesEnabled) redirect(307, '/');

  const recent = await fetch('/api/public/guides/recent')
    .then((r) => (r.ok ? r.json() : { guides: [] }))
    .catch(() => ({ guides: [] }));

  const seo = buildSeo({
    route: 'guides',
    origin: url.origin,
    pathname: url.pathname,
    cafe,
    locale,
  });

  return { seo, recent: recent?.guides ?? [] };
};
