import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireDeskStaff } from '@/modules/desk/server';
import { isSectionSlug } from '@/modules/item-admin';
import { getItemAdmin, saveItem } from '@/modules/item-admin/server';
import { serverError, validationError } from '@/lib/api-utils';
import { commissionSchema, sectionSchema } from './schemas';

export const dynamic = 'force-dynamic';

const money = z.number().min(0).max(100000).nullable();
const text = (max: number) => z.string().trim().max(max).nullable().transform((v) => v || null);
const webSchema = z.object({
  label: text(40), note: text(40), short: text(300), description: text(4000), schedule: text(500),
  includes: text(1000), meetingPoint: text(1000), whatToBring: text(500), priceUnit: text(20),
  media: z.array(z.object({ type: z.enum(['image', 'video', 'youtube']), url: z.url().max(600) })).max(30),
  mediaMode: z.enum(['image', 'slideshow', 'video']),
}).nullable();
const bodySchema = z.object({
  section: sectionSchema,
  item: z.object({
    id: z.string().uuid().nullable(),
    name: z.string().trim().min(1).max(200),
    sku: z.string().trim().max(40).nullable().transform((s) => s || null),
    price: money,
    cost: money,
    minutes: z.number().int().min(0).max(600).nullable(),
    ownership: z.enum(['house', 'consignment']).nullable(),
    supplierId: z.string().uuid().nullable(),
    categoryId: z.string().uuid().nullable(),
    isActive: z.boolean(),
    commission: commissionSchema,
    web: webSchema.default(null),
    variants: z.array(z.object({ id: z.string().uuid().nullable(), name: z.string().trim().min(1).max(80), price: z.number().min(0).max(100000) })).max(30).default([]),
  }),
});

/** GET /api/items?section=tours : one Incidentals section's items (staff). */
export async function GET(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  const section = new URL(request.url).searchParams.get('section') ?? '';
  if (!isSectionSlug(section)) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  try {
    return NextResponse.json(await getItemAdmin(section));
  } catch (e) {
    return serverError(e);
  }
}

/** POST /api/items : create or update one item. */
export async function POST(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error.issues);
  try {
    return NextResponse.json({ id: await saveItem(parsed.data.section, parsed.data.item) });
  } catch (e) {
    if (e instanceof Error && e.message === 'duplicate_sku') return NextResponse.json({ error: 'duplicate_sku' }, { status: 409 });
    return serverError(e);
  }
}
