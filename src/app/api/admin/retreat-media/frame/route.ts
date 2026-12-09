import sharp from 'sharp';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';

/**
 * Primary Image (3:2) and Hero Banner (4:1) for a retreat (Geoff, 2026-Dec-09).
 * One row per purpose in retreat_media: source_url = the original upload, url = the framed cut
 * the site uses, crop = how it was framed (see src/components/shared/image-framer.tsx).
 *
 * POST multipart { retreatId, purpose: primary|hero, file }  → new original, replaces the old row
 * PUT  JSON { id, crop }                                      → saves the framing; the server cuts it
 *                                                              out of the original as WebP
 * The cut becomes retreats.feature_image_url (Primary) or retreats.banner_image_url (Hero Banner),
 * which AO and the public API use. The original is kept untouched.
 */
const BUCKET = 'retreat-media';
const MAX_SIZE = 15 * 1024 * 1024;
const ACCEPTED = new Set(['image/webp', 'image/jpeg', 'image/png', 'image/gif']);
const PURPOSES = new Set(['primary', 'hero']);
/** Shape and width of the cut the site uses: Primary Image 3:2, Hero Banner 4:1 */
const OUTPUT: Record<string, { aspect: number; outW: number }> = { primary: { aspect: 1.5, outW: 1800 }, hero: { aspect: 4, outW: 2400 } };

async function staff() {
  const session = await getSession();
  return !!session?.accessLevel && session.accessLevel >= 3;
}

export async function POST(request: Request) {
  if (!(await staff())) return Response.json({ error: 'Unauthorized' }, { status: 403 });
  const form = await request.formData();
  const file = form.get('file') as File | null;
  const retreatId = form.get('retreatId') as string | null;
  const purpose = form.get('purpose') as string | null;
  if (!file || !retreatId || !purpose || !PURPOSES.has(purpose)) return Response.json({ error: 'Missing file, retreatId or purpose' }, { status: 400 });
  if (!ACCEPTED.has(file.type)) return Response.json({ error: 'Accepted types: webp, jpg, png, gif' }, { status: 400 });
  if (file.size > MAX_SIZE) return Response.json({ error: 'File too large (max 15MB)' }, { status: 400 });

  const supabase = createServiceClient();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg';
  const path = `${retreatId}/${purpose}-src-${Date.now()}.${ext}`;
  const up = await supabase.storage.from(BUCKET).upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
  if (up.error) return Response.json({ error: up.error.message }, { status: 500 });
  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  // One picture per purpose: the new upload replaces the old row
  await supabase.from('retreat_media').delete().eq('retreat_id', retreatId).eq('purpose', purpose);
  const { data, error } = await supabase.from('retreat_media')
    .insert({ retreat_id: retreatId, url, source_url: url, purpose, media_type: 'photo', file_size: file.size, sort_order: 0 })
    .select().single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ media: data });
}

export async function PUT(request: Request) {
  if (!(await staff())) return Response.json({ error: 'Unauthorized' }, { status: 403 });
  let body: { id?: unknown; crop?: { x?: unknown; y?: unknown; zoom?: unknown; ia?: unknown } };
  try { body = await request.json(); } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const c = body.crop;
  const nums = c ? [c.x, c.y, c.zoom, c.ia] : [];
  if (typeof body.id !== 'string' || nums.length !== 4 || !nums.every((v) => typeof v === 'number' && Number.isFinite(v))) {
    return Response.json({ error: 'Missing id or crop' }, { status: 400 });
  }
  const crop = { x: Number(c!.x), y: Number(c!.y), zoom: Math.min(5, Math.max(1, Number(c!.zoom))), ia: Number(c!.ia) };

  const supabase = createServiceClient();
  const { data: row } = await supabase.from('retreat_media').select('id, retreat_id, purpose, url, source_url').eq('id', body.id).single();
  if (!row || !PURPOSES.has(row.purpose as string)) return Response.json({ error: 'Not found' }, { status: 404 });
  const source = (row.source_url ?? row.url) as string;

  // Cut the frame out of the original and save it as WebP
  const orig = await fetch(source);
  if (!orig.ok) return Response.json({ error: 'Original not found' }, { status: 502 });
  const base = sharp(Buffer.from(await orig.arrayBuffer())).rotate();
  const upright = await base.toBuffer({ resolveWithObject: true });
  const iw = upright.info.width, ih = upright.info.height;
  const { aspect, outW } = OUTPUT[row.purpose as string];
  const outH = Math.round(outW / aspect);
  const vw0 = Math.min(iw, ih * aspect) / crop.zoom; // visible width in original pixels
  const vh0 = vw0 / aspect;
  const left = Math.round(Math.min(iw - vw0, Math.max(0, crop.x * iw - vw0 / 2)));
  const top = Math.round(Math.min(ih - vh0, Math.max(0, crop.y * ih - vh0 / 2)));
  const webp = await sharp(upright.data)
    .extract({ left, top, width: Math.max(1, Math.min(iw - left, Math.round(vw0))), height: Math.max(1, Math.min(ih - top, Math.round(vh0))) })
    .resize(outW, outH, { fit: 'fill' })
    .webp({ quality: 82 })
    .toBuffer();

  const path = `${row.retreat_id}/${row.purpose}-framed-${Date.now()}.webp`;
  const up = await supabase.storage.from(BUCKET).upload(path, webp, { contentType: 'image/webp', upsert: false });
  if (up.error) return Response.json({ error: up.error.message }, { status: 500 });
  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

  const { data, error } = await supabase.from('retreat_media')
    .update({ url, crop, source_url: source, width: outW, height: outH, file_size: webp.length })
    .eq('id', row.id).select().single();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Drop the previous framed cut (never the original)
  const prev = String(row.url ?? '');
  const marker = `/${BUCKET}/`;
  if (prev.includes('-framed-') && prev.includes(marker)) {
    await supabase.storage.from(BUCKET).remove([prev.slice(prev.indexOf(marker) + marker.length)]);
  }
  await supabase.from('retreats').update(row.purpose === 'primary' ? { feature_image_url: url } : { banner_image_url: url }).eq('id', row.retreat_id);
  return Response.json({ media: data });
}
