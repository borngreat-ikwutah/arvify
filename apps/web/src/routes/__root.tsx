import type { ReactNode } from 'react';
import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router';
import '@/index.css';

const SITE_NAME = 'Arvify by Feghe';
const SITE_URL = 'https://arvify.space';
const TITLE = 'Arvify by Feghe — Build, Convert & Share AI Workflows Safely';
const DESCRIPTION =
  'Arvify by Feghe — build AI workflows in plain English, convert between Make, n8n, Zapier and Dify, and share them without exposing your API keys.';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      { name: 'author', content: SITE_NAME },
      { name: 'theme-color', media: '(prefers-color-scheme: light)', content: '#e7ece4' },
      { name: 'theme-color', media: '(prefers-color-scheme: dark)', content: '#08130d' },
      { property: 'og:title', content: TITLE },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:url', content: `${SITE_URL}/waitlist` },
      { property: 'og:image', content: `${SITE_URL}/og-image.jpg` },
      { property: 'og:image:alt', content: TITLE },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:locale', content: 'en_US' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: TITLE },
      { name: 'twitter:description', content: DESCRIPTION },
      { name: 'twitter:image', content: `${SITE_URL}/og-image.jpg` },
      { name: 'twitter:image:alt', content: TITLE },
    ],
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&family=JetBrains+Mono:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
      },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body className="bg-[#faf8f5] dark:bg-[#121712] text-[#191c18] dark:text-[#f0f5ef] antialiased font-sans selection:bg-[#3d523c]/20 selection:text-[#3d523c]">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
