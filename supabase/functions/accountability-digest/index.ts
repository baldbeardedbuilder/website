import { serviceKey } from '../_shared/client.ts';
import { handleDigest } from './handler.ts';

Deno.serve((request) => handleDigest(request, {
  secret: Deno.env.get('ACCOUNTABILITY_DIGEST_SECRET'),
  url: Deno.env.get('SUPABASE_URL'),
  serviceKey: serviceKey(),
  resendKey: Deno.env.get('RESEND_API_KEY'),
  from: Deno.env.get('ACCOUNTABILITY_DIGEST_FROM'),
  to: Deno.env.get('ACCOUNTABILITY_DIGEST_TO')
}));
