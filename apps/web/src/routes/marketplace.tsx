import { createFileRoute } from '@tanstack/react-router';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/marketplace')({
  ssr: false,
  component: () => <LandingPage currentPath="/marketplace" />,
});
