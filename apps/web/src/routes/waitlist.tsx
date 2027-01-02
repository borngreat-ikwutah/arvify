import { createFileRoute } from '@tanstack/react-router';
import { landingHead, OG_IMAGE_URL, WAITLIST_URL } from '@/features/landing/routeMeta';
import { WaitlistPage } from '@/features/waitlist/WaitlistPage';

const TITLE = 'Join the waitlist · Arvify by Feghe';
const DESCRIPTION =
  'Join the waitlist for first access to Arvify — convert workflows between Make, n8n, Zapier, and Dify, and share them without sharing your keys.';

// The only indexable page: SSR on so crawlers get content + meta without JS.
export const Route = createFileRoute('/waitlist')({
  head: () => ({
    ...landingHead(TITLE, DESCRIPTION, {
      index: true,
      canonical: WAITLIST_URL,
      image: OG_IMAGE_URL,
    }),
    scripts: [
      {
        type: 'application/ld+json',
        children: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage',
              '@id': `${WAITLIST_URL}#webpage`,
              url: WAITLIST_URL,
              name: TITLE,
              description: DESCRIPTION,
              isPartOf: { '@id': 'https://arvify.space/#website' },
            },
            {
              '@type': 'WebSite',
              '@id': 'https://arvify.space/#website',
              url: 'https://arvify.space/',
              name: 'Arvify by Feghe',
              alternateName: 'Arvify',
              description:
                'Convert, test, and share AI workflows across Make, n8n, Zapier, and Dify — without sharing your keys.',
              publisher: { '@id': 'https://arvify.space/#org' },
            },
            {
              '@type': 'Organization',
              '@id': 'https://arvify.space/#org',
              name: 'Arvify by Feghe',
              alternateName: 'Arvify',
              url: 'https://arvify.space/',
              logo: 'https://arvify.space/favicon.svg',
            },
          ],
        }),
      },
    ],
  }),
  component: WaitlistPage,
});
