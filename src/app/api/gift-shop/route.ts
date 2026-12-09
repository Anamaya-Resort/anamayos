import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireDeskStaff } from '@/modules/desk/server';
import { getGiftShop, saveGiftItem } from '@/modules/gift-shop/server';
import { serverError, validationError } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

const money = z.number().min(0).max(100000).nullable();
const itemSchema = z.object({
  id: z.string().uuid().nullable(),
  name: z.string().trim().min(1).max(200),
  sku: z.string().trim().max(40).nullable().transform((s) => s || null),
  price: money,
  cost: money,
  ownership: z.enum(['house', 'consignment']).nullable(),
  makerId: z.string().uuid().nullable(),
  isActive: z.boolean(),
});

/** GET /api/gift-shop : items, makers and sales history (staff). */
export async function GET() {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  try {
    return NextResponse.json(await getGiftShop());
  } catch (e) {
    return serverError(e);
  }
}

/** POST /api/gift-shop : create or update one item. */
export async function POST(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = itemSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error.issues);
  try {
    return NextResponse.json({ id: await saveGiftItem(parsed.data) });
  } catch (e) {
    if (e instanceof Error && e.message === 'duplicate_sku') return NextResponse.json({ error: 'duplicate_sku' }, { status: 409 });
    return serverError(e);
  }
}
