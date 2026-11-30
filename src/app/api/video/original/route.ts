import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getActiveOrgId } from '@/lib/get-active-org';
import { canManageVisuals } from '@/modules/video/auth';
import { createServiceClient } from '@/lib/supabase/server';
import { getAccessTokenForConnection } from '@/modules/video/drive/token-refresh';
import { downloadDropboxFile } from '@/modules/video/dropbox';

export const maxDuration = 120;

const BUCKET = 'video-proxies';

/**
 * A download link for the untouched original.
 *
 * Returns JSON `{ url }` rather than the file itself: a Vercel function
 * can't send back more than ~4.5 MB, and most originals are bigger. The
 * file is fetched once from where it lives (Drive or the Dropbox shared
 * folder), kept in storage, and handed out as a short-lived signed link
 * that downloads as an attachment, so the browser never leaves the page.
 */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!canManageVisuals(session)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }
  const orgId = await getActiveOrgId();
  if (!orgId) return NextResponse.json({ error: 'no_org' }, { status: 400 });

  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  const supabase = createServiceClient();
  const { data: asset } = await supabase
    .from('video_assets')
    .select('file_name, drive_file_id, drive_path, source_id, mime_type, original_path, provider')
    .eq('id', id)
    .eq('org_id', orgId)
    .maybeSingle();
  if (!asset) return NextResponse.json({ error: 'not found' }, { status: 404 });

  const fileName = asset.file_name.replace(/["/\\]/g, '');
  const link = async (path: string) => {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(path, 600, { download: fileName });
    if (error || !data) return NextResponse.json({ error: 'could not make a download link' }, { status: 502 });
    return NextResponse.json({ url: data.signedUrl });
  };

  // An enlarged or edited copy has no Drive file; its full size is ours.
  if (asset.original_path) return link(asset.original_path);

  // Already fetched once: hand out the stored copy.
  const ext = fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.')) : '';
  const cachePath = `${orgId}/${id}/original${ext.toLowerCase()}`;
  const { data: cachedCopy } = await supabase.storage
    .from(BUCKET)
    .list(`${orgId}/${id}`, { search: 'original' });
  if (cachedCopy?.some((f) => cachePath.endsWith(f.name))) return link(cachePath);

  const { data: src } = await supabase
    .from('video_drive_sources')
    .select('connection_id, shared_link')
    .eq('id', asset.source_id)
    .single();
  if (!src) return NextResponse.json({ error: 'source missing' }, { status: 404 });

  let bytes: ArrayBuffer;
  try {
    if (asset.provider === 'dropbox') {
      // Scanned from a shared folder link; addressed by path inside it.
      if (!src.shared_link) throw new Error('Dropbox folder link missing');
      bytes = await downloadDropboxFile(src.shared_link, asset.drive_path ?? asset.drive_file_id);
    } else {
      const token = await getAccessTokenForConnection(orgId, src.connection_id);
      const dl = await fetch(
        `https://www.googleapis.com/drive/v3/files/${asset.drive_file_id}?alt=media&supportsAllDrives=true`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!dl.ok) throw new Error(`Drive download failed (${dl.status})`);
      bytes = await dl.arrayBuffer();
    }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 502 });
  }

  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(cachePath, bytes, { contentType: asset.mime_type, upsert: true });
  if (upErr) return NextResponse.json({ error: `could not store the original: ${upErr.message}` }, { status: 502 });
  return link(cachePath);
}
