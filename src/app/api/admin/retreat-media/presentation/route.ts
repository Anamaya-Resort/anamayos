import { getSession } from '@/lib/session';
import { handlePresentationUpload } from '@/modules/presentation/server/upload';

export const runtime = 'nodejs';
export const maxDuration = 30;

/**
 * POST /api/admin/retreat-media/presentation: photo or video upload for a retreat's presentation.
 * The upload itself is the shared presentation step (src/modules/presentation/server/upload.ts).
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 3) {
    return Response.json({ error: 'Unauthorized' }, { status: 403 });
  }
  return handlePresentationUpload(request, { bucket: 'retreat-media', folder: (id) => `${id ?? 'new'}/presentation` });
}
