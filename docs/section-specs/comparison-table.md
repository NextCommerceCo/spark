# Comparison Table Section Spec

Status: first-pass section authoring unit for the Spark Figma component library.

The Comparison Table section shows a feature matrix: this product against the usual alternatives, or one plan against another. Up to three value columns and six rows; each value is a check, a cross, or short text.

## Module Summary

| Field | Value |
| --- | --- |
| Stable slug | `comparison-table` |
| Merchant label | Comparison Table |
| Current Interface | Global Theme Settings under `show_comparison_table` and `comparison_table_*` |
| Current Implementation | `partials/section_comparison_table.html`; one `partials/comparison_table_head.html` include per column, one `partials/comparison_table_row.html` include per row, one `partials/comparison_table_cell.html` include per value; heading through `partials/section_heading.html`, button through `partials/cta_button.html` |
| Included from | `templates/index.html`, after Process Steps and before On Sale |
| Settings groups | `Homepage > Sections`, `Homepage Content > Comparison Table` |
| Defaults file | `configs/settings_data.json` |
| Design references | `comparison-table-desktop`, `comparison-table-tablet`, `comparison-table-mobile` |
| Runtime JS | None |
| App hooks | None |

## Current Render Contract

- The section renders only when `settings.show_comparison_table` is true.
- A column renders only when `comparison_table_column_<m>_label` has words, and a row only when `comparison_table_row_<n>_label` has words; a label of only spaces counts as empty. The section goes live with at least two columns and one row. The same test decides which header cells, rows, and value cells render, so a skipped column drops out of every row.
- With the toggle on and fewer than two columns or no row, the section renders the setup placeholder (dashed border, a heading bar and four rows of blocks, pointer to the settings location), only in the Theme Editor or a theme preview. Live visitors see nothing.
- The table is a real `<table>`: column labels are `<th scope="col">`, row labels `<th scope="row">`, and the top-left cell is an empty `<td>`.
- A value of `yes` renders a check icon and `no` a cross icon, each with visually hidden text (`homepage.comparison_table.yes`, "Included", and `homepage.comparison_table.no`, "Not included"). The match ignores case and spaces, so `YES` and ` No ` count. Anything else renders as text; an empty value renders an empty cell.
- The table sits in a scroll box (`role="region"`, `tabindex="0"`) named by `homepage.comparison_table.label` ("Comparison"); the section itself is named by its heading, so the two landmarks have different names unless the heading is that same word. Cells wrap long unbroken values (`overflow-wrap: anywhere`), so a model number does not force a two-column table to scroll. Row labels keep at least 8rem and value columns 6rem, so at 375px a two-column table fits and a three-column table scrolls inside the box instead of widening the page. The box is `relative`, so the visually hidden text stays inside it.
- `comparison_table_highlight` (`none` default, `1`, `2`, `3`; a saved number counts the same as its string) tints that column with the text colour at 6% opacity and gives its header a 2px top border in the text colour, else the primary colour. A highlight on a column that does not render shows nowhere.
- Rules between rows use the theme border colour, or the text colour at 30% when a text colour is set (a `--comparison-table-rule` custom property).
- The heading row is optional: a heading through the shared heading helper (medium, left; a heading of only spaces counts as none) and an intro line.
- The button renders under the table only with `comparison_table_cta_url`. Its label is `comparison_table_cta_text`, else the localized `homepage.cta.shop_now`. Style is the three-way `primary` (default), `secondary`, `outline`; outline follows the text colour.
- Background colour and text colour apply only when set. With a text colour, the heading carries it inline, links and the scroll box draw their focus ring in it, and a `secondary` button takes it on a transparent background, as in CTA Band. A background colour without a text colour keeps the default slate text, so a dark background needs a text colour too.
- There is no client-side behavior and no GraphQL dependency.

## Figma Component

Recommended component name:

```text
Homepage/Comparison Table
```

Recommended reference frame names:

```text
comparison-table-desktop
comparison-table-tablet
comparison-table-mobile
```

Recommended component properties:

| Property | Type | Maps To |
| --- | --- | --- |
| `show` | Boolean | `show_comparison_table` |
| `heading` | Text | `comparison_table_heading` |
| `intro` | Text | `comparison_table_intro` |
| `column_<m>_label` | Text | `comparison_table_column_<m>_label` |
| `highlight` | Variant | `comparison_table_highlight` |
| `row_<n>_label` | Text | `comparison_table_row_<n>_label` |
| `row_<n>_col_<m>` | Text | `comparison_table_row_<n>_col_<m>` |
| `cta_text` | Text | `comparison_table_cta_text` |
| `cta_url` | Text | `comparison_table_cta_url` |
| `cta_style` | Variant | `comparison_table_cta_style` |
| `background_color` | Color | `comparison_table_bg_color` |
| `text_color` | Color | `comparison_table_text_color` |

## Setting Map

| Key | Type | Default | Figma Property | Values / Limits | Notes |
| --- | --- | --- | --- | --- | --- |
| `show_comparison_table` | `checkbox` | `false` | `show` | `true`, `false` | Lives in `Homepage > Sections`. |
| `comparison_table_heading` | `text` | empty | `heading` | Max 80 chars | Optional; names the section. |
| `comparison_table_intro` | `text` | empty | `intro` | Max 250 chars | |
| `comparison_table_column_<m>_label` | `text` | empty | `column_<m>_label` | Max 40 chars | m = 1..3. Required for the column to render. |
| `comparison_table_highlight` | `select` | `none` | `highlight` | `none`, `1`, `2`, `3` | |
| `comparison_table_row_<n>_label` | `text` | empty | `row_<n>_label` | Max 80 chars | n = 1..6. Required for the row to render. |
| `comparison_table_row_<n>_col_<m>` | `text` | empty | `row_<n>_col_<m>` | Max 40 chars | `yes`, `no`, or short text. |
| `comparison_table_cta_text` | `text` | empty | `cta_text` | Max 40 chars | Localized "Shop now" fallback; listed in `LOCALIZED_DEFAULT_OVERRIDE_SETTINGS`. |
| `comparison_table_cta_url` | `url` | empty | `cta_url` | Max 500 chars | Button hidden without it. |
| `comparison_table_cta_style` | `select` | `primary` | `cta_style` | `primary`, `secondary`, `outline` | |
| `comparison_table_bg_color` | `color` | empty | `background_color` | Color | |
| `comparison_table_text_color` | `color` | empty | `text_color` | Color | Empty renders slate text and theme-border rules. |

## Layout Details

| Element | Current Implementation |
| --- | --- |
| Section | `py-section-y md:py-section-y-md`, optional inline background and text colour, custom properties `--comparison-table-accent`, `--comparison-table-fg`, `--comparison-table-rule`. |
| Heading | `partials/section_heading.html`, `id="comparison-table-heading"`. |
| Intro | `max-w-2xl mb-8`, pulled up under the heading. |
| Scroll box | `relative overflow-x-auto`, focus ring in the accent colour. |
| Table | `w-full border-collapse text-base`. |
| Column header | `p-3 md:p-4 min-w-[6rem] text-center align-bottom font-semibold`, 2px bottom rule. |
| Row label | `p-3 md:p-4 min-w-[8rem] text-left font-medium`, 1px bottom rule. |
| Value cell | `p-3 md:p-4 text-center`, 20px check or cross icon in the text colour. |
| Highlight | cell background `var(--comparison-table-tint)`, set on the section as `color-mix(in srgb, currentColor 6%, transparent)` in the inline style so no `color-mix()` reaches `main.css`; the header adds `border-t-2`. No positioned cells or pseudo-elements, which collapsed-border tables handle inconsistently. |
| Button | `mt-10`, `partials/cta_button.html`. |

## Required Figma States

| State | Why It Matters |
| --- | --- |
| Two columns, first highlighted | The common "us against them" table; fits mobile without scrolling. |
| Three columns, six rows | The largest table; scrolls inside its box on mobile. |
| Long row label and long values | Wrapping inside cells. |
| Dark background with light text | Tint, rules, and button in the text colour. |
| No heading | The scroll box takes the localized name. |
| Setup placeholder | Toggle on with one column, seen in the Theme Editor. |

## Accessibility

- Column and row labels are header cells with `scope`, so screen readers announce both for each value.
- Check and cross icons are `aria-hidden` with visually hidden "Included" and "Not included" text.
- The scroll box is a named, focusable region, so keyboard users can scroll a wide table. Its labels ("Comparison", "Included", "Not included") are translated in all eleven locales.
- The highlight is decoration only; the column label carries the meaning.

## Performance

- No images and no JavaScript. Up to 18 value cells.

## QA Checklist

Fixture ids refer to [`docs/qa-fixtures.md`](../qa-fixtures.md). Check the placeholder state from the Theme Editor or a preview link; it never renders on the live storefront.

- Verify at desktop 1440px, tablet 768px, and mobile 390px and 375px.
- Confirm two columns with column 1 tinted and top-bordered, checks and crosses, text values, and a primary "Shop now" button; at 375px the table fits without scrolling (FX-S36).
- Confirm three columns and six rows on a dark background: light text, light rules, column 2 highlighted, the 80-character row label and 40-character values wrapping, a secondary button with a light label; at 375px the table scrolls inside its box and the page does not scroll sideways (FX-S37).
- Confirm columns 1 and 3 only, rows 1, 3, and 6 only, no highlight, `YES` and ` No ` read as a check and a cross, an empty value in column 3 of row 3 as an empty cell, and the scroll box named "Comparison" (FX-S38).
- Confirm the setup placeholder appears in the Theme Editor with one column, and that the live storefront shows nothing in that state (FX-S39).

## Future Theme Section Migration

| Current Key | Future Instance Setting |
| --- | --- |
| `comparison_table_heading` | `section.settings.heading` |
| `comparison_table_intro` | `section.settings.intro` |
| `comparison_table_column_<m>_label` | `section.settings.column_<m>_label` |
| `comparison_table_highlight` | `section.settings.highlight` |
| `comparison_table_row_<n>_label` | `section.blocks[n].settings.label` |
| `comparison_table_row_<n>_col_<m>` | `section.blocks[n].settings.col_<m>` |
| `comparison_table_cta_text` | `section.settings.cta_text` |
| `comparison_table_cta_url` | `section.settings.cta_url` |
| `comparison_table_cta_style` | `section.settings.cta_style` |
| `comparison_table_bg_color` | `section.settings.background_color` |
| `comparison_table_text_color` | `section.settings.text_color` |

`show_comparison_table` should become section presence once merchants can add, remove, reorder, and duplicate section instances. Each row becomes one block, so the six-row cap goes away; the three-column cap stays a design limit. Until then the section has one fixed position, after Process Steps.

## Implementation Gaps Exposed

- Values are plain text; a value cannot carry a link, a footnote, or emphasis.
- The row-label column does not stay fixed while a wide table scrolls on mobile.
- The scroll box is a tab stop even when the table fits.
- The highlight has no visible text badge such as "Best value".
