import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';

/**
 * PUT /api/admin/products — Update a product
 */
export async function PUT(request: Request) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) {
    return Response.json({ error: 'Admin access required' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const id = body.id as string;
  if (!id) return Response.json({ error: 'Missing id' }, { status: 400 });

  const supabase = createServiceClient();
  const update: Record<string, unknown> = {};
  const fields = ['name', 'slug', 'description', 'short_description', 'base_price', 'currency',
    'duration_minutes', 'max_participants', 'is_addon', 'requires_provider',
    'contraindications', 'preparation_notes', 'sort_order', 'is_active', 'images', 'metadata'];

  for (const key of fields) {
    if (key in body) update[key] = body[key];
  }

  // One photo list: a new featured photo (images.url) leads the website media list too.
  if ('images' in update) {
    const { data: cur } = await supabase.from('products').select('images, media').eq('id', id).single();
    const oldUrl = (cur?.images as { url?: string } | null)?.url;
    const newUrl = (update.images as { url?: string } | null)?.url;
    const rest = ((cur?.media as { type: string; url: string }[] | null) ?? []).filter((m) => m.url !== oldUrl && m.url !== newUrl);
    update.media = newUrl ? [{ type: 'image', url: newUrl }, ...rest] : rest;
  }

  const { data, error } = await supabase.from('products').update(update).eq('id', id).select().single();
  if (error) return Response.json({ error: error.message }, { status: 500 });

  // Spa treatments are booked from service_catalog: keep it in step with its product mirror.
  if (data?.service_catalog_id) {
    const svc: Record<string, unknown> = {};
    if ('base_price' in update) svc.price = update.base_price ?? 0;
    if ('duration_minutes' in update && update.duration_minutes != null) svc.duration_minutes = update.duration_minutes;
    if ('description' in update) svc.description = update.description;
    if ('is_active' in update) svc.is_active = update.is_active;
    if ('contraindications' in update) svc.contraindications = update.contraindications;
    if ('preparation_notes' in update) svc.preparation_notes = update.preparation_notes;
    if (Object.keys(svc).length) {
      const { error: sErr } = await supabase.from('service_catalog').update({ ...svc, updated_at: new Date().toISOString() }).eq('id', data.service_catalog_id);
      if (sErr) return Response.json({ error: sErr.message }, { status: 500 });
    }
  }
  return Response.json({ product: data });
}
