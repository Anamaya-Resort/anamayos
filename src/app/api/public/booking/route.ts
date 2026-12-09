import { NextResponse } from 'next/server';
import { z } from 'zod';
import { loadBookingFeed } from '@/lib/booking2/load';
import { corsHeaders, preflight } from '@/lib/booking2/cors';

export const dynamic = 'force-dynamic';

/**
 * GET /api/public/booking?retreat=<uuid> | ?rg=<Retreat Guru id> | (nothing = next retreat with rates)
 * PUBLIC feed for the anamaya.com booking page (/booking2). No guest data: beds are only free or taken.
 */
const Q = z.object({ retreat: z.uuid().optional(), rg: z.coerce.number().int().positive().optional() });

export async function GET(req: Request) {
  const cors = corsHeaders(req);
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const q = Q.safeParse({ retreat: sp.retreat || undefined, rg: sp.rg || undefined });
  if (!q.success) return NextResponse.json({ error: 'bad_query' }, { status: 400, headers: cors });
  const feed = await loadBookingFeed({ id: q.data.retreat, rg: q.data.rg });
  if (!feed) return NextResponse.json({ error: 'not_found' }, { status: 404, headers: cors });
  return NextResponse.json(feed, { headers: { ...cors, 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
}

export const OPTIONS = preflight;
