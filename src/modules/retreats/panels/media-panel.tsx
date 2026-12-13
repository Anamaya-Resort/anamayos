'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { ImageUploadButtons } from '@/components/shared/image-upload-buttons';
import type { Frame } from '@/components/shared/image-framer';
import { getDictionary } from '@/i18n';
import { useAuth } from '@/modules/auth/auth-provider';
import type { RetreatData } from '../retreat-editor';
import { FramedSlot } from './framed-slot';
import { VideoUrlsField } from './video-urls-field';
import { RetreatSitePreviews } from './retreat-site-previews';
import { PresentationSection } from './presentation-section';
import type { PreviewPhoto } from './site-preview';

interface MediaItem {
  id: string;
  url: string;
  source_url?: string | null;
  crop?: Frame | null;
  purpose: string;
  caption: string | null;
  alt_text: string | null;
  sort_order: number;
}

interface Props {
  retreatId: string;
  /** The editor's form, for the site previews */
  retreat: RetreatData;
  /** Write a retreat field through the editor (keeps its autosave from overwriting it) */
  onFieldChange: (partial: Record<string, unknown>) => void;
}

export function MediaPanel({ retreatId, retreat, onFieldChange }: Props) {
  const { locale } = useAuth();
  const tm = getDictionary(locale).retreatMedia;
  const [primaryLive, setPrimaryLive] = useState<PreviewPhoto | null>(null);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);

  const loadMedia = useCallback(async () => {
    const res = await fetch(`/api/admin/retreat-media?retreatId=${retreatId}`);
    const data = await res.json();
    setMedia(data.media ?? []);
    setLoading(false);
  }, [retreatId]);

  // Data fetch on mount: state is set after the request resolves
  useEffect(() => { loadMedia(); }, [loadMedia]); // eslint-disable-line react-hooks/set-state-in-effect

  const uploadImage = async (file: File, purpose: string) => {
    if (!file.type.startsWith('image/')) return;
    setUploading(purpose);

    // Client-side compress if > 3MB
    let uploadFile = file;
    if (file.size > 3 * 1024 * 1024) {
      try { uploadFile = await compressImage(file, 1400, 0.85); } catch { /* use original */ }
    }

    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('retreatId', retreatId);
    formData.append('purpose', purpose);
    await fetch('/api/admin/retreat-media', { method: 'POST', body: formData });
    await loadMedia();
    setUploading(null);
  };

  const deleteMedia = async (id: string) => {
    await fetch(`/api/admin/retreat-media?id=${id}`, { method: 'DELETE' });
    await loadMedia();
  };

  if (loading) return <div className="py-4 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;

  const primary = media.find((m) => m.purpose === 'primary') ?? null;
  const hero = media.find((m) => m.purpose === 'hero') ?? null;
  const gallery = media.filter((m) => m.purpose === 'gallery').sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="space-y-5">
      <FramedSlot label={tm.primaryImage} aspect={1.5} row={primary} retreatId={retreatId} tm={tm}
        onRow={(r) => { setMedia((m) => [...m.filter((x) => x.purpose !== 'primary'), r]); if (r.crop) onFieldChange({ feature_image_url: r.url }); }}
        onLiveFrame={setPrimaryLive} />
      <FramedSlot label={tm.heroBanner} aspect={4} row={hero} retreatId={retreatId} tm={tm}
        onRow={(r) => { setMedia((m) => [...m.filter((x) => x.purpose !== 'hero'), r]); if (r.crop) onFieldChange({ banner_image_url: r.url }); }} />

      <RetreatSitePreviews retreat={retreat} photo={primaryLive ?? (primary ? { src: primary.source_url ?? primary.url, frame: primary.crop ?? null } : null)} tm={tm} />

      <PresentationSection retreatId={retreatId} value={retreat.presentation} name={String(retreat.name ?? '')} title={tm.presentation}
        onChange={(presentation) => onFieldChange({ presentation })} />

      {/* Gallery */}
      <div>
        <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Gallery</label>
        <p className="text-[10px] text-muted-foreground mb-2">Additional images shown on the retreat detail page.</p>
        <div className="flex flex-wrap gap-3 mb-2">
          {gallery.map((m) => (
            <div key={m.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt={m.alt_text ?? 'Gallery'} className="rounded border h-36 w-48 object-cover" />
              <button onClick={() => deleteMedia(m.id)}
                className="absolute -top-2 -right-2 rounded-full bg-destructive text-white p-0.5 hover:bg-destructive/80">
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
        <ImageUploadButtons onFile={(f) => uploadImage(f, 'gallery')} uploading={uploading === 'gallery'} label="Add Gallery Image" />
      </div>

      <VideoUrlsField urls={(retreat.video_urls as string[] | null) ?? []} tm={tm}
        onChange={(video_urls) => onFieldChange({ video_urls, video_url: video_urls[0] ?? null })} />
    </div>
  );
}

export function compressImage(file: File, maxWidth: number, quality: number): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let w = img.width, h = img.height;
      if (w > maxWidth) { h = Math.round((h * maxWidth) / w); w = maxWidth; }
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('no canvas')); return; }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((blob) => {
        if (!blob) { reject(new Error('no blob')); return; }
        resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
      }, 'image/jpeg', quality);
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
