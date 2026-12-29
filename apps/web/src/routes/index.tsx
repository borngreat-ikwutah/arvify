import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { WaitlistPage } from '@/features/waitlist/WaitlistPage';

// Temporary waitlist mode: `/` is the waitlist; the landing lives at /home.
export const Route = createFileRoute('/')({
  ssr: false,
  head: () =>
    landingHead(
      'Join the waitlist · Arvify',
      'Join the waitlist for first access to Arvify — convert workflows between Make, n8n, Zapier, and Dify, and share them without sharing your keys.',
    ),
  component: WaitlistPage,
});
