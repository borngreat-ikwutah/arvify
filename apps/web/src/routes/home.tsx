import { createFileRoute } from '@tanstack/react-router';
import { LandingPage } from '@/features/landing/LandingPage';
import { landingHead, SITE_URL } from '@/features/landing/routeMeta';

const DESCRIPTION =
  'Create AI workflows in plain English, move them between tools like Make and n8n, and share them safely without sharing your API keys.';

export const Route = createFileRoute('/home')({
  ssr: false,
  head: () =>
    landingHead('Arvify by Feghe — Build, Convert & Share AI Workflows Safely', DESCRIPTION, {
      canonical: `${SITE_URL}/home`,
    }),
  component: () => <LandingPage currentPath="/" />,
});
