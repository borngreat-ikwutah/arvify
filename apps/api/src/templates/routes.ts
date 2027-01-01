import { Hono } from 'hono';
import { redactContent, scanContent } from '../shared/scanner';
import { getCaller } from '../auth';
import { clientIp, isRateLimited, jsonResponse } from '../shared/http';

export function createTemplateRoutes() {
  const app = new Hono();
  app.post('/sanitize', async (c) => {
    const request = c.req.raw;
    try {
      const caller = await getCaller(request);
      const rateKey = caller?.uid || clientIp(request);
      if (isRateLimited(rateKey)) {
        return jsonResponse(
          { ok: false, error: 'Rate limit exceeded: max 10 requests per minute.' },
          429,
        );
      }

      const body: Record<string, unknown> = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const rawInput = body.content !== undefined ? body.content : body.workflow;
      const filePath = typeof body.filePath === 'string' ? body.filePath : undefined;

      if (rawInput === undefined || rawInput === null || rawInput === '') {
        return jsonResponse(
          { ok: false, error: 'Workflow or content payload is required.' },
          400,
        );
      }

      const rawString =
        typeof rawInput === 'string' ? rawInput : JSON.stringify(rawInput, null, 2);
      const findings = scanContent(rawString, filePath);
      const { content: sanitized, redactions } = redactContent(rawString);

      let sanitizedWorkflow: unknown;
      if (body.workflow !== undefined && typeof body.workflow === 'object') {
        try {
          sanitizedWorkflow = JSON.parse(sanitized);
        } catch {
          sanitizedWorkflow = sanitized;
        }
      }

      return jsonResponse({
        ok: true,
        sanitized,
        findings,
        redactions,
        ...(sanitizedWorkflow !== undefined ? { sanitizedWorkflow } : {}),
        redactedCount: redactions,
      });
    } catch (err) {
      return jsonResponse(
        { ok: false, error: `Sanitization error: ${err instanceof Error ? err.message : 'Unknown error'}` },
        500,
      );
    }
  });
  return app;
}
