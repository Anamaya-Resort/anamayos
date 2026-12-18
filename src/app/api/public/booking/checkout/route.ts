import { NextResponse } from 'next/server';
import { z } from 'zod';
import { loadBookingFeed } from '@/lib/booking2/load';
import { quote, pickChoice, type Party } from '@/lib/booking2/pricing';
import { getSession } from '@/lib/session';
import { bookingCode } from '@/lib/booking2/code';
import { corsHeaders, preflight } from '@/lib/booking2/cors';
import { createWTPaymentLink } from '@/lib/wetravel';
import { planFromCheckout } from '@/modules/payments/server/from-checkout';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import { BOOKING_TYPES, PAYMENTS_ENV, WT_PARTICIPANT_FEES, TEST_PAYMENT_ACCESS, TEST_PAYMENT_MAX } from '@/config/booking';

export const dynamic = 'force-dynamic';

/**
 * POST /api/public/booking/checkout: re-prices the guest's choices from AnamayOS
 * (nothing the browser says about money is trusted), makes the booking code and,
 * only when BOOKING2_PAYMENTS=live, creates the WeTravel payment link.
 * Signed-in staff may instead send testAmount (a few dollars) to make one real,
 * clearly labelled test payment link while payments are still off for guests.
 */
const Body = z.object({
  retreatId: z.uuid(),
  roomId: z.uuid(),
  party: z.enum(['1', '2', '3', 'couple']),
  choice: z.enum(['dorm', 'triple', 'double', 'single']).optional(),
  plan: z.enum(['full', 'deposit', 'parts']),
  type: z.enum(BOOKING_TYPES),
  addons: z.record(z.string().max(60), z.number().int().min(0).max(20)).default({}),
  guest: z.object({
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    email: z.email().max(200),
    gender: z.string().trim().min(1).max(40),
    heardFrom: z.string().trim().min(1).max(120),
    newsletter: z.boolean(),
    acceptTerms: z.literal(true),
  }),
  turnstile: z.string().max(4000).optional(),
  testAmount: z.number().int().min(1).max(TEST_PAYMENT_MAX).optional(),
});

async function humanCheck(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret) return true; // Security check not switched on yet (docs/booking2.md).
  if (!token) return false;
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  }).then((r) => r.json()).catch(() => null) as { success?: boolean } | null;
  return !!res?.success;
}

export async function POST(req: Request) {
  const headers = { ...corsHeaders(req), 'Cache-Control': 'no-store' };
  const ip = getClientKey(req);
  if (!checkRateLimit(`booking2:${ip}`, { limit: 10, windowSeconds: 600 })) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid', issues: parsed.error.issues.map((i) => i.path.join('.')) }, { status: 400, headers });
  const b = parsed.data;
  if (!(await humanCheck(b.turnstile, ip))) return NextResponse.json({ error: 'security_check' }, { status: 403, headers });

  const feed = await loadBookingFeed({ id: b.retreatId });
  if (!feed) return NextResponse.json({ error: 'retreat_not_found' }, { status: 404, headers });
  const room = feed.rooms.find((r) => r.id === b.roomId);
  const option = room ? pickChoice(room.options[b.party as Party], b.choice) : null;
  if (!room || !option) return NextResponse.json({ error: 'room_unavailable' }, { status: 409, headers });
  if (option.womenOnly && /^male$/i.test(b.guest.gender)) return NextResponse.json({ error: 'women_only' }, { status: 409, headers });
  if (!feed.plans.includes(b.plan)) return NextResponse.json({ error: 'plan_unavailable' }, { status: 409, headers });

  const guests = b.party === 'couple' ? 2 : Number(b.party);
  const extras = feed.addons.reduce((sum, a) => sum + a.price * (b.addons[a.slug] ?? 0), 0);
  const q = quote(option.total, extras, feed.retreat.start, b.plan, feed.retreat.depositPct);
  const code = bookingCode({ start: feed.retreat.start, type: b.type, room: room.name, party: b.party as Party, plan: b.plan });
  const summary = { code, room: room.name, category: option.category, guests, quote: q, currency: feed.retreat.currency };

  let test = false;
  if (b.testAmount) {
    const s = await getSession();
    if (!s || (s.accessLevel ?? 0) < TEST_PAYMENT_ACCESS) return NextResponse.json({ error: 'test_not_allowed' }, { status: 403, headers });
    test = true;
  }
  if (!test && process.env[PAYMENTS_ENV] !== 'live') return NextResponse.json({ ...summary, live: false }, { headers });

  try {
    const link = await createWTPaymentLink({
      title: test ? `TEST ONLY $${b.testAmount} · ${code}` : `${feed.retreat.title} · ${room.name} · ${code}`,
      startDate: feed.retreat.start, endDate: feed.retreat.end, currency: feed.retreat.currency,
      tripId: test ? `TEST-${code}` : code, price: test ? b.testAmount! : q.total, participantFees: WT_PARTICIPANT_FEES,
      plan: !test && q.later.length ? { deposit: q.dueNow, installments: q.later.map((l) => ({ price: l.amount, days_before_departure: l.daysBefore })) } : undefined,
    });
    if (!test) {
      await planFromCheckout({
        code, retreatId: b.retreatId, roomId: room.id, roomName: room.name, email: b.guest.email, firstName: b.guest.firstName, lastName: b.guest.lastName,
        currency: feed.retreat.currency, total: q.total, dueNow: q.dueNow, later: q.later, payUrl: link.url, linkUuid: link.uuid,
      });
    }
    return NextResponse.json({
      ...summary, live: true, test, testAmount: test ? b.testAmount : undefined, payUrl: link.url, wtId: test ? link.uuid : undefined,
      // The pay URL itself redirects to WeTravel's embeddable checkout and allows framing
      // (frame-ancestors *), checked on the first test link 2026-Dec-09.
      embedUrl: link.url,
    }, { headers });
  } catch (e) {
    console.error('[booking2] WeTravel payment link failed', e);
    return NextResponse.json({ error: 'payment_unavailable' }, { status: 502, headers });
  }
}

export const OPTIONS = preflight;
