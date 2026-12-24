import { error, redirect } from '@sveltejs/kit';
import { buildSeo, translate } from '@circularity/shared';
import type { GuideDetail } from '$lib/guides';
import type { PageLoad } from './$types';

/**
 * A guide is fetched on the server so the page can be shared, and so someone
 * on a slow connection at the repair table sees the steps as the page arrives.
 */
export const load: PageLoad = async ({ fetch, params, url, parent }) => {
  const { cafe, locale } = await parent();
  const notFound = () => error(404, translate(locale, 'That repair guide could not be found'));
  if (!/^\d{1,10}$/.test(params.id)) notFound();

  // When we cannot show a guide, because guides are off or iFixit will not
  // answer us, the visitor can still read it on iFixit. A link somebody shared
  // or printed keeps working that way.
  const onIfixit = `https://www.ifixit.com/Guide/-/${params.id}`;
  if (!cafe?.guidesEnabled) redirect(307, onIfixit);
  // v=2: parts and tools carry links now, and a browser may still hold an
  // answer from before.
  const res = await fetch(`/api/public/guides/${params.id}?v=2`);
  if (res.status === 404) notFound();
  if (!res.ok) redirect(307, onIfixit);

  const guide = (await res.json()) as GuideDetail;

  const seo = buildSeo({
    route: 'guides',
    origin: url.origin,
    pathname: url.pathname,
    cafe,
    locale,
  });

  return {
    guide,
    seo: {
      ...seo,
      title: `${guide.title} | ${translate(locale, 'Repair guide')}`,
      description:
        guide.summary ??
        translate(locale, 'Step-by-step guide to {title}, from the iFixit community.', {
          title: guide.title.toLowerCase(),
        }),
      // The guide itself belongs to iFixit. Point search engines at their copy
      // rather than competing with it.
      canonical: guide.url,
      // The guide's opening photograph says far more than a drawn card would.
      ...(guide.image ? { ogImage: guide.image } : {}),
    },
  };
};
