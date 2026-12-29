import { createFileRoute } from '@tanstack/react-router';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/how-it-works')({
  ssr: false,
  component: () => <LandingPage currentPath="/how-it-works" />,
});
