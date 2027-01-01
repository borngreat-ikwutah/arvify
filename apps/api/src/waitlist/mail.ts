export interface MailConfig {
  apiKey: string;
  from: string;
}

export async function sendWaitlistMail(
  config: MailConfig,
  to: string,
  subject: string,
  text: string
): Promise<{ ok: true } | { ok: false; providerStatus: number }> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${config.apiKey}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ from: config.from, to: [to], subject, text }),
    signal: AbortSignal.timeout(15_000)
  });
  if (!res.ok) return { ok: false, providerStatus: res.status };
  return { ok: true };
}
