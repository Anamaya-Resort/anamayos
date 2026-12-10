import { NextResponse } from 'next/server';
import { z } from 'zod';
import { EXPERIENCE_SECTIONS } from '@/modules/experiences';
import { loadExperiences } from '@/modules/experiences/server';

export const dynamic = 'force-dynamic';

/**
 * GET /api/public/experiences?codes=TO-03,AC-02 | ?section=tours | (nothing = all)
 * PUBLIC feed of website experiences (Incidentals items with a code). Public fields only:
 * never costs, suppliers, commissions or internal notes. See docs/experiences.md.
 */
const Q = z.object({
  codes: z.string().max(500).regex(/^[A-Za-z0-9,\- ]*$/).optional(),
  section: z.enum(EXPERIENCE_SECTIONS as [string, ...string[]]).optional(),
});
const cors = { 'Access-Control-Allow-Origin': '*' };

export async function GET(req: Request) {
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const q = Q.safeParse({ codes: sp.codes || undefined, section: sp.section || undefined });
  if (!q.success) return NextResponse.json({ error: 'bad_query' }, { status: 400, headers: cors });
  const experiences = await loadExperiences({
    codes: q.data.codes?.split(','),
    section: q.data.section as Parameters<typeof loadExperiences>[0]['section'],
  });
  return NextResponse.json({ experiences }, { headers: { ...cors, 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET, OPTIONS' } });
}
