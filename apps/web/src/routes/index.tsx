import { createFileRoute, redirect } from '@tanstack/react-router';

// `/` redirects to the canonical waitlist URL (see routes/waitlist.tsx).
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: '/waitlist', statusCode: 301 });
  },
  component: () => null,
});
