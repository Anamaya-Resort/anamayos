import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';

/**
 * Server-side Supabase client using cookie-based auth.
 * Once types are generated with `supabase gen types`, add the Database generic.
 */
export async function createServerSupabaseClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from Server Component — cookie writes are no-ops there.
          }
        },
      },
    },
  );
}

/**
 * Adds who is signed in (x-ao-actor) and which screen they used (x-ao-source)
 * to every database write, so the retreat log triggers (migration 00095) can
 * record them. Reads are left alone. Outside a signed-in request (cron,
 * imports with no session) nothing is added and the log says "System".
 */
async function auditFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const method = (init?.method ?? 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') return fetch(input, init);
  const extra: Record<string, string> = {};
  try {
    const [{ headers }, { getSession }] = await Promise.all([import('next/headers'), import('@/lib/session')]);
    const [h, session] = await Promise.all([headers(), getSession()]);
    const path = h.get('x-ao-path');
    if (path) extra['x-ao-source'] = path;
    if (session?.personId) extra['x-ao-actor'] = session.personId;
  } catch (err) {
    unstable_rethrow(err);
  }
  if (!Object.keys(extra).length) return fetch(input, init);
  const merged = new Headers(init?.headers);
  for (const [k, v] of Object.entries(extra)) merged.set(k, v);
  return fetch(input, { ...init, headers: merged });
}

/** Service-role client for admin operations. Server-only. */
export function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { global: { fetch: auditFetch } },
  );
}
