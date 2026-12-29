import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { WaitlistPage } from '@/features/waitlist/WaitlistPage';

export const Route = createFileRoute('/waitlist')({
  ssr: false,
  head: () =>
    landingHead(
      'Join the waitlist · Arvify',
      'Join the waitlist for first access to Arvify — convert workflows between Make, n8n, Zapier, and Dify, and share them without sharing your keys.',
    ),
  component: WaitlistPage,
});
