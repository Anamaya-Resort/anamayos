import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/server';
import { serverError, validationError } from '@/lib/api-utils';
import { MAX_VIDEO_MB, PHOTO_SIZE } from '../config';

const safeName = (n: string) => n.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60);

const videoSchema = z.object({
  ownerId: z.string().uuid().nullable(),
  name: z.string().min(1).max(200),
  type: z.string().regex(/^video\/[\w.+-]+$/),
  size: z.number().int().positive().max(MAX_VIDEO_MB * 1024 * 1024),
});

/**
 * The upload step of every presentation (call it from an owner's route after its own sign-in check).
 * - multipart { file: image, ownerId? }: crops to 3:2, saves as WebP, returns { url }.
 * - JSON { ownerId, name, type: video/*, size }: returns a one-time upload link { bucket, path, token, url }
 *   so the browser sends the video straight to storage.
 */
export async function handlePresentationUpload(request: Request, opts: { bucket: string; folder: (ownerId: string | null) => string }) {
  const sb = createServiceClient();
  const { bucket, folder } = opts;
  try {
    if ((request.headers.get('content-type') ?? '').includes('application/json')) {
      const parsed = videoSchema.safeParse(await request.json());
      if (!parsed.success) return validationError(parsed.error.issues);
      const ext = parsed.data.type.split('/')[1].replace('quicktime', 'mov');
      const path = `${folder(parsed.data.ownerId)}/${Date.now()}-${safeName(parsed.data.name)}.${ext}`;
      const { data, error } = await sb.storage.from(bucket).createSignedUploadUrl(path);
      if (error) throw new Error(error.message);
      return NextResponse.json({ bucket, path, token: data.token, url: sb.storage.from(bucket).getPublicUrl(path).data.publicUrl });
    }
    const form = await request.formData();
    const file = form.get('file');
    const ownerId = (form.get('ownerId') as string | null) || null;
    if (!(file instanceof File) || !file.type.startsWith('image/')) return NextResponse.json({ error: 'not_image' }, { status: 400 });
    if (file.size > 25 * 1024 * 1024) return NextResponse.json({ error: 'too_big' }, { status: 400 });
    if (ownerId && !z.string().uuid().safeParse(ownerId).success) return NextResponse.json({ error: 'invalid' }, { status: 400 });
    const webp = await sharp(Buffer.from(await file.arrayBuffer())).rotate()
      .resize({ ...PHOTO_SIZE, fit: 'cover', position: sharp.strategy.attention, withoutEnlargement: false })
      .webp({ quality: 82 }).toBuffer();
    const path = `${folder(ownerId)}/${Date.now()}-${safeName(file.name)}.webp`;
    const { error } = await sb.storage.from(bucket).upload(path, webp, { contentType: 'image/webp', upsert: false });
    if (error) throw new Error(error.message);
    return NextResponse.json({ url: sb.storage.from(bucket).getPublicUrl(path).data.publicUrl });
  } catch (e) {
    return serverError(e);
  }
}
