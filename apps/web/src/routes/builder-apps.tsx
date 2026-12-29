import { createFileRoute } from '@tanstack/react-router';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/builder-apps')({
  ssr: false,
  component: () => <LandingPage currentPath="/builder-apps" />,
});
