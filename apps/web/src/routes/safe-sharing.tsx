import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/safe-sharing')({
  ssr: false,
  head: () => landingHead('Safe sharing & version control · Arvify by Feghe', 'How Arvify scans for secrets before publishing, versions every edit, and keeps keys private.'),
  component: () => <LandingPage currentPath="/safe-sharing" />,
});
