import { createFileRoute } from '@tanstack/react-router';
import { isPlaceholderServerKey, jsonResponse } from '@/server/http.server';

export const Route = createFileRoute('/api/integrations/status')({
  server: {
    handlers: {
      GET: async () => {
        const geminiConnected = !isPlaceholderServerKey(process.env.GEMINI_API_KEY);
        return jsonResponse({
          ok: true,
          platforms: {
            n8n: {
              status: 'configured',
              label: 'n8n Automation Cluster',
              notes:
                'Primary execution & workflow JSON sync bridge. Requires instance URL and X-N8N-API-KEY.',
            },
            dify: {
              status: 'configured',
              label: 'Dify AI Platform',
              notes: 'Bidirectional DSL (.yml) sync via Console API and workflow execution via Service API (/v1).',
            },
            make: {
              status: 'available',
              label: 'Make (Integromat)',
              notes: 'Blueprint JSON import supported; live Make API token optional.',
            },
            zapier: {
              status: 'available',
              label: 'Zapier Webhook & Template Bridge',
              notes:
                'Webhook trigger & documentation template metadata (Zapier lacks public Zap JSON export APIs).',
            },
            gemini: {
              status: geminiConnected ? 'connected' : 'available',
              label: 'Google Gemini AI Engine',
              notes: geminiConnected
                ? 'Built-in Arvify AI active (Gemini 3.1 Flash-Lite with Gemini 4 Hydrogen fallback)'
                : 'Built-in AI service unavailable',
            },
          },
        });
      },
    },
  },
});
