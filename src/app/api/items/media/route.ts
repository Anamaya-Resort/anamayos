import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/server';
import { requireDeskStaff } from '@/modules/desk/server';
import { MAX_VIDEO_MB } from '@/modules/experiences';
import { serverError, validationError } from '@/lib/api-utils';

export const runtime = 'nodejs';
export const maxDuration = 30;

// Same bucket and shape as the website card: photos are cropped to 3:2 around the most interesting part.
const BUCKET = 'product-images';
const PHOTO = { width: 1800, height: 1200 };
const safeName = (n: string) => n.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);

const videoSchema = z.object({
  itemId: z.string().uuid().nullable(),
  name: z.string().min(1).max(200),
  type: z.string().regex(/^video\/[\w.+-]+$/),
  size: z.number().int().positive().max(MAX_VIDEO_MB * 1024 * 1024),
});

/**
 * POST /api/items/media (staff)
 * - multipart { file: image, itemId? } : crops to 3:2, saves as webp, returns { url }.
 * - JSON { itemId, name, type: video/*, size } : returns a one-time upload link { path, token, url }
 *   so the browser sends the video straight to storage (too big to pass through here).
 */
export async function POST(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  const sb = createServiceClient();
  const folder = (id: string | null) => `experience/${id ?? 'new'}`;
  try {
    if ((request.headers.get('content-type') ?? '').includes('application/json')) {
      const parsed = videoSchema.safeParse(await request.json());
      if (!parsed.success) return validationError(parsed.error.issues);
      const ext = parsed.data.type.split('/')[1].replace('quicktime', 'mov');
      const path = `${folder(parsed.data.itemId)}/${Date.now()}-${safeName(parsed.data.name)}.${ext}`;
      const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error) throw new Error(error.message);
      return NextResponse.json({ path, token: data.token, url: sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl });
    }
    const form = await request.formData();
    const file = form.get('file');
    const itemId = (form.get('itemId') as string | null) || null;
    if (!(file instanceof File) || !file.type.startsWith('image/')) return NextResponse.json({ error: 'not_image' }, { status: 400 });
    if (file.size > 25 * 1024 * 1024) return NextResponse.json({ error: 'too_big' }, { status: 400 });
    if (itemId && !z.string().uuid().safeParse(itemId).success) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    const webp = await sharp(Buffer.from(await file.arrayBuffer())).rotate()
      .resize({ ...PHOTO, fit: 'cover', position: sharp.strategy.attention, withoutEnlargement: false })
      .webp({ quality: 82 }).toBuffer();
    const path = `${folder(itemId)}/${Date.now()}-${safeName(file.name)}.webp`;
    const { error } = await sb.storage.from(BUCKET).upload(path, webp, { contentType: 'image/webp', upsert: false });
    if (error) throw new Error(error.message);
    return NextResponse.json({ url: sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl });
  } catch (e) {
    return serverError(e);
  }
}
