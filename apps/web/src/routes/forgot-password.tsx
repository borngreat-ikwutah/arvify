import { createFileRoute } from '@tanstack/react-router';
import { landingHead } from '@/features/landing/routeMeta';
import { ForgotPasswordPage } from '@/features/auth/SignInPage';
import { sanitizeRedirect } from '@/features/auth/authSession';

export const Route = createFileRoute('/forgot-password')({
  ssr: false,
  head: () => landingHead('Forgot password · Arvify by Feghe', 'Reset your Arvify password by email.'),
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: sanitizeRedirect(search.redirect, '/app'),
  }),
  component: () => {
    const { redirect: target } = Route.useSearch();
    return <ForgotPasswordPage redirect={target} />;
  },
});
