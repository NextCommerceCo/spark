# Testimonials Section Spec

Status: first-pass section authoring unit for the Spark Figma component library.

The Testimonials section shows customer quotes the merchant has collected, as a grid or as one large quote. Each quote can carry a name, a short detail such as a location or the product bought, a photo, and a star rating. These are merchant-authored quotes: the section never labels them verified and never adds up their ratings. Verified reviews come from the Reviews app through the `home_review_feed` app hook, which stays where it is.

## Module Summary

| Field | Value |
| --- | --- |
| Stable slug | `testimonials` |
| Merchant label | Testimonials |
| Current Interface | Global Theme Settings under `show_testimonials` and `testimonials_*` |
| Current Implementation | `partials/section_testimonials.html`, one slot per `partials/testimonial_item.html` include, heading row through `partials/section_heading.html` |
| Included from | `templates/index.html`, after On Sale and before FAQ |
| Settings groups | `Homepage > Sections`, `Homepage Trust > Testimonials` |
| Defaults file | `configs/settings_data.json` |
| Design references | `testimonials-desktop`, `testimonials-tablet`, `testimonials-mobile` |
| Runtime JS | None |
| App hooks | None; `home_review_feed` is separate |

## Current Render Contract

- The section renders only when `settings.show_testimonials` is true.
- A slot renders only when `testimonials_item_<n>_quote` has words; a quote of only spaces counts as empty. The same test counts the rendered quotes for the grid and finds the first quote for the single layout. A name, photo, or rating without a quote renders nothing.
- With the toggle on and no quote set, the section renders the setup placeholder (dashed border, a heading bar and three quote blocks, pointer to the settings location), only in the Theme Editor or a theme preview. Live visitors see nothing.
- `testimonials_layout`:
  - `grid` (default): one row that scrolls sideways with scroll snap below 768px, each quote 80% of the viewport wide (60% from 640px). From 768px it becomes two columns, and from 1024px three, never more than the quotes set. One quote fills the row at every width and does not scroll. The scrolling row is a named, focusable region (`role="region"`, `aria-label`, `tabindex="0"`) so keyboard users can scroll it, as the PDP gallery does; it only gets those attributes when more than one quote renders.
  - `single`: only the first slot with a quote, in a `max-w-3xl` column at `text-xl md:text-h2`. Other quotes are ignored.
- `testimonials_style`: `plain` (default) has no frame; `card` adds a bordered `rounded-card` box with padding. Plain quotes take their own height and keep the name directly under the quote. Cards stretch to the tallest in the row so the frames line up, and their names sit at the bottom.
- A rating of 1–5 draws five stars in the current text colour, earned ones filled and the rest as outlines, and a screen-reader sentence from `homepage.testimonials.rating` ("Rated 4 out of 5"). `none` (default) draws nothing.
- The photo renders at 48px, `object-cover`, decorative (`alt=""`): the name says who it is.
- The heading is optional, with no default copy and no localized fallback. It renders through `partials/section_heading.html` with size and alignment, and labels the section.
- The caption renders when a name, a detail, or a photo is set, so a detail line shows without a name.
- Background colour is applied only when set. Text colour, when set, colours the heading, quotes, names, stars, and details; the heading carries it inline. The scroll region's focus outline follows the quote colour (the text colour, else slate-800), so it stays visible on a background that matches the primary colour.
- There is no client-side behavior and no GraphQL dependency.

## Figma Component

Recommended component name:

```text
Homepage/Testimonials
```

Recommended reference frame names:

```text
testimonials-desktop
testimonials-tablet
testimonials-mobile
```

Recommended component properties:

| Property | Type | Maps To |
| --- | --- | --- |
| `show` | Boolean | `show_testimonials` |
| `heading` | Text | `testimonials_heading` |
| `heading_size` | Variant | `testimonials_heading_size` |
| `heading_align` | Variant | `testimonials_heading_align` |
| `layout` | Variant | `testimonials_layout` |
| `style` | Variant | `testimonials_style` |
| `item_<n>_quote` | Text | `testimonials_item_<n>_quote` |
| `item_<n>_author` | Text | `testimonials_item_<n>_author` |
| `item_<n>_detail` | Text | `testimonials_item_<n>_detail` |
| `item_<n>_image` | Instance swap / image | `testimonials_item_<n>_image` |
| `item_<n>_rating` | Variant | `testimonials_item_<n>_rating` |
| `background_color` | Color | `testimonials_bg_color` |
| `text_color` | Color | `testimonials_text_color` |

## Setting Map

| Key | Type | Default | Figma Property | Values / Limits | Notes |
| --- | --- | --- | --- | --- | --- |
| `show_testimonials` | `checkbox` | `false` | `show` | `true`, `false` | Lives in `Homepage > Sections`; hides the whole section when false. |
| `testimonials_heading` | `text` | empty | `heading` | Max 80 chars | Optional. |
| `testimonials_heading_size` | `select` | `medium` | `heading_size` | `small`, `medium`, `large` | Shared heading scale. |
| `testimonials_heading_align` | `select` | `left` | `heading_align` | `left`, `center`, `right` | Heading only. |
| `testimonials_layout` | `select` | `grid` | `layout` | `grid`, `single` | `single` shows the first quote only. |
| `testimonials_style` | `select` | `plain` | `style` | `plain`, `card` | Quote frame. |
| `testimonials_item_<n>_quote` | `text` | empty | `item_<n>_quote` | Max 400 chars | n = 1..6. Required for the slot to render. |
| `testimonials_item_<n>_author` | `text` | empty | `item_<n>_author` | Max 60 chars | Name as the customer agreed to show it. |
| `testimonials_item_<n>_detail` | `text` | empty | `item_<n>_detail` | Max 60 chars | Role, location, or product bought. |
| `testimonials_item_<n>_image` | `image_picker` | empty | `item_<n>_image` | Image | Square crop at 48px. |
| `testimonials_item_<n>_rating` | `select` | `none` | `item_<n>_rating` | `none`, `1`–`5` | Stars for that quote only; never summed. |
| `testimonials_bg_color` | `color` | empty | `background_color` | Color | Empty renders the page background. |
| `testimonials_text_color` | `color` | empty | `text_color` | Color | Empty renders `text-slate-800` text and `text-slate-600` details; when set, details use it at full strength. |

## Layout Details

| Element | Current Implementation |
| --- | --- |
| Section | `py-section-y md:py-section-y-md`, optional inline background and text colour. |
| Container | Shared `.container`. |
| Heading | `partials/section_heading.html`, `id="testimonials-heading"`. |
| Grid row | `role="region"` scroller, `overflow-x-auto snap-x snap-mandatory pb-2`, `md:overflow-visible`; inner `ul` is `flex gap-content`, `md:grid md:grid-cols-2`, `lg:grid-cols-3` capped at the quote count. |
| Grid item | `snap-start shrink-0 w-[80vw] sm:w-[60vw] md:w-auto` when it scrolls. |
| Card | `border border-border rounded-card p-content`. |
| Stars | Five 16px SVG stars, `gap-0.5 mb-3`; earned filled, unearned outlined. |
| Quote | `blockquote`, `text-base` in the grid, `text-xl md:text-h2 leading-snug` single. |
| Caption | `figcaption`, `pt-4` (`mt-auto` in cards), 48px photo, name `font-semibold`, detail `text-sm`. |

## Required Figma States

| State | Why It Matters |
| --- | --- |
| Default grid | Heading and three or more quotes, mixed ratings and photos. |
| Mobile row | The first quote with the next one peeking at the right edge. |
| Fewer quotes | One and two quotes, so the column cap is visible. |
| Long quote | A 400-character quote beside short ones. |
| Single | One large quote with photo and rating. |
| Cards | `card` style, equal heights. |
| Custom background and text colour | Dark background with light text and stars. |
| Setup placeholder | Toggle on, no quote, seen in the Theme Editor. |

## Accessibility

- Each quote is a `figure` with a `blockquote` and a `figcaption`, inside a `ul` with `role="list"`.
- The heading is an `h2` and labels the section. With no heading the section has no accessible name; the quotes still read as a list.
- The scrolling row is a labelled region with `tabindex="0"`, so arrow keys scroll it after Tab. Its focus outline takes the text colour when one is set.
- Stars are `aria-hidden`; the rating is read from a visually hidden sentence.
- Photos are decorative.

## Merchant Guidance

- Use real customer words the merchant has permission to publish, with the name in the form the customer agreed to.
- Do not present these quotes as verified reviews, and do not write a combined rating from them. The Reviews app owns verified reviews and their ratings.

## Performance

- Up to six lazy-loaded 48px images. No JavaScript, no per-user data.

## QA Checklist

Fixture ids refer to [`docs/qa-fixtures.md`](../qa-fixtures.md). Check the placeholder state from the Theme Editor or a preview link; it never renders on the live storefront.

- Verify at desktop 1440px, tablet 768px, and mobile 390px and 375px.
- Confirm the default grid: three quotes per row at 1440px and two at 768px; below 768px one row scrolls sideways with the next quote visible; the 400-character quote wraps; stars show 5 and 4 with a screen-reader sentence each; Tab reaches the row and arrow keys scroll it (FX-S23).
- Confirm the single layout shows only slot 2's quote large on the dark background, with light stars, text, and name (FX-S24).
- Confirm two cards in slots 3 and 6 render as two equal columns under a large centred heading (FX-S25).
- Confirm one card on the pale background fills the row at 375px and 1440px, slot 1's spaces render nothing, the detail line shows without a name, and two stars are filled with three outlined (FX-S27).
- Confirm the setup placeholder appears in the Theme Editor with names and ratings but no quotes, and that the live storefront shows nothing in that state (FX-S26).

## Future Theme Section Migration

| Current Key | Future Instance Setting |
| --- | --- |
| `testimonials_heading` | `section.settings.heading` |
| `testimonials_heading_size` | `section.settings.heading_size` |
| `testimonials_heading_align` | `section.settings.heading_align` |
| `testimonials_layout` | `section.settings.layout` |
| `testimonials_style` | `section.settings.style` |
| `testimonials_item_<n>_quote` | `section.blocks[n].settings.quote` |
| `testimonials_item_<n>_author` | `section.blocks[n].settings.author` |
| `testimonials_item_<n>_detail` | `section.blocks[n].settings.detail` |
| `testimonials_item_<n>_image` | `section.blocks[n].settings.image` |
| `testimonials_item_<n>_rating` | `section.blocks[n].settings.rating` |
| `testimonials_bg_color` | `section.settings.background_color` |
| `testimonials_text_color` | `section.settings.text_color` |

`show_testimonials` should become section presence once merchants can add, remove, reorder, and duplicate section instances. Each numbered slot becomes one quote block, so the six-slot cap goes away. Until then the section has one fixed position, after On Sale.

## Implementation Gaps Exposed

- From 768px the quotes sit in a grid and no longer scroll, but the row keeps its region name and tab stop: one extra stop on desktop, with no arrow-key effect. Removing it per width needs script or duplicate markup.
- The mobile row has no previous and next buttons; it relies on touch scrolling, the visible edge of the next quote, and keyboard scrolling of the focused region.
- Quotes are plain text, so they cannot carry emphasis or a link.
- The single layout ignores every quote after the first; a rotating quote needs JavaScript and is out of scope.
- Image-only customer photo walls (the roster's `ugc` family) still build as a composed asset.
