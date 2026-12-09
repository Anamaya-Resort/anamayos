import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, SESSION_MAX_AGE_S } from '@/config/sso';
import { renewSession, unsealSession } from '@/lib/session-edge';

/**
 * Route protection based on the SSO session cookie.
 * No Supabase Auth — session is managed via the LightningWorks SSO.
 *
 * This is DEFAULT-DENY: anything not named below needs a session. It used
 * to protect only paths starting with `/dashboard`, which meant any page
 * added at a new top-level path was public by accident. `/smm_tracking`
 * was exactly that, and it served live revenue figures to anyone.
 *
 * API routes are excluded because each one checks the session itself and
 * must answer 401/403 as JSON rather than be redirected to an HTML login.
 */
// /greenair is the guest-facing flight search: public on purpose, no internal data.
// /waiver/<token> is the guest's waiver page, opened from a private link without signing in.
// /embed/room/<id> is the full room diagram shown inside anamaya.com/booking2: free/taken only, no names.
const PUBLIC_PREFIXES = ['/login', '/auth', '/api', '/greenair', '/waiver', '/embed'] as const;

/**
 * Below staff level (guests, retreat leaders, collaborators) the dashboard is
 * closed except for the pages meant for them (Geoff, 2026-Dec-07): the main
 * dashboard shows recent bookings, guests and transactions, and leaders must
 * only ever see their own retreats.
 */
const STAFF_LEVEL = 3;
const LOW_LEVEL_ALLOWED = ['/dashboard/leader', '/dashboard/profile', '/dashboard/book'];
const ROLE_ALLOWED: Record<string, string[]> = {
  visuals_manager: ['/dashboard/images', '/dashboard/galleries', '/dashboard/video'],
  visuals_creative: ['/dashboard/images', '/dashboard/galleries'],
};
function lowLevelHome(roles: string[]): string {
  return roles.includes('retreat_leader') ? '/dashboard/leader' : '/dashboard/profile';
}
function lowLevelMayOpen(pathname: string, roles: string[]): boolean {
  const ok = [...LOW_LEVEL_ALLOWED, ...roles.flatMap((r) => ROLE_ALLOWED[r] ?? [])];
  return ok.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function isPublic(pathname: string): boolean {
  if (pathname === '/') return true;
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function protectRoutes(request: NextRequest) {
  const sessionCookie = request.cookies.get(SESSION_COOKIE)?.value;
  let isAuthenticated = false;

  let accessLevel = 0;
  let roles: string[] = [];
  let renewed: string | null = null;
  if (sessionCookie) {
    const session = await unsealSession(sessionCookie);
    isAuthenticated = !!session;
    if (session) renewed = await renewSession(session);
    accessLevel = session?.accessLevel ?? 0;
    roles = session?.roleSlugs ?? [];
  }

  const { pathname } = request.nextUrl;
  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/auth');

  // Unauthenticated users on anything protected → login, remembering where
  // they were headed so the SSO round trip lands them back on it.
  if (!isAuthenticated && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    if (pathname !== '/') url.searchParams.set('next', pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  // Below staff level: only their own pages inside the dashboard
  if (isAuthenticated && accessLevel < STAFF_LEVEL && (pathname === '/dashboard' || pathname.startsWith('/dashboard/'))
      && !lowLevelMayOpen(pathname, roles)) {
    const url = request.nextUrl.clone();
    url.pathname = lowLevelHome(roles);
    url.search = '';
    return NextResponse.redirect(url);
  }

  // Authenticated users on auth pages → dashboard
  if (isAuthenticated && isAuthRoute && !pathname.startsWith('/auth/callback')) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  // Tell the retreat log which screen or API made a change (set here so a browser can't fake it)
  const headers = new Headers(request.headers);
  headers.set('x-ao-path', pathname.replace(/^\/(waiver|invite|api\/invite)\/[^/]+/, '/$1/…').slice(0, 200));
  const res = NextResponse.next({ request: { headers } });
  // Stay signed in: push the 30-day expiry forward on use (see config/sso.ts).
  if (renewed) {
    res.cookies.set(SESSION_COOKIE, renewed, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: SESSION_MAX_AGE_S, path: '/',
    });
  }
  return res;
}
