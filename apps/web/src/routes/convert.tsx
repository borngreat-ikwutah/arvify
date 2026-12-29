import { createFileRoute } from '@tanstack/react-router';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/convert')({
  ssr: false,
  component: () => <LandingPage currentPath="/convert" />,
});
