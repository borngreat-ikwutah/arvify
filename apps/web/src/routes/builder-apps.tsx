import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/builder-apps')({
  ssr: false,
  head: () => landingHead('Builder apps · Arvify by Feghe', 'Explore Arvify builder connectors and the workflow steps you can assemble in plain English.'),
  component: () => <LandingPage currentPath="/builder-apps" />,
});
