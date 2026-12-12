# Value Props Section Spec

Status: first-pass section authoring unit for the Spark Figma component library.

The Value Props section renders a row of short benefit statements, such as free shipping, a returns window, or how the product is made. Each item has a title, an optional line of text, an optional link, and an optional icon or card image. The same section covers the richer benefit-card grid: set Item Media to Image and Item Style to Card. Use Image with text when one benefit needs a large image and longer copy.

## Module Summary

| Field | Value |
| --- | --- |
| Stable slug | `value_props` |
| Merchant label | Value Props |
| Current Interface | Global Theme Settings under `show_value_props` and `value_props_*` |
| Current Implementation | `partials/section_value_props.html`, one slot per `partials/value_prop_item.html` include, heading row through `partials/section_heading.html` |
| Included from | `templates/index.html`, after Text Block and before Featured Product |
| Settings groups | `Homepage > Sections`, `Homepage Content > Value Props` |
| Defaults file | `configs/settings_data.json` |
| Design references | `value_props-desktop`, `value_props-tablet`, `value_props-mobile` |
| Runtime JS | None |
| App hooks | None |

## Current Render Contract

- The section renders only when `settings.show_value_props` is true.
- An item renders only when its `value_props_item_<n>_title` has words; a title of only spaces counts as empty. The same test counts the rendered items, and the grid uses that count, never the slot maximum, so empty slots leave no gap.
- With the toggle on and no item title set, the section renders the setup placeholder (dashed border, a heading bar and four ruled item blocks, pointer to the settings location), only in the Theme Editor or a theme preview. Live visitors see nothing. A heading alone is not enough to go live.
- Columns: one per row below 768px; two from 768px (one when only one item renders); from 1024px, `value_props_columns` (2–4), never more than the number of rendered items. The range has no unit, but the platform saves it as a float, so a saved 3 can arrive as `3.0`; the template normalizes it with `floatformat:"0"` before comparing, as `partials/product_grid.html` does.
- `value_props_media` decides how item images show. `none` (default) hides them. `icon` renders the image at 40px above the title. `image` renders it full width at `value_props_image_ratio` with `object-cover`. Item images are decorative (`alt=""`): the title carries the meaning.
- `value_props_style`: `rule` (default) draws a hairline border above each item, `card` a bordered `rounded-card` box with padding, `plain` neither.
- `value_props_align` (default `left`) aligns item text and centres icons when set to `center`. The eyebrow and heading follow `value_props_heading_align`.
- A title links to `value_props_item_<n>_url` when set. The link keeps the title colour, is underlined so it reads as a link, has vertical padding that makes a one-line title a 44px touch target without moving the layout, and with a text colour set carries it as its focus outline colour.
- Item titles are `h3`s under the section heading, or `h2`s when the heading is empty, so the heading outline never skips a level.
- The eyebrow and heading are optional and empty by default: there is no default copy and no localized fallback. The heading renders as an `h2` through `partials/section_heading.html` and names the section through `aria-labelledby`.
- Background colour is applied only when set. Text colour, when set, colours the eyebrow, heading, item titles, and item text; the heading and titles carry it inline because the base stylesheet gives every heading its own colour.
- There is no client-side behavior and no GraphQL dependency.

## Figma Component

Recommended component name:

```text
Homepage/Value Props
```

Recommended reference frame names:

```text
value_props-desktop
value_props-tablet
value_props-mobile
```

Recommended component properties:

| Property | Type | Maps To |
| --- | --- | --- |
| `show` | Boolean | `show_value_props` |
| `eyebrow` | Text | `value_props_eyebrow` |
| `heading` | Text | `value_props_heading` |
| `heading_size` | Variant | `value_props_heading_size` |
| `heading_align` | Variant | `value_props_heading_align` |
| `columns` | Variant | `value_props_columns` |
| `media` | Variant | `value_props_media` |
| `image_ratio` | Variant | `value_props_image_ratio` |
| `item_style` | Variant | `value_props_style` |
| `item_align` | Variant | `value_props_align` |
| `item_<n>_image` | Instance swap / image | `value_props_item_<n>_image` |
| `item_<n>_title` | Text | `value_props_item_<n>_title` |
| `item_<n>_text` | Text | `value_props_item_<n>_body` |
| `item_<n>_link` | Text | `value_props_item_<n>_url` |
| `background_color` | Color | `value_props_bg_color` |
| `text_color` | Color | `value_props_text_color` |

`<n>` is 1 to 6.

## Setting Map

| Key | Type | Default | Figma Property | Values / Limits | Notes |
| --- | --- | --- | --- | --- | --- |
| `show_value_props` | `checkbox` | `false` | `show` | `true`, `false` | Lives in `Homepage > Sections`; hides the whole section when false. Off by default so existing stores are unchanged. |
| `value_props_eyebrow` | `text` | empty | `eyebrow` | Max 40 chars | Optional small uppercase label above the heading. |
| `value_props_heading` | `text` | empty | `heading` | Max 80 chars | Optional section heading. |
| `value_props_heading_size` | `select` | `medium` | `heading_size` | `small`, `medium`, `large` | Shared heading scale. |
| `value_props_heading_align` | `select` | `left` | `heading_align` | `left`, `center`, `right` | Eyebrow and heading. |
| `value_props_columns` | `range` | `4` | `columns` | 2-4, step 1, no unit | Desktop columns, capped at the rendered item count. |
| `value_props_media` | `select` | `none` | `media` | `none`, `icon`, `image` | How item images render. |
| `value_props_image_ratio` | `select` | `square` | `image_ratio` | `square`, `landscape`, `portrait` | Only with `image` media. 1:1, 4:3, 4:5. |
| `value_props_style` | `select` | `rule` | `item_style` | `plain`, `rule`, `card` | Item frame. |
| `value_props_align` | `select` | `left` | `item_align` | `left`, `center` | Item text and icon alignment. |
| `value_props_item_<n>_image` | `image_picker` | empty | `item_<n>_image` | Image | n = 1..6. Shown only with `icon` or `image` media. |
| `value_props_item_<n>_title` | `text` | empty | `item_<n>_title` | Max 60 chars | Required for the item to render. |
| `value_props_item_<n>_body` | `text` | empty | `item_<n>_text` | Max 200 chars | Plain text, one or two sentences. |
| `value_props_item_<n>_url` | `url` | empty | `item_<n>_link` | Max 500 chars | Optional link on the title. |
| `value_props_bg_color` | `color` | empty | `background_color` | Color | Empty renders the page background. |
| `value_props_text_color` | `color` | empty | `text_color` | Color | Empty renders `text-slate-800` titles and heading, `text-slate-600` item text, `text-slate-500` eyebrow. |

## Layout Details

| Element | Current Implementation |
| --- | --- |
| Section | `py-section-y md:py-section-y-md`, optional inline background and text colour. |
| Container | Shared `.container`. |
| Eyebrow | `text-xs font-semibold uppercase tracking-wide`, `mb-3` above a heading or `mb-8` without one. |
| Heading | `partials/section_heading.html`: `text-h3`, `text-h2`, or `text-h1 md:text-h1-md` by size, `break-words mb-8`. |
| Item list | `ul` grid, `gap-x-content gap-y-content-md`, `md:gap-x-content-md`, `lg:gap-x-content-lg`. |
| Item, `rule` | `border-t border-border pt-content`. |
| Item, `card` | `border border-border rounded-card p-content`. |
| Icon | `h-10 w-10 object-contain mb-4`, lazy-loaded. |
| Card image | Ratio box, `rounded-card overflow-hidden`, `object-cover`, lazy-loaded, `mb-4`. |
| Title | `h3` (`h2` without a section heading), `text-h3 font-semibold break-words mb-2`; a linked title's anchor adds `py-3`. |
| Item text | `p`, `break-words`, at the body size from Theme Settings > Style (`body_size`), like Text Block and Image with Text bodies. |

## Required Figma States

| State | Why It Matters |
| --- | --- |
| Default | Eyebrow, heading, four left-aligned items with a top rule and no media: the shipped composition. |
| Fewer items | Three, two, and one item, so the column cap is visible. |
| Six items | Two desktop rows at four columns, or two rows of three at three columns. |
| Image cards | `image` media with `card` style, each ratio. |
| Icons | `icon` media, left and centred. |
| Long copy | A 60-character title and a 200-character text at 375px. |
| Linked title | Underlined title link and its focus state. |
| Custom background and text colour | Dark background with light text, in `card` and `rule` styles. |
| Setup placeholder | Toggle on, no item title, seen in the Theme Editor. |

## Accessibility

- The heading is an `h2` and labels the section; item titles are `h3`s under it. Without a heading the titles become `h2`s, so the outline goes from the hero's `h1` straight to them.
- The item list is a `ul` with `role="list"`, so screen readers announce the count even with list styles removed.
- Item images are decorative and get `alt=""`. A benefit whose meaning lives only in its icon needs a title that says it.
- Linked titles are underlined, reach the 44px touch target through vertical padding on the link, keep the theme's focus-visible outline, and take the text colour as the outline colour when one is set. A dark background therefore needs a light text colour, as in every Spark section with merchant colours.

## Performance

- Up to six lazy-loaded images; none with `none` media. No JavaScript, no per-user data.

## QA Checklist

Fixture ids refer to [`docs/qa-fixtures.md`](../qa-fixtures.md). Check the placeholder state from the Theme Editor or a preview link; it never renders on the live storefront.

- Verify at desktop 1440px, tablet 768px, and mobile 390px and 375px.
- Confirm the default composition: four left-aligned items with a top rule on one row from 1024px, two per row at 768px, one per row below it; the long title and 200-character text in item 4 wrap without widening the page; item 2's title is an underlined link (FX-S16).
- Confirm empty slots leave no gap: with items in slots 1, 3, and 5 and three columns, three image cards fill one row (FX-S17).
- Confirm the dark background and light text colour reach the titles and text, and Tab to item 1's linked title to confirm its focus outline takes the text colour (FX-S17).
- Confirm the column cap: two items with four columns set render two desktop columns; icons and text centre; the item without an icon or text renders its title alone (FX-S18).
- Confirm the setup placeholder appears in the Theme Editor with the toggle on and only a heading set, and that the live storefront shows nothing in that state (FX-S19).

## Future Theme Section Migration

| Current Key | Future Instance Setting |
| --- | --- |
| `value_props_eyebrow` | `section.settings.eyebrow` |
| `value_props_heading` | `section.settings.heading` |
| `value_props_heading_size` | `section.settings.heading_size` |
| `value_props_heading_align` | `section.settings.heading_align` |
| `value_props_columns` | `section.settings.columns` |
| `value_props_media` | `section.settings.media` |
| `value_props_image_ratio` | `section.settings.image_ratio` |
| `value_props_style` | `section.settings.item_style` |
| `value_props_align` | `section.settings.item_align` |
| `value_props_item_<n>_image` | `section.blocks[n].settings.image` |
| `value_props_item_<n>_title` | `section.blocks[n].settings.title` |
| `value_props_item_<n>_body` | `section.blocks[n].settings.text` |
| `value_props_item_<n>_url` | `section.blocks[n].settings.url` |
| `value_props_bg_color` | `section.settings.background_color` |
| `value_props_text_color` | `section.settings.text_color` |

`show_value_props` should become section presence once merchants can add, remove, reorder, and duplicate section instances. Each numbered slot becomes one item block, so the six-slot cap goes away. Until then the row has one fixed position, after Text Block.

## Implementation Gaps Exposed

- Item text is plain text, so it cannot carry a link or emphasis inside the sentence; the title link covers the common case.
- Items in one row can mix icons and no icons. Titles then start at different heights; give every item an icon when using `icon` media.
- One fixed position: a benefits row on a PDP or a landing page needs section instances or a custom template that includes this partial.
