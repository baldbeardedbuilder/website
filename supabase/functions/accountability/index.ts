import { serviceConfigured, serviceKey } from '../_shared/client.ts';
import { empty, json, preflight } from '../_shared/http.ts';
import { clientIp, hashIp, isBrowserToken } from '../_shared/request.ts';
import { isCalendarDate, validateUpdate } from '../../../src/lib/accountability.ts';
import { handleModeration, sameSecret } from './moderation.ts';

async function rpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = serviceKey();
  if (!url || !key) throw new Error('Service is not configured.');
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify(args)
  });
  if (!response.ok) {
    const error = await response.json();
    if (error.code === 'P0001') throw new RangeError('Rate limit reached.');
    if (error.code === '22023') throw new TypeError('Invalid request.');
    throw new Error(`Database request failed: ${error.code ?? response.status}`);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return preflight();
  if (!serviceConfigured()) return json({ error: 'Tracker is not configured.' }, 503);
  const url = new URL(request.url);
  const action = url.searchParams.get('action');
  try {
    if (
      (request.method === 'GET' && action === 'pending') ||
      (request.method === 'POST' && action === 'approve')
    ) {
      return handleModeration(request, action, {
        secret: Deno.env.get('ACCOUNTABILITY_UPDATE_SECRET'),
        url: Deno.env.get('SUPABASE_URL'),
        serviceKey: serviceKey()
      });
    }
    if (request.method === 'GET' && action === 'feed') {
      const offset = Number(url.searchParams.get('offset') ?? '0');
      if (!Number.isSafeInteger(offset) || offset < 0) return json({ error: 'Invalid offset.' }, 400);
      return json(await rpc('accountability_feed', { p_offset: offset, p_limit: 100 }));
    }
    if (request.method === 'GET' && action === 'messages') {
      const date = url.searchParams.get('date');
      if (!isCalendarDate(date)) return json({ error: 'Invalid date.' }, 400);
      return json(await rpc('accountability_approved_messages', { p_date: date }));
    }
    if (request.method !== 'POST') return empty(405);
    if (action === 'update') {
      const secret = Deno.env.get('ACCOUNTABILITY_UPDATE_SECRET');
      if (!secret) return json({ error: 'Updates are not configured.' }, 503);
      const provided = /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? '';
      if (!sameSecret(provided, secret)) return json({ error: 'Unauthorized.' }, 401);
      const payload = await request.json();
      const error = validateUpdate(payload);
      if (error) return json({ error }, 400);
      const { date, ...update } = payload;
      await rpc('accountability_update', { p_date: date, p_update: update });
      return json({ date, updated: true });
    }
    const payload = await request.json();
    if (!payload || typeof payload !== 'object' || !isBrowserToken(payload.token)) return json({ error: 'Invalid request.' }, 400);
    if (!Deno.env.get('LIKE_IP_SECRET')) return json({ error: 'Interactions are not configured.' }, 503);
    const ip = await hashIp(clientIp(request));
    if (action === 'cheer' || action === 'state') {
      return json(await rpc('accountability_cheer', { p_token: payload.token, p_ip_hash: ip, p_toggle: action === 'cheer' }));
    }
    if (action === 'message') {
      if (!isCalendarDate(payload.date) || typeof payload.name !== 'string' || typeof payload.body !== 'string' ||
          !payload.name.trim() || payload.name.length > 60 || !payload.body.trim() || payload.body.length > 500) {
        return json({ error: 'Enter a name and message.' }, 400);
      }
      await rpc('accountability_send_message', {
        p_date: payload.date, p_token: payload.token, p_ip_hash: ip, p_name: payload.name, p_body: payload.body
      });
      return json({ pending: true });
    }
    return json({ error: 'Unknown action.' }, 400);
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: 'Send valid JSON.' }, 400);
    if (error instanceof RangeError) return json({ error: 'Too many requests. Try again later.' }, 429);
    if (error instanceof TypeError && error.message === 'Invalid request.') return json({ error: 'Invalid request.' }, 400);
    console.error('[accountability] request failed', error);
    return json({ error: 'Tracker is not available right now.' }, 503);
  }
});
