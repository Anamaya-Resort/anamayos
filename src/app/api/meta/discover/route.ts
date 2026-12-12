import { timingSafeEqual } from 'node:crypto';
import { getMetaCredentials, graphGet, GraphError, lastUsage } from '@/lib/meta/graph';
import { createServiceClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * POST /api/meta/discover  { usernames: string[] }  (up to 5)
 *
 * Instagram Business Discovery for the Pizote Press panel's outreach Finder
 * (~/crjn-agent/app/outreach.py, "Instagram name check"): for each guessed
 * username, the public business/creator profile (name, website, followers,
 * posts, and the 12 newest posts' like and comment counts) or null when no such business account exists. Uses Anamaya's
 * Instagram connection, so the token never leaves this app.
 *
 * Protected by a shared key (Authorization: Bearer <key>): env IG_DISCOVER_KEY,
 * else marketing_secrets instagram/discover_key (the panel keeps the same key in
 * its Railway var OUTREACH_IG_KEY). Without either, every request is refused. Meta allows about 200 of these an hour per
 * account, shared with the social sync, so the panel paces itself and stops
 * when `limited` comes back true. Every answer carries `usage`: the share of Meta's limit used (0 to 100).
 */

const USERNAME = /^[A-Za-z0-9._]{1,30}$/;
// The 12 newest posts with their like and comment counts, so the panel can work out typical interactions per post
// (likes are left out by Meta when the account hides them). Still one lookup per username.
const FIELDS = 'username,name,website,biography,followers_count,media_count,'
  + 'media.limit(12){like_count,comments_count,timestamp,media_type}';

interface Found {
  username: string; name?: string; website?: string; biography?: string;
  followers_count?: number; media_count?: number;
  media?: { data?: { like_count?: number; comments_count?: number; timestamp?: string; media_type?: string }[] };
}

async function authorised(request: Request): Promise<boolean> {
  let key = process.env.IG_DISCOVER_KEY;
  if (!key) {
    const { data } = await createServiceClient().from('marketing_secrets').select('secret_value')
      .eq('platform_key', 'instagram').eq('secret_key', 'discover_key').maybeSingle();
    key = (data?.secret_value as string | undefined) ?? undefined;
  }
  const got = request.headers.get('authorization') ?? '';
  if (!key) return false;
  const a = Buffer.from(got), b = Buffer.from(`Bearer ${key}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!(await authorised(request))) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as { usernames?: unknown };
  const names = (Array.isArray(body.usernames) ? body.usernames : [])
    .filter((u): u is string => typeof u === 'string' && USERNAME.test(u))
    .slice(0, 5);
  if (!names.length) return Response.json({ error: 'No usable usernames.' }, { status: 400 });

  const creds = await getMetaCredentials();
  if (!creds?.igUserId) return Response.json({ error: 'Instagram is not connected.' }, { status: 503 });

  const results: Record<string, Found | null> = {};
  for (const u of names) {
    try {
      const d = await graphGet<{ business_discovery?: Found }>(
        creds.igUserId, { fields: `business_discovery.username(${u}){${FIELDS}}` }, creds.accessToken);
      results[u] = d.business_discovery ?? null;
    } catch (e) {
      if (e instanceof GraphError && e.isAuthFailure) {
        return Response.json({ error: 'The Instagram token has expired.', results }, { status: 503 });
      }
      if (e instanceof GraphError && e.isRetryable) {
        return Response.json({ limited: true, results, usage: lastUsage() });
      }
      // Code 110 / "Invalid user id": no business or creator account by that name.
      results[u] = null;
    }
  }
  return Response.json({ results, usage: lastUsage() });
}
