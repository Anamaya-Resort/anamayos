/**
 * Dropbox originals, fetched on demand by the web app.
 *
 * The library only stores a 1280px preview; the full-size file stays in
 * the shared Dropbox folder it was scanned from. The app key and refresh
 * token live in the service-role-only `video_secrets` table (the same
 * credential the scan worker uses), so no redeploy is needed to rotate it.
 */
import { createServiceClient } from '@/lib/supabase/server';

let cached: { token: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now()) return cached.token;
  const sb = createServiceClient();
  const { data } = await sb
    .from('video_secrets')
    .select('key, value')
    .in('key', ['dropbox_app_key', 'dropbox_refresh_token']);
  const get = (k: string) => data?.find((r) => r.key === k)?.value as string | undefined;
  const appKey = get('dropbox_app_key');
  const refresh = get('dropbox_refresh_token');
  if (!appKey || !refresh) throw new Error('Dropbox is not connected');

  const res = await fetch('https://api.dropboxapi.com/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh, client_id: appKey }),
  });
  if (!res.ok) throw new Error(`Dropbox sign-in failed (${res.status})`);
  const j = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new Error('Dropbox sign-in failed');
  cached = { token: j.access_token, expiresAt: Date.now() + ((j.expires_in ?? 14400) - 60) * 1000 };
  return cached.token;
}

/** Dropbox-API-Arg must be ASCII; file names here include accents. */
function asciiJson(v: unknown): string {
  return JSON.stringify(v).replace(/[\u007f-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/** One file from inside a shared folder link, by its path in that folder. */
export async function downloadDropboxFile(sharedLink: string, pathInFolder: string): Promise<ArrayBuffer> {
  const res = await fetch('https://content.dropboxapi.com/2/sharing/get_shared_link_file', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      'Dropbox-API-Arg': asciiJson({ url: sharedLink, path: pathInFolder }),
    },
  });
  if (!res.ok) {
    if (res.status === 409) throw new Error('This file is no longer in the Dropbox folder');
    throw new Error(`Dropbox download failed (${res.status})`);
  }
  return res.arrayBuffer();
}
