import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/marketplace')({
  ssr: false,
  head: () => landingHead('Marketplace · Arvify by Feghe', 'Browse shared starter workflows you can fork straight into your private Autoship.'),
  component: () => <LandingPage currentPath="/marketplace" />,
});
