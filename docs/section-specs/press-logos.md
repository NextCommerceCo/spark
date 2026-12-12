# Press Logos Section Spec

Status: first-pass section authoring unit for the Spark Figma component library.

The Press Logos section renders an "as seen in" strip: an optional small label and up to six publication or partner logos, each optionally linked to its article. It usually sits directly under the hero. Use Image with text or Text block when the content is copy rather than marks.

## Module Summary

| Field | Value |
| --- | --- |
| Stable slug | `press_logos` |
| Merchant label | Press Logos |
| Current Interface | Global Theme Settings under `show_press_logos` and `press_logos_*` |
| Current Implementation | `partials/section_press_logos.html`, one slot per `partials/press_logo_item.html` include |
| Included from | `templates/index.html`, directly after the hero |
| Settings groups | `Homepage > Sections`, `Homepage Trust > Press Logos` |
| Defaults file | `configs/settings_data.json` |
| Design references | `press_logos-desktop`, `press_logos-tablet`, `press_logos-mobile` |
| Runtime JS | None |
| App hooks | None |

## Current Render Contract

- The section renders only when `settings.show_press_logos` is true.
- A slot renders only when its `press_logos_logo_<n>_image` is set. The same test counts the rendered logos, and the grid uses that count, never the slot maximum, so an empty slot leaves no gap.
- With the toggle on and no logo image set, the section renders the setup placeholder (dashed border, a row of neutral blocks, pointer to the settings location), only in the Theme Editor or a theme preview. Live visitors see nothing. A heading alone is not enough to go live.
- A logo links to `press_logos_logo_<n>_url` only when it also has alt text (`press_logos_logo_<n>_alt`) with words, so alt text of only spaces counts as none and every link has an accessible name. Without alt text the logo renders unlinked with `alt=""`, which marks it decorative.
- Logos keep their own proportions: each renders at a fixed height (2rem, 2.5rem from 768px) and never wider than its grid cell, scaled with `object-contain`. Spark does not crop logos into boxes.
- `press_logos_grayscale` (on by default) applies the `grayscale` filter to every logo so mixed brand colours read as one strip.
- The heading renders as a small uppercase `h2` and names the section through `aria-labelledby`. It is empty by default: there is no default copy and no localized fallback.
- Background colour is applied only when set. Text colour, when set, colours the heading; when empty the heading uses `text-slate-500`.
- There is no client-side behavior and no GraphQL dependency.

## Figma Component

Recommended component name:

```text
Homepage/Press Logos
```

Recommended reference frame names:

```text
press_logos-desktop
press_logos-tablet
press_logos-mobile
```

Recommended component properties:

| Property | Type | Maps To |
| --- | --- | --- |
| `show` | Boolean | `show_press_logos` |
| `heading` | Text | `press_logos_heading` |
| `logo_<n>` | Instance swap / image | `press_logos_logo_<n>_image` |
| `logo_<n>_name` | Text | `press_logos_logo_<n>_alt` |
| `logo_<n>_link` | Text | `press_logos_logo_<n>_url` |
| `grayscale` | Boolean | `press_logos_grayscale` |
| `background_color` | Color | `press_logos_bg_color` |
| `text_color` | Color | `press_logos_text_color` |

`<n>` is 1 to 6.

## Setting Map

| Key | Type | Default | Figma Property | Values / Limits | Notes |
| --- | --- | --- | --- | --- | --- |
| `show_press_logos` | `checkbox` | `false` | `show` | `true`, `false` | Lives in `Homepage > Sections`; hides the whole section when false. Off by default so existing stores are unchanged. |
| `press_logos_heading` | `text` | empty | `heading` | Max 60 chars | Optional small label above the strip. |
| `press_logos_logo_<n>_image` | `image_picker` | empty | `logo_<n>` | Image | n = 1..6. Required for the slot to render. Transparent PNG or SVG. |
| `press_logos_logo_<n>_alt` | `text` | empty | `logo_<n>_name` | Max 80 chars | Publication name, used as `alt`. Required for the logo to link. |
| `press_logos_logo_<n>_url` | `url` | empty | `logo_<n>_link` | Max 500 chars | Optional link to the article. |
| `press_logos_grayscale` | `checkbox` | `true` | `grayscale` | `true`, `false` | Tailwind `grayscale` filter on every logo. |
| `press_logos_bg_color` | `color` | empty | `background_color` | Color | Empty renders the page background. |
| `press_logos_text_color` | `color` | empty | `text_color` | Color | Heading colour. Empty renders `text-slate-500`. |

## Layout Details

| Element | Current Implementation |
| --- | --- |
| Section | `py-section-y md:py-section-y-md`, optional inline background and text colour. |
| Container | Shared `.container`. |
| Heading | `text-xs font-semibold uppercase tracking-wide break-words mb-6`, left-aligned. |
| Logo list | `ul` grid, `gap-x-content gap-y-content-md`, `md:gap-x-content-md`, `lg:gap-x-content-lg`. |
| Columns below 768px | 1 logo: one column; 2 or 4: two columns; 3, 5, or 6: three columns (two rows for 5 and 6). |
| Columns from 768px | One row, one column per rendered logo (`md:grid-cols-1` to `md:grid-cols-6`). |
| Logo cell | Logo centred in its cell. |
| Logo | `h-8 md:h-10 w-auto max-w-full object-contain`, lazy-loaded. |
| Linked logo | Block link filling the cell, `min-h-11` (44px touch target), `hover:opacity-80`. With a text colour set, the link carries it as an inline `outline-color`, so the focus outline stays visible on a dark background that matches the primary colour. |

## Required Figma States

| State | Why It Matters |
| --- | --- |
| Default | Heading and six logos of mixed proportions (wide wordmark, square badge). |
| Fewer logos | Three logos, and one logo, so the grid follows the rendered count. |
| No heading | Logos only. |
| Linked and unlinked | Linked logos with names; an unlinked logo without a name. |
| Colour off | `grayscale` false. |
| Custom background and text colour | Dark background with a light heading and light logos. |
| Very wide logo | A long wordmark that has to scale down inside its cell at 375px. |
| Setup placeholder | Toggle on, no logo image, seen in the Theme Editor. |

## Accessibility

- The heading is an `h2` and labels the section; Hero image keeps the homepage `h1`. Without a heading the section is unlabelled, and the logos' alt text carries the meaning.
- Logo names are the publication names, not "logo of X". An unnamed logo gets `alt=""` and no link.
- Linked logos keep the theme's focus-visible outline and a 44px minimum touch target. With a text colour set, the outline takes that colour instead of the primary colour, which may match a dark section background. A dark background therefore needs a light text colour: without one the heading, the focus outline, and dark logos all lose contrast, as in every Spark section with merchant colours.
- Logos are merchant-supplied marks. Spark does not recolour them beyond the optional grayscale filter; on a dark background the merchant supplies light versions.

## Performance

- Up to six lazy-loaded images, each a few kilobytes as SVG or optimised PNG. No JavaScript, no per-user data.

## QA Checklist

Fixture ids refer to [`docs/qa-fixtures.md`](../qa-fixtures.md). Check the placeholder state from the Theme Editor or a preview link; it never renders on the live storefront.

- Verify at desktop 1440px, tablet 768px, and mobile 390px and 375px.
- Confirm six logos sit on one row from 768px and on two rows of three below it, and that the very wide logo scales down inside its cell without widening the page (FX-S13).
- Confirm linked logos with names are links, and that slot 2, which has a URL but no name, renders as a plain image with `alt=""` (FX-S13).
- Confirm empty slots leave no gap: with logos in slots 1, 3, and 5 only, three logos fill a three-column row (FX-S14).
- Confirm grayscale applies only when on and the background colour only when set (FX-S14); add a heading to FX-S14 to confirm the text colour reaches it, and Tab to the linked first logo to confirm its focus outline takes the text colour. Default stores render unchanged.
- Confirm the setup placeholder appears in the Theme Editor with the toggle on and only a heading set (FX-S15), and that the live storefront shows nothing in that state.

## Future Theme Section Migration

| Current Key | Future Instance Setting |
| --- | --- |
| `press_logos_heading` | `section.settings.heading` |
| `press_logos_logo_<n>_image` | `section.blocks[n].settings.image` |
| `press_logos_logo_<n>_alt` | `section.blocks[n].settings.alt` |
| `press_logos_logo_<n>_url` | `section.blocks[n].settings.url` |
| `press_logos_grayscale` | `section.settings.grayscale` |
| `press_logos_bg_color` | `section.settings.background_color` |
| `press_logos_text_color` | `section.settings.text_color` |

`show_press_logos` should become section presence once merchants can add, remove, reorder, and duplicate section instances. Each numbered slot becomes one logo block, so the six-slot cap goes away. Until then the strip has one fixed position, directly after the hero.

## Implementation Gaps Exposed

- The fixed position after the hero suits an "as seen in" strip. A press strip lower on a PDP or About page needs section instances or a custom page template that includes this partial.
- Six slots cover the common strip. A larger "trusted by" customer logo wall is the Tier 2 `section_logo_cloud`.
