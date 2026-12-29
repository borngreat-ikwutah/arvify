import { createFileRoute } from '@tanstack/react-router';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/faq')({
  ssr: false,
  component: () => <LandingPage currentPath="/faq" />,
});
