'use client';

import { createClient } from '@/lib/supabase/client';
import type { PresentationUploader } from './types';

/**
 * Uploader for any owner whose upload route uses handlePresentationUpload (server/upload.ts).
 * Photos go through the route (cropped to 3:2 WebP there); videos go straight to storage
 * with a one-time link from the route, since they're too big to pass through it.
 */
export function routeUploader(endpoint: string, ownerId: string | null): PresentationUploader {
  return {
    photo: async (file) => {
      const form = new FormData();
      form.append('file', file);
      if (ownerId) form.append('ownerId', ownerId);
      const res = await fetch(endpoint, { method: 'POST', body: form });
      if (!res.ok) throw new Error('upload');
      return ((await res.json()) as { url: string }).url;
    },
    video: async (file) => {
      const res = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerId, name: file.name, type: file.type, size: file.size }),
      });
      if (!res.ok) throw new Error('upload');
      const { bucket, path, token, url } = (await res.json()) as { bucket: string; path: string; token: string; url: string };
      const { error } = await createClient().storage.from(bucket).uploadToSignedUrl(path, token, file, { contentType: file.type });
      if (error) throw new Error('upload');
      return url;
    },
  };
}
