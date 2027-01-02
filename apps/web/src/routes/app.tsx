import { createFileRoute } from '@tanstack/react-router';
import App from '@/app';

// The builder app mounts client-side (local storage + api listeners).
export const Route = createFileRoute('/app')({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { section?: string } => ({
    section: typeof search.section === 'string' ? search.section : undefined,
  }),
  head: () => ({ meta: [{ name: 'robots', content: 'noindex, nofollow' }] }),
  component: App,
});
