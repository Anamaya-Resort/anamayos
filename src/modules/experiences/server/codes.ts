import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { EXPERIENCE_CODE_PREFIX, type ExperienceSection } from '../config';

/** Gives a product its website code (next free number in its section) if it has none. Returns the code. */
export async function ensureCode(productId: string, section: ExperienceSection): Promise<string> {
  const sb = createServiceClient();
  const { data: p } = await sb.from('products').select('code').eq('id', productId).single();
  if (p?.code) return p.code as string;
  const prefix = EXPERIENCE_CODE_PREFIX[section];
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data } = await sb.from('products').select('code').ilike('code', `${prefix}-%`);
    const top = Math.max(0, ...(data ?? []).map((r) => Number(String(r.code).split('-')[1]) || 0));
    const code = `${prefix}-${String(top + 1 + attempt).padStart(2, '0')}`;
    const { error } = await sb.from('products').update({ code }).eq('id', productId).is('code', null);
    if (!error) return code;
    if (error.code !== '23505') throw new Error(error.message);
  }
  throw new Error('code_taken');
}
