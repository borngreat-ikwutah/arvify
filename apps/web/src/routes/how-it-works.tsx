import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/how-it-works')({
  ssr: false,
  head: () => landingHead('How it works · Arvify by Feghe', 'Write, convert, test, and share AI workflows across Make, n8n, Zapier, and Dify — without sharing your keys.'),
  component: () => <LandingPage currentPath="/how-it-works" />,
});
