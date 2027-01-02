import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/faq')({
  ssr: false,
  head: () => landingHead('FAQ · Arvify by Feghe', 'Answers about pricing, supported tools, secret safety, and getting started with Arvify.'),
  component: () => <LandingPage currentPath="/faq" />,
});
