---
name: ograph-design
description: Create or revise Bald Bearded Builder Open Graph images for blog posts and other site content. Use for ographs, social share images, or variations of the approved dark red and black design.
---

# Create an ograph

Make a 1200 by 630 pixel PNG that looks like it belongs with the approved examples:

- `assets/taming.png` is the layout reference. Keep its top and bottom margins, background,
  pill and title starting positions, and footer position.
- `assets/repository.png` is the pill and title treatment reference. Keep the pills' colors,
  outlined shape, typography, and consistent spacing between each icon and label.

Read both references before designing. They are examples, not templates to copy verbatim.
Use the content's actual title and relevant topics. Read the source post when available.
The `src/content` submodule is read only; if it is unavailable, use another verified
source or ask for the title rather than inventing one.

## Layout

- Fill the entire 1200 by 630 image with an opaque, very dark neutral background near
  `#101010`. No transparency, side bars, inset card, border, or browser chrome.
- Start the pills around x=108, y=80. Use one or two dark gray, thin outlined, rounded
  pills, approximately 40 pixels high. Use a small icon and a monospace label, with
  consistent spacing and no bullet separators. Do not use blue.
- Start the title around x=108, with its visible top near y=160. Use a large, heavy,
  readable sans serif face and white text. Highlight a few relevant words in red near
  `#e83a47`. Preserve the exact title, punctuation, and spaces. Wrap it naturally
  without splitting words or product names. Adjust the size only as needed for long
  titles, and keep it readable at social preview size.
- Put the real BBB logo beside `Bald Bearded Builder` around x=108, y=533. Keep both
  muted gray, left aligned with the title and pills. Use the actual asset at
  `public/images/icons/bbb.svg`, rendered in gray. Never invent or redraw a logo, and
  do not put a differently colored rectangle behind the footer.
- Add post-specific, GitHub-inspired technical line art on the right, using red and
  neutral gray. Subtle code may sit behind the artwork or extend under the title, but
  it must stay low contrast so the title is easy to read. Do not add decorative
  circles, a red title bar or underline, or `michaeljolley / blog`.

## Workflow

1. Confirm which posts and topics to use. When several examples are requested, use
   distinct real posts. Do not change site content or the current social image
   implementation unless asked.
2. Create the post-specific artwork separately from the text. If an authorized image
   generator is available, give it the references and ask for quiet right-side art on
   a dark neutral background, without a title, tags, or logo. If it is not available,
   use supplied artwork or say that artwork generation is unavailable. Do not invent
   a tool or claim an image was generated.
3. Compose the artwork, title, pills, and actual BBB logo with available image or
   graphics tools. Render text and branding separately so spelling, placement, and
   spacing are consistent. Do not stretch the design or crop off text to reach the
   required dimensions.
4. Export an opaque 1200 by 630 PNG for each post. Inspect each image at full size and
   at social preview size. Check the exact title, tag spacing, footer alignment,
   contrast, background continuity, and the absence of clipping, blue, bullets, bars,
   and invented logos. Fix visible issues before delivery.
5. Deliver the images as separate files. Keep scratch work outside the repository.
   Do not publish, upload, or change the site's metadata unless asked.
