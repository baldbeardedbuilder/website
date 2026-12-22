import test from 'node:test';
import assert from 'node:assert/strict';
import { handleDigest } from '../supabase/functions/accountability-digest/handler.ts';

const settings = {
  secret: 'scheduler-secret', url: 'https://project.example', serviceKey: 'service-key',
  resendKey: 'resend-key', from: 'Builder <sender@example.com>', to: 'owner@example.com'
};
const request = (secret = settings.secret) => new Request('https://project.example/function', {
  method: 'POST', headers: { authorization: `Bearer ${secret}` }
});

function mockDelivery(digest, emailStatus = 200) {
  const calls = [];
  const send = async (url, options) => {
    calls.push({ url, ...options });
    if (calls.length === 1) return Response.json(digest);
    return Response.json({}, { status: emailStatus });
  };
  return { calls, send };
}

test('rejects unauthorized calls before reading private data', async () => {
  const { calls, send } = mockDelivery({});
  assert.equal((await handleDigest(request('wrong'), settings, send)).status, 401);
  assert.equal(calls.length, 0);
});

test('does not send an email on a quiet day', async () => {
  const { calls, send } = mockDelivery({ date: '2027-01-28', cheers: 0, messages: [] });
  const response = await handleDigest(request(), settings, send);
  assert.deepEqual(await response.json(), { sent: false, date: '2027-01-28' });
  assert.equal(calls.length, 1);
});

test('sends cheers and unmodified message text using a daily idempotency key', async () => {
  const digest = {
    date: '2027-01-28', cheers: 2,
    messages: [{ date: '2027-01-27', name: 'A reader', body: 'Keep going!\n<great work>' }]
  };
  const { calls, send } = mockDelivery(digest);
  const response = await handleDigest(request(), settings, send);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { sent: true, date: digest.date });
  assert.equal(calls[1].headers['Idempotency-Key'], 'accountability-digest/2027-01-28');
  const email = JSON.parse(calls[1].body);
  assert.equal(email.to[0], settings.to);
  assert.match(email.text, /Cheers: 2/);
  assert.match(email.text, /A reader \(entry 2027-01-27\):\nKeep going!\n<great work>/);
  assert.equal(email.html, undefined);
});

test('sends message-only and cheer-only activity', async () => {
  for (const digest of [
    { date: '2027-01-28', cheers: 1, messages: [] },
    { date: '2027-01-28', cheers: 0, messages: [{ date: '2027-01-28', name: 'A', body: 'Hi' }] }
  ]) {
    const { calls, send } = mockDelivery(digest);
    assert.equal((await handleDigest(request(), settings, send)).status, 200);
    assert.equal(calls.length, 2);
  }
});

test('reports provider and malformed database responses as failures', async () => {
  const delivery = mockDelivery({ date: '2027-01-28', cheers: 1, messages: [] }, 500);
  assert.equal((await handleDigest(request(), settings, delivery.send)).status, 503);
  const invalid = mockDelivery({ date: '2027-01-28', cheers: 0, messages: null });
  assert.equal((await handleDigest(request(), settings, invalid.send)).status, 503);
  assert.equal(invalid.calls.length, 1);
});
