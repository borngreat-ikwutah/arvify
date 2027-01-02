import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/credits')({
  ssr: false,
  head: () => landingHead('Credits & status · Arvify by Feghe', 'How Arvify credits work: 50 free credits, daily refill, and an append-only ledger.'),
  component: () => <LandingPage currentPath="/credits" />,
});
