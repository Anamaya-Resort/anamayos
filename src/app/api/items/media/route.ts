import { requireDeskStaff } from '@/modules/desk/server';
import { handlePresentationUpload } from '@/modules/presentation/server/upload';

export const runtime = 'nodejs';
export const maxDuration = 30;

/**
 * POST /api/items/media (staff): photo or video upload for an Incidentals item's website card.
 * The upload itself is the shared presentation step (src/modules/presentation/server/upload.ts).
 */
export async function POST(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  return handlePresentationUpload(request, { bucket: 'product-images', folder: (id) => `experience/${id ?? 'new'}` });
}
