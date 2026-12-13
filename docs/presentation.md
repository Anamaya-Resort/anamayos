# Presentation module (one builder for every photo / slideshow / video)

Geoff, 2026-Dec-13: "one presentation module builder in the site that works for everything."
Excursions and add-ons (Incidentals items) had a photo / slideshow / video builder; retreats now
use the exact same code, and every future group of presentations should too.

## Where it lives
`src/modules/presentation/`
- `types.ts`: a presentation is `{ mode: image | slideshow | video, slides: [{ type: image | video | youtube, url }] }`. The first photo is the featured one.
- `components/presentation-editor.tsx`: the builder staff use (upload photos and videos, add YouTube links, reorder, remove, choose what shows). Words come from the `presentation` section of src/i18n/en.ts and es.ts.
- `components/presentation-player.tsx`: what visitors see. It fills its parent, so the parent sets the shape (3:2 on cards) and anything on top (tags). Website look comes from the `[data-site-card]` tokens in src/app/globals.css (wrap in `SiteCardScope`).
- `uploader.ts`: `routeUploader(endpoint, ownerId)` for the browser.
- `server/upload.ts`: `handlePresentationUpload(request, { bucket, folder })`, the upload step every owner's route calls after its own sign-in check. Photos are cropped to 3:2 WebP (1800x1200); videos (up to 200 MB) go straight to storage with a one-time link.
- `media.ts`: `parsePresentation` cleans what comes from the database or a request (use it before saving and before sending to the public).

## Who uses it
| Owner | Stored in | Upload route | Editor |
|---|---|---|---|
| Incidentals items (excursions, spa, activities...) | `products.media` + `products.media_mode` | /api/items/media (bucket product-images) | Item dialog, Website tab |
| Retreats | `retreats.presentation` (migration 00104) | /api/admin/retreat-media/presentation (bucket retreat-media) | Retreat editor, Media panel |

Public: `/api/public/experiences` (items), `/api/public/upcoming-retreats` and `/api/public/retreat-photos` (retreats, field `presentation`).

## Adding it to something new
1. Store `{ mode, slides }` (a jsonb column is simplest).
2. Add an upload route that checks sign-in, then returns `handlePresentationUpload(request, { bucket, folder })`.
3. Put `PresentationEditor` in the admin screen (`value` = the whole presentation, `onChange` gets the whole new one back) with `routeUploader("/your/route", id)`, and save through `parsePresentation`.
4. Show it with `PresentationPlayer` inside a shaped box.

## Next: text slides (planned)
Geoff wants text in presentations too: font family, size, colour, border thickness and colour, and
text that changes as a slideshow. Add it as a new slide type here (types, editor, player, parse) so
every owner gets it at once. Fonts must come from the theme module, never hard-coded.
