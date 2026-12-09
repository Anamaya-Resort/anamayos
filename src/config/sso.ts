/**
 * LightningWorks SSO configuration.
 * All values come from environment variables — nothing hardcoded.
 */

export function getSSOConfig() {
  const baseUrl = process.env.NEXT_PUBLIC_SSO_URL ?? 'https://sso.lightningworks.io';
  const appSlug = process.env.NEXT_PUBLIC_SSO_APP_SLUG ?? 'anamayos';

  return { baseUrl, appSlug };
}

/** Build the SSO login redirect URL */
export function getSSOLoginUrl(callbackUrl: string): string {
  const { baseUrl, appSlug } = getSSOConfig();
  const params = new URLSearchParams({
    app: appSlug,
    redirect: callbackUrl,
  });
  return `${baseUrl}/login?${params.toString()}`;
}

/** SSO verify endpoint */
export function getSSOVerifyUrl(): string {
  const { baseUrl } = getSSOConfig();
  return `${baseUrl}/api/verify`;
}

/** Session cookie name */
export const SESSION_COOKIE = 'ao_session';

/**
 * Session duration: 30 days, renewed on every visit (middleware), so anyone
 * who uses AO at least monthly is never asked to sign in again on that
 * browser (Geoff, 2026-Dec-08). Capped at SESSION_HARD_CAP_MS from the real
 * sign-in so roles and access level get refreshed from the database.
 */
export const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Session duration in seconds (for cookie maxAge) */
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;

/** Renew the cookie at most this often (avoids a Set-Cookie on every request). */
export const SESSION_RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

/** A session can be renewed for at most this long after the actual sign-in. */
export const SESSION_HARD_CAP_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * Validates a post-login destination. Only a same-site absolute path is
 * allowed: anything protocol-relative (`//evil.com`), backslash-tricked
 * (`/\evil.com`) or absolute (`https://…`) is rejected, so the `next`
 * parameter can never be used to bounce someone off the app.
 */
export function safeNext(value: string | null | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith('/')) return null;
  if (value.startsWith('//') || value.startsWith('/\\')) return null;
  return value;
}
