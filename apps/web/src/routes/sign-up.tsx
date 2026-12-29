import { createFileRoute, redirect } from '@tanstack/react-router';
import { SignUpPage } from '@/features/auth/SignInPage';
import { getCurrentUserOnce, sanitizeRedirect } from '@/features/auth/authSession';

export const Route = createFileRoute('/sign-up')({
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
    return <SignUpPage redirect={target} />;
  },
});
