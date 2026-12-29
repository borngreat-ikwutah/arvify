/** Shared route-head metadata for landing and auth pages. */

export const SITE_URL = 'https://arvify.space';
export const WAITLIST_URL = `${SITE_URL}/waitlist`;
export const OG_IMAGE_URL = `${SITE_URL}/og-image.jpg`;

export interface LandingHeadOptions {
  /** Indexable pages (currently only the waitlist). Default: noindex. */
  index?: boolean;
  /** Absolute canonical URL; also used as og:url. */
  canonical?: string;
  /** Absolute og:image / twitter:image URL. */
  image?: string;
}

/**
 * Route-head metadata. Pages are noindexed by default so only the
 * waitlist is discoverable; pass `{ index: true }` to opt in.
 */
export function landingHead(title: string, description: string, options: LandingHeadOptions = {}) {
  const { index = false, canonical, image } = options;
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { name: 'robots', content: index ? 'index, follow' : 'noindex, nofollow' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: 'Arvify' },
      ...(canonical ? [{ property: 'og:url', content: canonical }] : []),
      ...(image ? [{ property: 'og:image', content: image }] : []),
      { name: 'twitter:card', content: image ? 'summary_large_image' : 'summary_large' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      ...(image ? [{ name: 'twitter:image', content: image }] : []),
    ],
    links: [
      ...(canonical ? [{ rel: 'canonical', href: canonical }] : []),
    ],
  };
}
