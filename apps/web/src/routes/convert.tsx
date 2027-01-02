import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { LandingPage } from '@/features/landing/LandingPage';

export const Route = createFileRoute('/convert')({
  ssr: false,
  head: () => landingHead('Convert workflows · Arvify by Feghe', 'Move workflow exports across Make, n8n, Zapier, and Dify in one step, with secrets stripped.'),
  component: () => <LandingPage currentPath="/convert" />,
});
