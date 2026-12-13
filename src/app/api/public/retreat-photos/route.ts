import { createServiceClient } from '@/lib/supabase/server';
import { parsePresentation } from '@/modules/presentation/media';

export const dynamic = 'force-dynamic';

/**
 * GET /api/public/retreat-photos
 *
 * PUBLIC, read-only: the main picture of every public retreat that hasn't ended more than
 * 2 weeks ago, so site pages (anamaya.com/calendar2) show the Primary Image framed in AO
 * instead of an old snapshot. Only name, dates, booking link and picture; no people data.
 */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET() {
  const from = new Date(Date.now() - 6 * 3600_000 - 14 * 86400_000).toISOString().slice(0, 10);
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('retreats')
    .select('rg_id, name, start_date, end_date, registration_link, feature_image_url, images, presentation')
    .eq('is_public', true)
    .eq('is_active', true)
    .gte('end_date', from)
    .order('start_date', { ascending: true })
    .limit(300);
  if (error) return Response.json({ error: 'unavailable' }, { status: 503, headers: CORS });

  type Row = { rg_id: number | null; name: string; start_date: string; end_date: string | null; registration_link: string | null; feature_image_url: string | null; images: Record<string, { url?: string }> | null; presentation: unknown };
  const retreats = ((data ?? []) as Row[]).map((r) => ({
    id: r.rg_id,
    name: r.name,
    start_date: r.start_date,
    end_date: r.end_date,
    booking_url: r.registration_link,
    // A Primary Image framed in AO (our retreat-media bucket) wins over Retreat Guru's picture
    image: (r.feature_image_url?.includes('/retreat-media/') ? r.feature_image_url : null)
      ?? r.images?.large?.url ?? r.images?.full?.url ?? r.feature_image_url ?? null,
    framed: !!r.feature_image_url?.includes('/retreat-media/'),
    presentation: parsePresentation(r.presentation),
  }));

  return Response.json(
    { generated_at: new Date().toISOString(), retreats },
    { headers: { ...CORS, 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600' } },
  );
}
