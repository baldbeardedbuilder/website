type Digest = {
  date: string;
  cheers: number;
  messages: { date: string; name: string; body: string }[];
};

type Settings = {
  secret?: string;
  url?: string;
  serviceKey?: string;
  resendKey?: string;
  from?: string;
  to?: string;
};

function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let difference = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) difference |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return difference === 0;
}

function isDigest(value: unknown): value is Digest {
  if (!value || typeof value !== 'object') return false;
  const digest = value as Record<string, unknown>;
  return typeof digest.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(digest.date) &&
    typeof digest.cheers === 'number' && Number.isSafeInteger(digest.cheers) && digest.cheers >= 0 &&
    Array.isArray(digest.messages) && digest.messages.every((message: unknown) => {
      if (!message || typeof message !== 'object') return false;
      const item = message as Record<string, unknown>;
      return typeof item.date === 'string' && typeof item.name === 'string' && typeof item.body === 'string';
    });
}

function json(body: object, status = 200): Response {
  return Response.json(body, { status });
}

export async function handleDigest(request: Request, settings: Settings, send: typeof fetch = fetch): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  if (!settings.secret) return json({ error: 'Digest is not configured.' }, 503);
  const provided = /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
  if (!sameSecret(provided, settings.secret)) return json({ error: 'Unauthorized.' }, 401);
  const { url, serviceKey, resendKey, from, to } = settings;
  if (!url || !serviceKey || !resendKey || !from || !to) {
    return json({ error: 'Digest is not configured.' }, 503);
  }

  try {
    const result = await send(`${url}/rest/v1/rpc/accountability_daily_digest`, {
      method: 'POST',
      headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
      body: '{}'
    });
    if (!result.ok) throw new Error(`Digest query failed: ${result.status}`);
    const digest: unknown = await result.json();
    if (!isDigest(digest)) throw new Error('Digest query returned an invalid response.');
    if (digest.cheers === 0 && digest.messages.length === 0) return json({ sent: false, date: digest.date });

    const lines = [
      `Activity for ${digest.date} (America/Chicago)`,
      '',
      `Cheers: ${digest.cheers}`,
      `Messages: ${digest.messages.length}`
    ];
    for (const message of digest.messages) {
      lines.push('', `${message.name} (entry ${message.date}):`, message.body);
    }

    const response = await send('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${resendKey}`,
        'content-type': 'application/json',
        'Idempotency-Key': `accountability-digest/${digest.date}`
      },
      body: JSON.stringify({
        from, to: [to], subject: `Accountability activity for ${digest.date}`, text: lines.join('\n')
      })
    });
    if (!response.ok) throw new Error(`Email delivery failed: ${response.status}`);
    return json({ sent: true, date: digest.date });
  } catch (error) {
    console.error('[accountability-digest] request failed', error);
    return json({ error: 'Digest delivery failed.' }, 503);
  }
}
