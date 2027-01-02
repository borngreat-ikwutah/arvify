import { createFileRoute, redirect } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { SignInPage } from '@/features/auth/SignInPage';
import { getCurrentUserOnce, sanitizeRedirect } from '@/features/auth/authSession';

export const Route = createFileRoute('/sign-in')({
  ssr: false,
  head: () => landingHead('Sign in · Arvify by Feghe', 'Sign in to sync your autoships, workflows, and assistants across devices.'),
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: sanitizeRedirect(search.redirect, '/app'),
  }),
  beforeLoad: async ({ search }) => {
    const user = await getCurrentUserOnce();
    if (user) {
      throw redirect({ href: search.redirect });
    }
  },
  component: () => {
    const { redirect: target } = Route.useSearch();
    return <SignInPage redirect={target} />;
  },
});
