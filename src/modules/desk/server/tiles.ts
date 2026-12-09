import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { DESK_CONFIG, type ShopTile } from '../config';

/**
 * Maps category ids to the desk tile (sales point) they belong to, by
 * walking up to the top-level category and matching DESK_CONFIG.shopTiles.
 */
export async function categoryTileMap(): Promise<(categoryId: string) => ShopTile | undefined> {
  const { data: cats } = await createServiceClient().from('product_categories').select('id, slug, parent_id');
  const byId = new Map((cats ?? []).map((c) => [c.id as string, c]));
  return (id: string) => {
    let c = byId.get(id);
    while (c?.parent_id && byId.get(c.parent_id)) c = byId.get(c.parent_id);
    const slug = c?.slug as string | undefined;
    return (Object.keys(DESK_CONFIG.shopTiles) as ShopTile[]).find((k) => slug && (DESK_CONFIG.shopTiles[k] as readonly string[]).includes(slug));
  };
}
