import { sealData, unsealData } from 'iron-session';
import { SESSION_HARD_CAP_MS, SESSION_MAX_AGE_MS, SESSION_MAX_AGE_S, SESSION_RENEW_AFTER_MS } from '@/config/sso';
import type { SessionData } from '@/types/sso';

function getSessionPassword(): string {
  const pw = process.env.SESSION_SECRET;
  if (!pw || pw.length < 32) {
    throw new Error('SESSION_SECRET env var must be at least 32 characters');
  }
  return pw;
}

/** Unseal a session from a raw cookie value (for middleware/edge runtime) */
export async function unsealSession(sealed: string): Promise<SessionData | null> {
  try {
    const session = await unsealData<SessionData>(sealed, {
      password: getSessionPassword(),
      ttl: SESSION_MAX_AGE_S,
    });
    if (!session?.user?.id) return null;
    if (Date.now() > session.expiresAt) return null;
    return session;
  } catch {
    return null;
  }
}

/**
 * Sliding session: returns a freshly sealed cookie value with a new 30-day
 * expiry when the current one is more than a day old, or null when no
 * renewal is due (or the 90-day cap from the real sign-in is reached).
 */
export async function renewSession(session: SessionData): Promise<string | null> {
  const now = Date.now();
  const issuedAt = session.issuedAt ?? session.expiresAt - SESSION_MAX_AGE_MS;
  if (now - issuedAt > SESSION_HARD_CAP_MS) return null;
  if (session.expiresAt - now > SESSION_MAX_AGE_MS - SESSION_RENEW_AFTER_MS) return null;
  try {
    return await sealData({ ...session, issuedAt, expiresAt: now + SESSION_MAX_AGE_MS }, {
      password: getSessionPassword(),
      ttl: SESSION_MAX_AGE_S,
    });
  } catch {
    return null;
  }
}
