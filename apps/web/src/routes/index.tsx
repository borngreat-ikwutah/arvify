import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { WaitlistPage } from '@/features/waitlist/WaitlistPage';

// Temporary waitlist mode: `/` is the waitlist; the landing lives at /home.
export const Route = createFileRoute('/')({
  ssr: false,
  head: () =>
    landingHead(
      'Join the waitlist · Arvify',
      'Get early access to Arvify Pro. Convert workflows between Make, n8n, Zapier, and Dify, and share them safely.',
    ),
  component: WaitlistPage,
});
