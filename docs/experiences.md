# Website experiences (Incidentals → anamaya.com cards)

Every Incidentals item (Restaurant, Transportation, Spa & Treatments, Tours, In House
Activities) can be shown as a card on anamaya.com or any other site. Every detail is read
live from AnamayOS; nothing is typed into the website. Gift Shop items are not cards.

## Codes
Each item has a short code, given once and never changed: `RE-` Restaurant, `TR-`
Transportation, `SP-` Spa, `TO-` Tours, `AC-` In House Activities, then a number
(`TO-03`). New items get the next number when first saved. Shown in the Incidentals list
and at the top of the item's Website tab. Column `products.code` (unique, any case).

## Editing (Incidentals → item → Website tab)
- Photos and video: upload photos or videos, or paste a YouTube link. Photos are cropped to
  3:2 around the most interesting part (sharp "attention"). The first photo is the
  Featured photo; arrows reorder. Videos go straight from the browser to storage
  (signed upload link, 200 MB max).
- Card shows: Photo (featured), Slideshow (all photos, crossfade every 4.5 s, arrows),
  or Video (first uploaded video, autoplay muted loop; or YouTube, muted autoplay loop).
- Tag on the photo, note beside the price, short description (card), full description and
  When / Includes / Meeting point / What to bring (behind "More details").
- Price: one source with the Sales App. Products: Sales tab price with "Price is per"
  wording, plus **Price options** on the Sales tab = `product_variants` (what the Sales App
  sells, e.g. Group $70 / Private $120). Removed options are hidden, not deleted (old
  charges point at them). No price, `price_on_request` or spa open price shows "Ask us";
  price 0 shows "Free".
- Spa: `service_catalog` is the source (name, description, length, today's price incl.
  scheduled `service_price_changes`, open price). Every length of the same treatment shows
  as price options on one card ("60 min $80 / 75 min $95"). Photos, tag, note and text
  saved on one length are copied to its other lengths. The Products page editor also
  writes price/length/description/active through to service_catalog for spa mirrors.
- The preview on the right is the real card component, same as the website.

Never public: cost / provider price, supplier, commission, `price_notes`, `internal_notes`.

## Showing cards on a page
Copy/paste into any page (WordPress HTML block, etc.):

    <div data-anamaya-experiences="TO-09,TO-01,TO-13"></div>
    <script src="https://ao.anamaya.com/embed/experiences.js" defer></script>

or a whole section: `<div data-anamaya-experiences data-section="tours"></div>`
(restaurant, transportation, spa, tours, activities). The script makes a frame per block
that grows to fit (postMessage `ao-experiences-height`).

- Frame page: `/embed/experiences?codes=…|section=…` (public, `src/app/embed/experiences/`).
- JSON feed: `GET /api/public/experiences?codes=…|section=…` (public, CORS *).

## Files
- `src/modules/experiences/`: config (code prefixes, card words), types, media helpers,
  `components/experience-card.tsx` (+ `.module.css`), `server/` (load, codes, web fields).
- Card colours and fonts: `[data-site-card]` tokens at the end of `src/app/globals.css`.
- Admin: `src/modules/item-admin/components/website-tab.tsx` (photos and video come from the shared presentation module, docs/presentation.md);
  uploads `src/app/api/items/media/route.ts`.
- Migrations `00102_experience_web.sql` (code, media, media_mode, web_label, web_note) and
  `00103_experience_single_source.sql` (drops the duplicate price_tiers; spa mirror text =
  service_catalog). `images.url` mirrors the featured photo for older readers, and a new
  photo set on the Products page leads `media` too. Items missing a code get one when their
  Incidentals section is opened.
