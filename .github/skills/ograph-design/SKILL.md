---
name: ograph-design
description: Create, revise, or publish Bald Bearded Builder Open Graph images for blog posts and other site pages. Use for ographs, social share images, or variations of the approved dark design with blue and green accents.
---

# Create an ograph

Make an opaque 1200 by 630 pixel PNG. Use the approved examples:

- `assets/taming.png` is the layout reference. Keep its top and bottom margins, background,
  pill and title starting positions, headline type, artwork bleed, and footer position.
- `assets/repository.png` is the pill reference. Keep the pills' colors,
  outlined shape, typography, and consistent spacing between each icon and label.
- `assets/home.png` is the approved home page card. It is the only card that uses
  a photo instead of artwork (see below).

Read the references before designing. They are examples, not templates to copy verbatim.
Use the content's actual title and relevant topics. Read the source post when available.
Blog posts live in the private `michaeljolley/content` repository, which the site
mounts read only at `src/content`. If the post is unavailable, use another verified
source or ask for the title rather than inventing one.

## Layout

- Fill the entire 1200 by 630 image with an opaque, very dark neutral background near
  `#101010`. No transparency, side bars, inset card, border, or browser chrome.
- Start the pills around x=108, y=80. Use one or two dark gray, thin outlined, rounded
  pills, approximately 40 pixels high. Keep the approved three pills on the home page.
  Use a small flat white icon and a monospace label, with consistent spacing and
  no bullet separators. Display tags in lowercase except for conventional acronym
  and language spellings like `.NET`, `C#`, `AI`, and `SQL`. Keep the acronym
  uppercase in a mixed tag like `EF core`. Look up the tag in `tag-icons.json`
  by its lowercase label, not by its pill position. Use the same icon for alternate
  spellings of a tag.
  For a new tag, add a relevant vector icon to the map. For a brand, use its
  existing logo vector in white, not a generic substitute or a redrawn logo.
  The map uses Iconify's `collection:icon` IDs. Preserve the logo's proportions
  and cutouts.
- Start the title around x=108, with its visible top near y=160. Use a heavy,
  condensed display sans serif (such as Impact) in white, set in uppercase with
  tight line spacing. Keep the title wording and punctuation intact when
  changing case. Wrap naturally without splitting words or product names. Use
  the available height for short headlines; size long ones to keep the footer clear.
  Use the site's dark-mode link blue (`#91b4ff`) for an occasional meaningful
  word or short phrase.
  Leave the headline white if the accent would not add emphasis.
- Put the real BBB logo beside `Bald Bearded Builder` around x=108, y=533. Keep both
  muted gray, left aligned with the title and pills. Use the actual asset at
  `public/images/icons/bbb.svg`, rendered in gray. Never invent or redraw a logo, and
  do not put a differently colored rectangle behind the footer.
- Give every page other than home unique, content-specific artwork in the site's button green
  (`#1a7f37`), neutral gray, and white. Keep green on graphic details, not
  small text.
  Compose it large on the right and carry actual artwork past the right edge
  rather than stopping at it. Top or bottom bleed is fine, too. Crop secondary
  details and leave the part that explains the subject visible. The art can extend
  under the headline if you fade it toward the background there. Keep the headline,
  tags, and footer readable and fully inside the frame.
- Code and labels are optional. When they explain the subject, make them a
  readable part of the artwork: a syntax-highlighted snippet, a route with its
  HTTP verbs, or labels anchored directly to a diagram. Highlight meaningful
  tokens in the same blue as the headline accent. Skip the snippet if it would
  just be faint gray text floating
  next to an unrelated illustration. Do not add decorative circles, a red
  title bar or underline, or `michaeljolley / blog`.
- The home page is the exception to unique artwork. Use Michael's cutout portrait
  at `assets/home-portrait.png` instead, scaled proportionally on the right so
  his pointing hand aims at the headline and the photo bleeds off the bottom.
  Keep the site tagline as the headline, with `BRINGING SMILES TO THE SYNTAX` in
  blue, and the `.NET`, `youtube`, and `AI` pills. Do not add artwork behind it or
  recolor the photo.

## Workflow

1. Confirm which posts and topics to use. When several examples are requested, use
   distinct real posts. Do not change site content or the current social image
   implementation unless asked.
2. Choose a visual that explains the page: an illustration, diagram, or code
   composition. Create it separately from the headline and leave room for the
   intended crop. If using an authorized image generator, ask for artwork without
   a headline, tags, logo, or generated code. Render exact code and diagram labels
   separately, as part of the artwork. If generation is unavailable, use supplied
   artwork, render an appropriate diagram, or explain the limitation.
3. Compose the artwork, title, pills, and actual BBB logo with available image or
   graphics tools. Render text and branding separately so spelling, placement, and
   spacing are consistent. Scale the artwork proportionally and crop it at the
   canvas edge, never at the expense of the headline or branding.
4. Export an opaque 1200 by 630 PNG for each post. Inspect each image at full size and
   at social preview size. Check the exact title, tag spacing, footer alignment,
   contrast (including blue words over artwork), tag casing and icons, background
   continuity, deliberate artwork bleed, and the absence of
   clipped headlines, floating snippets, red accents, bullets, bars, and invented logos.
   Fix visible issues before delivery.
5. Deliver the images as separate files. Keep scratch work outside the repository.
   Do not publish, upload, or change the site's metadata unless asked.

## Publishing

Only publish when asked, and only images that have been approved.

1. Upload each PNG to Cloudinary (cloud `dk3rdh3yo`) with a public ID that mirrors
   the page route and ends in `ograph`: `ograph` for the home page,
   `privacy/ograph`, `404/ograph`, `blog/{slug}/ograph`, and so on. Upload with
   `overwrite` and `invalidate` so an existing image at that path is replaced and
   its CDN copy is cleared. The Cloudinary MCP's signed upload works for local files.
2. Download each delivered URL and confirm it is the exact approved file at 1200 by 630.
3. Use the versioned delivery URL from the upload response, such as
   `https://res.cloudinary.com/dk3rdh3yo/image/upload/v1798472430/blog/{slug}/ograph.png`,
   so social caches pick up the change.
4. For a blog post, open a pull request in `michaeljolley/content` that sets the
   post's `image` to that URL and its `image_alt` to the post title. Add both
   fields if the post has none. The site uses this `image` for the post's
   social tags.
5. For another page, set its URL in `SOCIAL_IMAGES` in `src/config/site.ts` and
   pass it to the page's `Base` layout. A new standalone page needs its own key.
   `tests/social-images.test.mjs` checks this wiring.
