import { createFileRoute } from '@tanstack/react-router';
import { jsonResponse } from '@/server/http.server';

export const Route = createFileRoute('/api/health')({
  server: {
    handlers: {
      GET: async () => jsonResponse({ ok: true }),
    },
  },
});
