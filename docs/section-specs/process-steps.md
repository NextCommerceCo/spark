# Process Steps Section Spec

Status: first-pass section authoring unit for the Spark Figma component library.

The Process Steps section shows a numbered sequence of two to five steps: how it works, how the subscription works, from order to doorstep. Steps can sit side by side, stack as a list with the number at the side, or alternate image and text rows.

## Module Summary

| Field | Value |
| --- | --- |
| Stable slug | `process-steps` |
| Merchant label | Process Steps |
| Current Interface | Global Theme Settings under `show_process_steps` and `process_steps_*` |
| Current Implementation | `partials/section_process_steps.html`, one slot per `partials/process_step_item.html` include, heading through `partials/section_heading.html`, button through `partials/cta_button.html` |
| Included from | `templates/index.html`, after Image with Text and before On Sale |
| Settings groups | `Homepage > Sections`, `Homepage Content > Process Steps` |
| Defaults file | `configs/settings_data.json` |
| Design references | `process-steps-desktop`, `process-steps-tablet`, `process-steps-mobile` |
| Runtime JS | None |
| App hooks | None |

## Current Render Contract

- The section renders only when `settings.show_process_steps` is true.
- A step renders only when `process_steps_step_<n>_title` has words; a title of only spaces counts as empty. The section goes live only when at least two steps pass that test: one step is not a process. The same test counts the steps for the row columns.
- With the toggle on and fewer than two titled steps, the section renders the setup placeholder (dashed border, a heading bar and three step blocks, pointer to the settings location), only in the Theme Editor or a theme preview. Live visitors see nothing.
- The steps are an ordered list (`ol` with `role="list"`). With `process_steps_show_numbers` on (default), each step shows its number in a 40px bordered square. The number comes from a CSS counter over the rendered steps, so an empty slot leaves no gap: slots 1, 3 and 4 show as 1, 2 and 3. The square is `aria-hidden`; the list itself gives the order to screen readers.
- `process_steps_layout`:
  - `row` (default): one column on mobile; from 768px two columns for two steps, else three; from 1024px one column per step, up to five. Each step stacks image, number, title and text.
  - `list`: a `max-w-3xl` column of steps, each with the number at the left, the title and text in the middle, and the image as a thumbnail at the right (96px wide, 160px from 768px).
  - `alternating`: a step with an image is a two-column row from 768px, image first; every even step puts the image on the right. A step without an image renders as text only. Rows are spaced by the section spacing tokens.
- `process_steps_image_ratio` (`square` default, `landscape` 4:3, `portrait` 4:5) applies to every step image. Images are decorative (`alt=""`): the title carries the meaning.
- The heading row is optional: an eyebrow, a heading (a heading of only spaces counts as none) through the shared heading helper (medium, left), and an intro line. Step titles are `h3` under a heading and `h2` without one.
- The button renders under the steps only with `process_steps_cta_url`. Its label is `process_steps_cta_text`, else the localized `homepage.cta.shop_now`. Style is the three-way `primary` (default), `secondary`, `outline`; outline follows the text colour.
- Background colour and text colour apply only when set. With a text colour, links in the section draw their focus ring in it (a `--process-steps-fg` custom property), and a `secondary` button takes the text colour on a transparent background, as in CTA Band. A background colour without a text colour keeps the default slate text, so a dark background needs a text colour too. The text colour reaches the heading, eyebrow, numbers, titles and text; the heading and titles carry it inline.
- There is no client-side behavior and no GraphQL dependency.

## Figma Component

Recommended component name:

```text
Homepage/Process Steps
```

Recommended reference frame names:

```text
process-steps-desktop
process-steps-tablet
process-steps-mobile
```

Recommended component properties:

| Property | Type | Maps To |
| --- | --- | --- |
| `show` | Boolean | `show_process_steps` |
| `eyebrow` | Text | `process_steps_eyebrow` |
| `heading` | Text | `process_steps_heading` |
| `intro` | Text | `process_steps_intro` |
| `layout` | Variant | `process_steps_layout` |
| `show_numbers` | Boolean | `process_steps_show_numbers` |
| `image_ratio` | Variant | `process_steps_image_ratio` |
| `step_<n>_image` | Image | `process_steps_step_<n>_image` |
| `step_<n>_title` | Text | `process_steps_step_<n>_title` |
| `step_<n>_body` | Text | `process_steps_step_<n>_body` |
| `cta_text` | Text | `process_steps_cta_text` |
| `cta_url` | Text | `process_steps_cta_url` |
| `cta_style` | Variant | `process_steps_cta_style` |
| `background_color` | Color | `process_steps_bg_color` |
| `text_color` | Color | `process_steps_text_color` |

## Setting Map

| Key | Type | Default | Figma Property | Values / Limits | Notes |
| --- | --- | --- | --- | --- | --- |
| `show_process_steps` | `checkbox` | `false` | `show` | `true`, `false` | Lives in `Homepage > Sections`. |
| `process_steps_eyebrow` | `text` | empty | `eyebrow` | Max 60 chars | |
| `process_steps_heading` | `text` | empty | `heading` | Max 80 chars | Optional; labels the section. |
| `process_steps_intro` | `text` | empty | `intro` | Max 250 chars | |
| `process_steps_layout` | `select` | `row` | `layout` | `row`, `list`, `alternating` | Every layout stacks on mobile. |
| `process_steps_show_numbers` | `checkbox` | `true` | `show_numbers` | `true`, `false` | Numbers count rendered steps. |
| `process_steps_image_ratio` | `select` | `square` | `image_ratio` | `square`, `landscape`, `portrait` | |
| `process_steps_step_<n>_image` | `image_picker` | empty | `step_<n>_image` | Image | n = 1..5. |
| `process_steps_step_<n>_title` | `text` | empty | `step_<n>_title` | Max 80 chars | Required for the step to render. |
| `process_steps_step_<n>_body` | `text` | empty | `step_<n>_body` | Max 300 chars | |
| `process_steps_cta_text` | `text` | empty | `cta_text` | Max 40 chars | Localized "Shop now" fallback; listed in `LOCALIZED_DEFAULT_OVERRIDE_SETTINGS`. |
| `process_steps_cta_url` | `url` | empty | `cta_url` | Max 500 chars | Button hidden without it. |
| `process_steps_cta_style` | `select` | `primary` | `cta_style` | `primary`, `secondary`, `outline` | |
| `process_steps_bg_color` | `color` | empty | `background_color` | Color | |
| `process_steps_text_color` | `color` | empty | `text_color` | Color | Empty renders slate-800 titles and numbers, slate-600 text. |

## Layout Details

| Element | Current Implementation |
| --- | --- |
| Section | `py-section-y md:py-section-y-md`, optional inline background and text colour. |
| Eyebrow | `text-xs font-semibold uppercase tracking-wide`. |
| Heading | `partials/section_heading.html`, `id="process-steps-heading"`. |
| Intro | `max-w-2xl mb-8`, pulled up under the heading. |
| Row list | `grid grid-cols-1 gap-content-md md:gap-content-lg`, columns as above. |
| List list | `max-w-3xl flex flex-col gap-content-md`; each step `flex gap-content`. |
| Alternating list | `flex flex-col gap-section-y md:gap-section-y-md`; each step with an image `grid md:grid-cols-2 items-center`. |
| Number | `w-10 h-10 border border-current font-semibold`, CSS counter content. |
| Title | `text-h3 font-semibold mb-2`. |
| Image | Ratio box, `rounded-card`, `object-cover`. |
| Button | `mt-10`, `partials/cta_button.html`. |

## Required Figma States

| State | Why It Matters |
| --- | --- |
| Row | Three steps with numbers, heading, intro and button. |
| Row, five steps | The widest row. |
| List | Numbers at the side, thumbnails at the right, a long step. |
| Alternating | Image sides switching, plus a step without an image. |
| Numbers off | Steps without the number square. |
| Custom background and text colour | Dark background with light numbers and text. |
| Setup placeholder | Toggle on with one titled step, seen in the Theme Editor. |

## Accessibility

- Steps are an ordered list with `role="list"`, which keeps list semantics in Safari when the list marker is removed. The number squares are `aria-hidden`.
- Step titles are headings (`h3` under the section heading, else `h2`).
- Images are decorative.
- The button is a link with a visible label.

## Performance

- Up to five lazy-loaded images. No JavaScript.

## QA Checklist

Fixture ids refer to [`docs/qa-fixtures.md`](../qa-fixtures.md). Check the placeholder state from the Theme Editor or a preview link; it never renders on the live storefront.

- Verify at desktop 1440px, tablet 768px, and mobile 390px and 375px.
- Confirm the default row: three numbered steps in three columns from 768px, heading, intro, and a primary "Shop now" button (FX-S32).
- Confirm the list on a dark background: numbers 1 to 4 with no gap for the empty slot 2, landscape thumbnails at the right that keep their ratio at 375px, the 80-character title and 300-character body wrapping, and an outline button in the light text colour (FX-S33).
- Confirm the alternating layout without numbers: from 768px the image on the left of row 1 and on the right of rows 2 and 4, row 3 as text only, everything stacked on mobile (FX-S34).
- Confirm the setup placeholder appears in the Theme Editor with only one titled step, and that the live storefront shows nothing in that state (FX-S35).

## Future Theme Section Migration

| Current Key | Future Instance Setting |
| --- | --- |
| `process_steps_eyebrow` | `section.settings.eyebrow` |
| `process_steps_heading` | `section.settings.heading` |
| `process_steps_intro` | `section.settings.intro` |
| `process_steps_layout` | `section.settings.layout` |
| `process_steps_show_numbers` | `section.settings.show_numbers` |
| `process_steps_image_ratio` | `section.settings.image_ratio` |
| `process_steps_step_<n>_image` | `section.blocks[n].settings.image` |
| `process_steps_step_<n>_title` | `section.blocks[n].settings.title` |
| `process_steps_step_<n>_body` | `section.blocks[n].settings.body` |
| `process_steps_cta_text` | `section.settings.cta_text` |
| `process_steps_cta_url` | `section.settings.cta_url` |
| `process_steps_cta_style` | `section.settings.cta_style` |
| `process_steps_bg_color` | `section.settings.background_color` |
| `process_steps_text_color` | `section.settings.text_color` |

`show_process_steps` should become section presence once merchants can add, remove, reorder, and duplicate section instances. Each numbered slot becomes one step block, so the five-step cap goes away. Until then the section has one fixed position, after Image with Text.

## Implementation Gaps Exposed

- Step text is plain; it cannot carry a link or emphasis.
- The heading row has no size or alignment setting; it uses the medium left heading.
- One image ratio applies to every step.
- The alternating layout counts sides by rendered step, so a text-only step still takes its turn.
