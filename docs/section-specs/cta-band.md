# CTA Band Section Spec

Status: first-pass section authoring unit for the Spark Figma component library.

The CTA Band is a closing band for the end of the homepage: one heading, an optional line, one button, and optionally a badge image (a guarantee seal) and a background image under an overlay. It differs from Promo Banner in sitting last, carrying images, and having an alignment choice. It exists as a second band because one Promo Banner cannot sit in two places.

## Module Summary

| Field | Value |
| --- | --- |
| Stable slug | `cta-band` |
| Merchant label | CTA Band |
| Current Interface | Global Theme Settings under `show_cta_band` and `cta_band_*` |
| Current Implementation | `partials/section_cta_band.html`, button through `partials/cta_button.html` |
| Included from | `templates/index.html`, last section, after Promo Banner and before the `home_review_feed` app hook |
| Settings groups | `Homepage > Sections`, `Homepage > CTA Band` |
| Defaults file | `configs/settings_data.json` |
| Design references | `cta-band-desktop`, `cta-band-tablet`, `cta-band-mobile` |
| Runtime JS | None |
| App hooks | None |

## Current Render Contract

- The section renders only when `settings.show_cta_band` is true.
- The band goes live only when `cta_band_heading` has words; a heading of only spaces counts as empty. With the toggle on and no heading, the section renders the setup placeholder (dashed border, heading and line bars, a button block, pointer to the settings location), only in the Theme Editor or a theme preview. Live visitors see nothing.
- The band uses the band spacing tokens, `py-band-y md:py-band-y-md`, as Promo Banner does.
- Background colour defaults to the store's primary colour and text colour to white, as Promo Banner. Each applies only through the setting or that default; the heading carries the text colour inline. White does not flip on a light primary colour (`data-light-primary` flips only `.btn-primary` text), so a store with a light primary colour that keeps the default band needs a dark Text Colour; the setting's help text says so. Promo Banner has the same limit.
- `cta_band_bg_image`, when set, fills the band with `object-cover` behind the content and is decorative (`alt=""`). An overlay in `cta_band_overlay_color` (default black) covers it at `cta_band_overlay_opacity` (default 40%). The platform returns the saved opacity with its `%` unit, so the template prints it as is; 0 renders `opacity: 0`. Without a background image there is no overlay.
- `cta_band_badge_image`, when set, renders above the heading at 64px tall (80px from 768px), at most 160px wide, `object-contain`. `cta_band_badge_alt` is its alt text; empty makes it decorative.
- The heading is an `h2` at `text-h1 md:text-h1-md` and labels the section. `cta_band_body` renders under it at `text-base md:text-lg`, 90% opacity.
- The button renders only with `cta_band_cta_url`. Its label is `cta_band_cta_text`, else the localized `homepage.cta.shop_now`. `cta_band_cta_style`:
  - `outline` (default): an outline button in the band text colour, so it reads on the default primary-colour band.
  - `primary`: filled with the primary colour. On the default band it matches the background, so it needs a background colour or image.
  - `secondary`: the quiet bordered button, drawn in the band text colour with a transparent background, so it reads on any band colour.
- Links in the band, the button included, draw their focus ring in the band text colour (a `--cta-band-fg` custom property, so a filled primary button's white label does not set it); the theme's default ring is the primary colour, which matches the default band.
- `cta_band_align`: `left` (default) or `center`. Content sits in a `max-w-2xl` column; centring centres the column, the text, and the badge.

## Figma Component

Recommended component name:

```text
Homepage/CTA Band
```

Recommended reference frame names:

```text
cta-band-desktop
cta-band-tablet
cta-band-mobile
```

Recommended component properties:

| Property | Type | Maps To |
| --- | --- | --- |
| `show` | Boolean | `show_cta_band` |
| `heading` | Text | `cta_band_heading` |
| `body` | Text | `cta_band_body` |
| `badge_image` | Instance swap / image | `cta_band_badge_image` |
| `badge_alt` | Text | `cta_band_badge_alt` |
| `background_image` | Image fill | `cta_band_bg_image` |
| `overlay_color` | Color | `cta_band_overlay_color` |
| `overlay_opacity` | Number | `cta_band_overlay_opacity` |
| `cta_text` | Text | `cta_band_cta_text` |
| `cta_url` | Text | `cta_band_cta_url` |
| `cta_style` | Variant | `cta_band_cta_style` |
| `align` | Variant | `cta_band_align` |
| `background_color` | Color | `cta_band_bg_color` |
| `text_color` | Color | `cta_band_text_color` |

## Setting Map

| Key | Type | Default | Figma Property | Values / Limits | Notes |
| --- | --- | --- | --- | --- | --- |
| `show_cta_band` | `checkbox` | `false` | `show` | `true`, `false` | Lives in `Homepage > Sections`. |
| `cta_band_heading` | `text` | empty | `heading` | Max 100 chars | Required to go live. |
| `cta_band_body` | `text` | empty | `body` | Max 250 chars | Optional line. |
| `cta_band_badge_image` | `image_picker` | empty | `badge_image` | Image | Seal or icon above the heading. |
| `cta_band_badge_alt` | `text` | empty | `badge_alt` | Max 120 chars | Empty makes the badge decorative. |
| `cta_band_bg_image` | `image_picker` | empty | `background_image` | Image | Decorative, under the overlay. |
| `cta_band_overlay_color` | `color` | empty | `overlay_color` | Color | Empty renders black. |
| `cta_band_overlay_opacity` | `range` | `40` | `overlay_opacity` | 0–100, step 5, unit `%` | Only with a background image. |
| `cta_band_cta_text` | `text` | empty | `cta_text` | Max 40 chars | Localized "Shop now" fallback; listed in `LOCALIZED_DEFAULT_OVERRIDE_SETTINGS`. |
| `cta_band_cta_url` | `url` | empty | `cta_url` | Max 500 chars | Button hidden without it. |
| `cta_band_cta_style` | `select` | `outline` | `cta_style` | `primary`, `secondary`, `outline` | The three-way style Image with Text introduced. |
| `cta_band_align` | `select` | `left` | `align` | `left`, `center` | |
| `cta_band_bg_color` | `color` | empty | `background_color` | Color | Empty renders the primary colour. |
| `cta_band_text_color` | `color` | empty | `text_color` | Color | Empty renders white. |

## Layout Details

| Element | Current Implementation |
| --- | --- |
| Section | `relative overflow-hidden py-band-y md:py-band-y-md`, inline background and text colour. |
| Background image | `absolute inset-0 w-full h-full object-cover`, lazy, `alt=""`. |
| Overlay | `absolute inset-0`, inline colour and opacity, `aria-hidden`. |
| Content | `.container relative`, then a `max-w-2xl` column, `mx-auto text-center` when centred. |
| Badge | `h-16 md:h-20 w-auto max-w-[10rem] object-contain mb-6`. |
| Heading | `h2#cta-band-heading`, `text-h1 md:text-h1-md font-semibold break-words`. |
| Line | `mt-4 text-base md:text-lg opacity-90 break-words`. |
| Button | `mt-8`, `partials/cta_button.html`. |

## Required Figma States

| State | Why It Matters |
| --- | --- |
| Default | Primary-colour band, white heading, line, outline button, left aligned. |
| Background image | Image with overlay, badge, centred text, primary button. |
| Long copy | 100-character heading and 250-character line at 375px. |
| Light band | Light background with dark text; no button. |
| Setup placeholder | Toggle on, no heading, seen in the Theme Editor. |

## Accessibility

- The heading is an `h2` and labels the section.
- The background image is decorative; the badge takes its alt text from `cta_band_badge_alt` or is decorative.
- Text over a background image depends on the overlay for contrast. The default 40% black overlay with white text suits mid-tone photos; a light photo needs a higher opacity.
- The button is a link with a visible label; its focus ring takes the band text colour.
- A light brand colour with the default white text gives white on a light band, as Promo Banner does; set a text colour in that case.

## Performance

- Up to two lazy-loaded images. No JavaScript.

## QA Checklist

Fixture ids refer to [`docs/qa-fixtures.md`](../qa-fixtures.md). Check the placeholder state from the Theme Editor or a preview link; it never renders on the live storefront.

- Verify at desktop 1440px, tablet 768px, and mobile 390px and 375px.
- Confirm the default band: primary-colour background, white heading and line, outline button with the localized label, left aligned (FX-S28).
- Confirm the image band: background image under a 60% slate overlay, badge with alt text, centred 100-character heading and 250-character line with no overflow at 375px, primary button with custom text (FX-S29).
- Confirm the light band shows dark text on a light background, the background image uncovered because the overlay opacity is 0, and no button without a URL (FX-S30).
- Confirm the setup placeholder appears in the Theme Editor without a heading, and that the live storefront shows nothing in that state (FX-S31).

## Future Theme Section Migration

| Current Key | Future Instance Setting |
| --- | --- |
| `cta_band_heading` | `section.settings.heading` |
| `cta_band_body` | `section.settings.body` |
| `cta_band_badge_image` | `section.settings.badge_image` |
| `cta_band_badge_alt` | `section.settings.badge_alt` |
| `cta_band_bg_image` | `section.settings.background_image` |
| `cta_band_overlay_color` | `section.settings.overlay_color` |
| `cta_band_overlay_opacity` | `section.settings.overlay_opacity` |
| `cta_band_cta_text` | `section.settings.cta_text` |
| `cta_band_cta_url` | `section.settings.cta_url` |
| `cta_band_cta_style` | `section.settings.cta_style` |
| `cta_band_align` | `section.settings.align` |
| `cta_band_bg_color` | `section.settings.background_color` |
| `cta_band_text_color` | `section.settings.text_color` |

`show_cta_band` should become section presence once merchants can add, remove, reorder, and duplicate section instances. Promo Banner and CTA Band then become one band section with an image option.

## Implementation Gaps Exposed

- One button only; a second, quieter link has no slot.
- No separate mobile background image; the one image crops with `object-cover`.
- The band has one fixed position at the end of the homepage.
