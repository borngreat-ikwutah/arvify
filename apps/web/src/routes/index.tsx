import { createFileRoute } from '@tanstack/react-router';
import { LandingPage } from '@/features/landing/LandingPage';

const DESCRIPTION =
  'Create AI workflows in plain English, move them between tools like Make and n8n, and share them safely without sharing your API keys.';

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({
    meta: [
      { title: 'Arvify — Build, Convert & Share AI Workflows Safely' },
      { name: 'description', content: DESCRIPTION },
      { property: 'og:title', content: 'Arvify — Build, Convert & Share AI Workflows Safely' },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large' },
      { name: 'twitter:title', content: 'Arvify — Build, Convert & Share AI Workflows Safely' },
      { name: 'twitter:description', content: DESCRIPTION },
    ],
  }),
  component: () => <LandingPage currentPath="/" />,
});
