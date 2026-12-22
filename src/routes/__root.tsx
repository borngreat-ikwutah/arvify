import type { ReactNode } from 'react';
import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router';
import '../index.css';

const DESCRIPTION =
  'Arvify — A collaborative engineering platform for AI automation teams to version-control workflows with semantic node-level diffs, manage role-based workspace access, enforce server-side secret scanning before publishing, ground AI agents with repository and team Knowledge Base runbooks, and store credentials in a zero-knowledge vault.';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      { title: 'Arvify — AI Automation Repositories, Agents & Grounded Knowledge' },
      { name: 'description', content: DESCRIPTION },
      { property: 'og:title', content: 'Arvify — AI Automation Repositories, Agents & Grounded Knowledge' },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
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
