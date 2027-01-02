import { createFileRoute, redirect } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { SignUpPage } from '@/features/auth/SignInPage';
import { getCurrentUserOnce, sanitizeRedirect } from '@/features/auth/authSession';

export const Route = createFileRoute('/sign-up')({
  ssr: false,
  head: () => landingHead('Create account · Arvify by Feghe', 'Create an Arvify account and start with 50 free credits. No card required.'),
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
    return <SignUpPage redirect={target} />;
  },
});
