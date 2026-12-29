import { createFileRoute, redirect } from '@tanstack/react-router';
import { SignInPage } from '@/features/auth/SignInPage';
import { getCurrentUserOnce, sanitizeRedirect } from '@/features/auth/authSession';

export const Route = createFileRoute('/sign-in')({
  ssr: false,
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
