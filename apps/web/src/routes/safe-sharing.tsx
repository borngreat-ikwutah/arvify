import { createFileRoute } from '@tanstack/react-router';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/safe-sharing')({
  ssr: false,
  component: () => <LandingPage currentPath="/safe-sharing" />,
});
