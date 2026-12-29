import { createFileRoute } from '@tanstack/react-router';
import { ForgotPasswordPage } from '@/features/auth/SignInPage';
import { sanitizeRedirect } from '@/features/auth/authSession';

export const Route = createFileRoute('/forgot-password')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: sanitizeRedirect(search.redirect, '/app'),
  }),
  component: () => {
    const { redirect: target } = Route.useSearch();
    return <ForgotPasswordPage redirect={target} />;
  },
});
