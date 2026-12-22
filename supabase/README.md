# Supabase

The database behind the v2 site. **It is a brand new project and the ref has not been
handed over yet.**

Do not point any of this at `bvyerlczpakdlfvybkev`. That project serves the current live
site and `bbb.dev`, it holds 24,574 rows of stream history, and the v2 schema is scheduled
to be removed from it. Fourteen v2 migrations were applied there by mistake;
`supabase/reversal/20260731000000_remove_v2_from_legacy.sql` undoes that and is committed
unrun, because Michael decides when it executes.

## First run

Michael has to create the project first. `docs/new-project.md` is the click by click for
that: what to name it, which region and why, the GitHub and Twitch OAuth apps, the
redirect URL allowlist, and which Netlify deploy contexts each variable is scoped to.

Once the ref exists:

```
supabase link --project-ref <the-new-ref>
supabase db push
```

That is the whole thing. Push the entire chain, baseline included.

**Do not run `supabase migration repair`.** The old instructions said to, because the
baseline used to be a copy of a schema that already existed on production. It is not that
any more. It is trimmed down to the two legacy tables v2 genuinely reads, `streamEvents`
and `streamUsers`, and it has to actually run. Marking it applied without executing it
leaves those tables missing and every badge migration lands on top of nothing.

Everything else from the legacy schema was deliberately left out. An empty `shorturls` in
the new project is a live trap: repoint the redirect function at it and 1,627 short links
404 with no error anywhere, because the table exists and is simply empty. The full list of
what stayed behind, and why, is in the header of `20260101000000_baseline.sql`.

Both tables arrive empty. Michael loads them. `docs/backfill.md` is the spec.

## What is here

| Migration | What it does |
|---|---|
| `20260101000000_baseline` | `streamEvents` and `streamUsers` only. The rest of the legacy schema stays in the old project |
| `20260710000000_v2_schema` | Profiles, bans, disasters, comments, likes, reports, badges, notification preferences |
| `20260710000100_v2_rls` | Row level security. Deny by default, reads added back one at a time |
| `20260710000200_v2_seed` | Reserved handles, and a starting set of badges and thresholds |
| `20260710000300_v2_security_fixups` | Closes two advisor errors and takes the trigger functions off the RPC surface |
| `20260710000400_badge_tiers` | Badge families and tiers, so a shelf can show "Front Row III" and a locked IV |
| `20260710000500_streams_watched` | `streams_watched` and `twitch_first_seen`, the two numbers a profile cannot get from PostgREST |
| `20260710000600_comment_cascade_fix` | Stops one account deletion hard deleting other people's replies |
| `20260710000700_comment_bodies_and_likes` | Comment HTML rendered on write, and likes widened to cover comments |
| `20260710000800_report_rate_limit_hash` | Hashes the reporter token so a report cannot be traced back to a browser |
| `20260710000900_badge_thresholds_real_history` | Rescales every tier against the measured distribution, adds Cheerer |
| `20260710001000_badge_engine` | `badge_counts`, `grant_badges`, `badge_progress`, `backfill_badges` and the triggers |
| `20260710001100_badge_backfill_indexes` | `lower(login)` indexes. Turns the sweep from a sequential scan into milliseconds |
| `20260710001200_badge_backfill_schedule` | Nightly `pg_cron` sweep at 01:30 UTC |
| `20260710001300_video_transcripts` | Transcripts and chapters, read at build time |
| `20260801000000_featured` | `disasters.featured_at`, its index, and the trigger that grants the Featured badge |
| `20260806000000_notifications` | Legacy email queue, atomic claims, notification triggers, and unsubscribe RPC. The website no longer drains or sends these messages |
| `20260811000000_accountability_digest` | Private daily accountability digest query |

`supabase/reversal/` is not part of the chain and `db push` never sees it. That is
deliberate: a file that drops the whole v2 schema must not be able to run against the new
project by accident.

`supabase/deferred/` is not part of the chain. It is reserved for complete migrations that
are intentionally held from production. The disaster and notification schema remains in
the applied chain for existing database records and migration history, but the website no
longer reads or writes those features. Database notification triggers may still add rows
to `email_outbox`; there is no site function or endpoint to deliver or unsubscribe from
those messages.

`pnpm check:migrations` proves the chain is self contained, which matters now that the
baseline no longer carries the rest of the legacy schema.

## Regenerating types

`pnpm types` rewrites `src/lib/supabase/database.types.ts` from the live schema. It needs
`SUPABASE_PROJECT_REF` set and refuses to run against the legacy ref. Run it after every
migration and commit the result, so CI and a fresh clone never need a Supabase login.
`pnpm check` is what catches you if you forget.

## How writes work

Like writes, comment reads and share-intent writes go through Supabase Edge Functions, not
Netlify runtime routes or direct database calls from the browser. The site is a static Astro
build; the browser calls these public functions with the anon key where headers are
available, while the functions use Supabase's injected secret key.

That is a deliberate posture rather than an unfinished one. A like needs its IP hashed
with a secret the browser must never hold, and both likes and share intents are rate
limited. Those checks live in the functions, not in a browser that can be changed by the
person asking it to write.

So the policies in `20260710000100_v2_rls` are read only, with exactly two exceptions,
both called out in the file: a person editing their own profile, and a person changing
their own notification preferences. The latter is retained with the legacy notification
schema but is no longer used by the website.

## Environment

The static build and Edge Functions need these. Never commit them.

| Name | Where | Why |
|---|---|---|
| `PUBLIC_SUPABASE_URL` | Netlify, local `.env` | Browser calls and static build |
| `PUBLIC_SUPABASE_ANON_KEY` | Netlify, local `.env` | Client reads |
| `SUPABASE_SERVICE_ROLE_KEY` | Netlify build only, never `PUBLIC_` | Build-time reads; never reaches the browser |
| `LIKE_IP_SECRET` | Supabase Edge Function secrets | HMAC key for `likes.ip_hash` and share rate limits |
| `SUPABASE_AUTH_GITHUB_CLIENT_ID` / `_SECRET` | Supabase dashboard | Sign in |
| `SUPABASE_AUTH_DISCORD_CLIENT_ID` / `_SECRET` | Supabase dashboard | Sign in |
| `SUPABASE_AUTH_TWITCH_CLIENT_ID` / `_SECRET` | Supabase dashboard | Sign in, and the badge shelf link |

`LIKE_IP_SECRET` is rotatable. Rotating it does not lose any likes, it just means the
people who already liked something could like it once more. That is the intended
tradeoff: the column is a dedupe token with a shelf life, not a stored IP address.

Deploy the public functions after setting `LIKE_IP_SECRET` in Supabase:

```sh
supabase secrets set LIKE_IP_SECRET=<long-random-value> --project-ref <ref>
supabase functions deploy like --project-ref <ref>
supabase functions deploy comments --project-ref <ref>
supabase functions deploy share --project-ref <ref>
```

For local functions, put `LIKE_IP_SECRET=<long-random-value>` in the ignored file
`supabase/functions/.env`. The function code reads Supabase's injected
`SUPABASE_SECRET_KEYS` map for its database service key; do not create a custom secret
whose name starts with `SUPABASE_`.

## Accountability tracker

The tracker stores one row per date in `accountability_entries`. You can backfill a date
or update any combination of prayer, steps, and weight. Missing fields are left alone;
send `null` to clear one. Future dates use the `America/Chicago` calendar and are rejected.
Exact weights and other recorded values are public.

After provisioning the new v2 project and applying the migration chain, configure a
dedicated high-entropy `ACCOUNTABILITY_UPDATE_SECRET` and `LIKE_IP_SECRET` as Edge Function
secrets. With Supabase CLI v3, deploy only the function with
`npx supabase@latest functions deploy accountability --remote=<ref> --no-verify-jwt --use-api`.
The `--use-api` option bundles it without local Docker. This command does not apply
database migrations. Keep the v2 migration chain away from the legacy project.
The update secret also authorizes the terminal moderation commands below. Keep it out of
browser code, source control, and shell history. Rotate it by replacing the Supabase secret
and the value in your local secret manager.

For example, with the update secret already in an environment variable:

```powershell
$headers = @{ Authorization = "Bearer $env:ACCOUNTABILITY_UPDATE_SECRET"; apikey = $env:PUBLIC_SUPABASE_ANON_KEY; 'Content-Type' = 'application/json' }
$body = @{ date = '2026-12-20'; prayer_completed = $true; steps = 10240; weight_lbs = 194.2 } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$env:PUBLIC_SUPABASE_URL/functions/v1/accountability?action=update" -Headers $headers -Body $body
```

Visitors can cheer the current Chicago date. The browser token and IP-based rate limits
make casual repetition harder, but cannot prove one cheer per person. Messages are stored
as plain text in `accountability_messages` with status `pending`. In the Supabase
dashboard, you can still review each message and change its status to `approved` or
`rejected`, or delete it. The PowerShell profile can also list pending messages with
`accountability-messages` and approve one with
`accountability-messages -ApproveId <id>`. Approval only changes a message that is still
pending. Only approved messages and their counts are public. Clearing a day's metrics does
not delete its cheers or messages. A day with a public cheer or approved message stays
visible even without metrics.

After the new project exists and its migration has been applied, run `pnpm types` against
that project to regenerate the database types. No project has been linked or changed by
this repository update.

### Daily accountability email

The digest covers activity received during the previous Chicago calendar day, including
messages on older entries and messages of every moderation status. Messages stay private
until approved. Cheers count the rows still present when the digest runs, not verified
people: visitors can remove a cheer and browser tokens are not identities. If there are no
cheers or messages, no email is sent.

After applying the migration to the **new** project, set these Edge Function secrets:
`ACCOUNTABILITY_DIGEST_SECRET` (a dedicated long random value), `RESEND_API_KEY`,
`ACCOUNTABILITY_DIGEST_FROM` (a sender on your verified Resend domain), and
`ACCOUNTABILITY_DIGEST_TO` (your email address). Keep the values out of source control
and shell history. Deploy the function with:

```sh
npx supabase@latest functions deploy accountability-digest --remote=<ref> --no-verify-jwt --use-api
```

In the new project's SQL editor, enable `pg_net` and store the project URL and the same
digest secret in Vault. Replace the placeholders securely and run this once. The secret in
Vault must match the Edge Function secret. While a request is queued, database roles
that can log in can read its headers in `net.http_request_queue`. Use a dedicated secret,
not a service role key, and restrict database access.

```sql
create extension if not exists pg_net with schema extensions;
select vault.create_secret('<project URL, for example https://your-ref.supabase.co>', 'accountability_digest_url');
select vault.create_secret('<digest secret>', 'accountability_digest_secret');
```

Then schedule the calls in the SQL editor:

```sql
select cron.schedule(
  'accountability-daily-digest',
  '0 14,15,16 * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'accountability_digest_url')
        || '/functions/v1/accountability-digest',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'accountability_digest_secret')
      ),
      body := '{}'::jsonb
    );
  $$
);
```

The first call is at 8 a.m. Central in winter and 9 a.m. in summer. The next two calls
retry failures; Resend's 24-hour idempotency key prevents duplicate delivery for the same
date. If the digest content changes between attempts, Resend can reject the retry rather
than send a different email with the same key. Check Edge Function logs and
`net._http_response` for failures. A missed day is not automatically replayed after the
next Chicago midnight. To stop the schedule, run
`select cron.unschedule('accountability-daily-digest');`. Rotate the digest secret in
both Vault and the Edge Function together.

## Things worth knowing

**Disaster tables and notification database objects are retained but dormant from the
website's perspective.** They remain in the migration chain; no site routes, scheduled
functions, or email delivery code use them.

**Comments are keyed by collection id, never by URL.** A URL contains a topic, topics are
a judgement recorded in `src/config/taxonomy.json`, and that judgement will get revised.
The conversation has to survive that.

**Twitch is matched on user id, not login.** `streamEvents.login` is a Twitch login and
logins change. Matching by name would silently drop exactly the long time community
members the badge backfill exists to reward, and it would show up as an empty shelf
rather than as an error. The id is captured at link time into `profiles.twitch_user_id`.

**The badge names and thresholds are a proposal.** They live in `badges` and
`badge_rules` rather than in code so tuning one is an edit in Studio, not a deploy. They
need signing off before launch.

**Moderation happens in Studio.** Decision 7. There is no admin UI in v1, which is why
`disasters.status`, `comments.status` and `reports.status` are plain text columns with
readable values rather than integers or enums. Disaster moderation is no longer exposed
by the website.
