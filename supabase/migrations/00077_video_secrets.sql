-- ============================================================
-- 00077: Credentials the photo library needs on the server, e.g. the
-- Dropbox app key + refresh token used to fetch a Dropbox original.
-- Service-role only: RLS on with no policies, so the browser can't
-- read it. Values are inserted out of band, never in a migration.
-- ============================================================

CREATE TABLE IF NOT EXISTS video_secrets (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE video_secrets ENABLE ROW LEVEL SECURITY;
