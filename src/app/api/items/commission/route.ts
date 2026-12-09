import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireDeskStaff } from '@/modules/desk/server';
import { saveSectionCommission } from '@/modules/item-admin/server';
import { serverError, validationError } from '@/lib/api-utils';
import { commissionSchema, sectionSchema } from '../schemas';

export const dynamic = 'force-dynamic';

/** POST /api/items/commission : receptionist commission for a whole section. */
export async function POST(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = z.object({ section: sectionSchema, commission: commissionSchema }).safeParse(body);
  if (!parsed.success) return validationError(parsed.error.issues);
  try {
    await saveSectionCommission(parsed.data.section, parsed.data.commission);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return serverError(e);
  }
}
