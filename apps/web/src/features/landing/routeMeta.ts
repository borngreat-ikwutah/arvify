/** Shared route-head metadata for landing and auth pages. */

export const SITE_NAME = 'Arvify by Feghe';
export const SITE_URL = 'https://arvify.space';
export const WAITLIST_URL = `${SITE_URL}/waitlist`;
export const OG_IMAGE_URL = `${SITE_URL}/og-image.jpg`;
export const OG_IMAGE_ALT = 'Arvify by Feghe — Build, Convert & Share AI Workflows Safely';

export interface LandingHeadOptions {
  /** Indexable pages (currently only the waitlist). Default: noindex. */
  index?: boolean;
  /** Absolute canonical URL; also used as og:url. */
  canonical?: string;
  /** Absolute og:image / twitter:image URL. Defaults to the site OG image. */
  image?: string;
  /** Alt text for the OG/Twitter image. Defaults to the page title. */
  imageAlt?: string;
}

/**
 * Route-head metadata. Pages are noindexed by default so only the
 * waitlist is discoverable; pass `{ index: true }` to opt in.
 * Every page gets the full OG/Twitter tag set with the site OG image.
 */
export function landingHead(title: string, description: string, options: LandingHeadOptions = {}) {
  const { index = false, canonical, image = OG_IMAGE_URL, imageAlt = title } = options;
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { name: 'author', content: SITE_NAME },
      { name: 'robots', content: index ? 'index, follow' : 'noindex, nofollow' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_NAME },
      ...(canonical ? [{ property: 'og:url', content: canonical }] : []),
      { property: 'og:image', content: image },
      { property: 'og:image:alt', content: imageAlt },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: image },
      { name: 'twitter:image:alt', content: imageAlt },
    ],
    links: [
      ...(canonical ? [{ rel: 'canonical', href: canonical }] : []),
    ],
  };
}
