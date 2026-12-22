type Settings = {
  secret?: string;
  url?: string;
  serviceKey?: string;
};

function json(body: object, status = 200): Response {
  return Response.json(body, { status });
}

export function sameSecret(given: string, expected: string): boolean {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let difference = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) difference |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return difference === 0;
}

async function rpc(
  name: string,
  args: Record<string, unknown>,
  settings: Settings,
  send: typeof fetch
): Promise<unknown> {
  const { url, serviceKey } = settings;
  if (!url || !serviceKey) throw new Error('Tracker is not configured.');
  const response = await send(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      authorization: `Bearer ${serviceKey}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  if (!response.ok) throw new Error(`Database request failed: ${response.status}`);
  return response.json();
}

export async function handleModeration(
  request: Request,
  action: string,
  settings: Settings,
  send: typeof fetch = fetch
): Promise<Response> {
  const listing = request.method === 'GET' && action === 'pending';
  const approving = request.method === 'POST' && action === 'approve';
  if (!listing && !approving) return json({ error: 'Method not allowed.' }, 405);
  if (!settings.secret) return json({ error: 'Updates are not configured.' }, 503);

  const provided = /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
  if (!sameSecret(provided, settings.secret)) return json({ error: 'Unauthorized.' }, 401);
  if (!settings.url || !settings.serviceKey) return json({ error: 'Tracker is not configured.' }, 503);

  try {
    if (listing) {
      const messages = await rpc('accountability_pending_messages', {}, settings, send);
      if (!Array.isArray(messages)) throw new Error('Pending message query returned an invalid response.');
      return json({ messages });
    }

    let payload: unknown;
    try {
      payload = await request.json();
    } catch (error) {
      if (error instanceof SyntaxError) return json({ error: 'Send valid JSON.' }, 400);
      throw error;
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return json({ error: 'Invalid message id.' }, 400);
    }
    const id = (payload as Record<string, unknown>).id;
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) {
      return json({ error: 'Invalid message id.' }, 400);
    }

    const updated = await rpc('accountability_approve_message', { p_id: id }, settings, send);
    if (!Array.isArray(updated) || updated.length === 0) {
      return json({ error: 'Message is not pending or does not exist.' }, 409);
    }
    return json({ approved: true, id });
  } catch (error) {
    console.error('[accountability] moderation request failed', error);
    return json({ error: 'Message moderation is not available right now.' }, 503);
  }
}
