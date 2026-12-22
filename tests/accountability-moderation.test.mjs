import test from 'node:test';
import assert from 'node:assert/strict';
import { handleModeration } from '../supabase/functions/accountability/moderation.ts';

const settings = {
  secret: 'update-secret',
  url: 'https://project.example',
  serviceKey: 'service-key'
};

function request(method, action, { secret = settings.secret, body } = {}) {
  return new Request(`https://project.example/accountability?action=${action}`, {
    method,
    headers: {
      authorization: `Bearer ${secret}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
}

test('pending messages require the update secret', async () => {
  let calls = 0;
  const response = await handleModeration(
    request('GET', 'pending', { secret: 'wrong' }),
    'pending',
    settings,
    async () => {
      calls++;
      return Response.json([]);
    }
  );

  assert.equal(response.status, 401);
  assert.equal(calls, 0);
});

test('lists pending messages through the service role RPC', async () => {
  const messages = [{ id: 12, date: '2026-12-21', display_name: 'Reader', body: 'Keep going!' }];
  let call;
  const response = await handleModeration(
    request('GET', 'pending'),
    'pending',
    settings,
    async (url, options) => {
      call = { url, ...options };
      return Response.json(messages);
    }
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { messages });
  assert.equal(call.url, 'https://project.example/rest/v1/rpc/accountability_pending_messages');
  assert.equal(call.headers.authorization, 'Bearer service-key');
  assert.equal(call.body, '{}');
});

test('approves a pending message by id', async () => {
  let call;
  const response = await handleModeration(
    request('POST', 'approve', { body: { id: 12 } }),
    'approve',
    settings,
    async (url, options) => {
      call = { url, ...options };
      return Response.json([{ id: 12 }]);
    }
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { approved: true, id: 12 });
  assert.equal(call.url, 'https://project.example/rest/v1/rpc/accountability_approve_message');
  assert.deepEqual(JSON.parse(call.body), { p_id: 12 });
});

test('rejects invalid ids and messages that are no longer pending', async () => {
  let calls = 0;
  const send = async () => {
    calls++;
    return Response.json([]);
  };

  for (const id of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, '12']) {
    const response = await handleModeration(
      request('POST', 'approve', { body: { id } }),
      'approve',
      settings,
      send
    );
    assert.equal(response.status, 400);
  }
  assert.equal(calls, 0);

  const response = await handleModeration(
    request('POST', 'approve', { body: { id: 12 } }),
    'approve',
    settings,
    send
  );
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { error: 'Message is not pending or does not exist.' });
});
