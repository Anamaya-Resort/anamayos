/** CORS for the public booking API: only anamaya.com, with cookies (for the signed-in prefill). */
import { BOOKING_ORIGINS } from '@/config/booking';

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  if (!BOOKING_ORIGINS.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

export const preflight = (req: Request) => new Response(null, { status: 204, headers: corsHeaders(req) });
