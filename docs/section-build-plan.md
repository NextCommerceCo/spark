# Tier 1 Section Build Plan

Ordered scope for the Tier 1 homepage section partials that were
`unshipped` in the [section roster](section-roster.md), plus two commerce
components that sit outside the roster. Each section shipped as its own
branch and PR, in the order below.

Status: Wave 1 (rows 1-5) shipped in Spark 1.7.0 and Wave 2 (rows 6-7) in
Spark 1.8.0.

## Ground rules every section follows

These come from the existing contract and apply to every item below. They are
listed once so the per-section entries only state what differs.

- **Authoring unit.** One partial `partials/section_<name>.html`, one Theme
  Settings group under `Homepage`, a `show_<name>` toggle in
  `Homepage > Sections` (off by default, so existing stores are unchanged),
  matching keys in `configs/settings_data.json`, a spec in
  `docs/section-specs/<name>.md`, QA fixtures in `docs/qa-fixtures.md` and
  `tests/fixtures/qa-fixtures.json`, and rows in
  `docs/theme-settings-partials.md`, `docs/section-roster.md`,
  `docs/section-specs/README.md`, `docs/figma-section-library-plan.md`, and
  `CHANGELOG.md`. Text Block (#81) is the reference PR for the file set. The
  spec includes the Figma component name, properties, and setting map, as the
  other specs do.
- **Tokens, not literals.** `py-section-y md:py-section-y-md` (or the band
  tokens for full-bleed bands), `gap-content*`, `rounded-card`,
  `rounded-control`, `text-h1`/`text-h2`/`text-h3`, `border-border`.
- **Shared helpers.** `partials/section_heading.html` for heading size and
  alignment where the section has a heading row, `partials/cta_button.html`
  for every button. The heading helper hardcodes `text-slate-800`, so the
  first section that uses it gains an optional `heading_color` argument (inline
  colour when set, existing class otherwise); existing callers are unchanged.
- **CTA style.** New sections use the single three-way `*_cta_style` select
  (`primary`, `secondary`, `outline`) that Image with Text introduced. This
  settles the open question in `image-text.md`; the four older sections with
  CTAs (Hero, Featured Product, Featured Products, Promo Banner) keep their
  `*_cta_style` + `*_cta_outline` pair until a separate migration.
- **Colours.** `*_bg_color` and `*_text_color`, applied only when set, with
  the heading carrying the text colour inline (the Image with Text pattern).
- **Live vs placeholder.** A section goes live only when it has the content
  that makes it meaningful (stated per section). Otherwise the setup
  placeholder renders, gated on
  `request.is_setting_preview or request.COOKIES.preview_theme`, with a
  `homepage.placeholder.<name>` key in all 11 locale files.
- **Localized fallbacks.** A setting whose fallback is a translated string has
  no schema default, stays empty in `settings_data.json`, and is added to
  `LOCALIZED_DEFAULT_OVERRIDE_SETTINGS` in
  `tests/test_localization_contracts.py`.
- **Ranges.** Every `range` setting carries `min`, `max`, a positive `step`,
  and `unit` (empty for counts); `scripts/check-settings-parity.py` rejects
  one without a step. The platform appends the unit when it renders the
  page, to the bare number in `settings_data.json` and to a Theme Editor save
  alike (a save stores a float, so 30 can render as `30.0%`). A template
  therefore never appends the unit again, writes `|default` fallbacks with the
  unit, and handles `0` itself: the platform skips falsy values, so `0`
  arrives without its unit. `tests/test_range_settings.py` (#92) enforces
  this.
- **Alignment.** `DESIGN.md` reserves centred text for empty states and the
  footer. New sections default to `left`; `center` stays an option.
- **Repeated items are numbered slots.** Spark has no repeating blocks and no
  section instances. Lists become `<prefix>_<n>_*` settings with a fixed
  maximum; an item renders only when its required fields are set, and the
  same predicate decides rendering, counting, and which item is first; the
  layout counts rendered items rather than the slot maximum. Maximums are
  kept low because every slot is several more fields in the Theme Editor.
  This reverses the deferral recorded in #30, which held FAQ and
  testimonials for platform sections support: merchants need these sections
  now, and each spec's migration table maps its slots to future
  `section.settings` blocks so the move is mechanical.
- **One instance, fixed position.** Settings are global, so each section has
  one instance at one place in `templates/index.html`. The partials read only
  `settings.*`, so a custom page template (`templates/pages/page.<name>.html`)
  can include the same partial and show the same content. Per-product content
  (a product FAQ, product-specific comparisons) waits for section instances
  or product metadata and is out of scope.
- **No JavaScript unless stated.** Every section below except the two
  commerce components is server-rendered DTL and CSS.
- **Gates.** `make verify-theme` green; desktop 1440, tablet 768, and mobile
  375 and 390 screenshots of the live and placeholder states in the PR. A PR
  that adds a setting type Spark has not used before, or reads an existing
  type a new way, also confirms it on the keer dev theme after one real Theme
  Editor save: pull `configs/settings_data.json` into scratch and check the
  rendered value, since the platform cleans values at render time.

## Homepage order

New sections slot into the fixed include order where they most often sit on
a D2C homepage:

```
section_hero
section_press_logos        (new, 1)
section_text_block
section_value_props        (new, 2)
section_featured_product
section_featured_products
section_featured_categories
section_image_text
section_process_steps      (new, 6)
section_comparison_table   (new, 7)
section_on_sale
section_testimonials       (new, 4)
section_faq                (new, 3)
section_promo_banner
section_cta_band           (new, 5)
{% app_hook 'home_review_feed' %}
```

## Build order

Lowest risk and broadest use first. Effort: S is under a day, M is one to two
days, each including spec, fixtures, and screenshots.

Two waves. The seven sections took the Homepage group from 88 settings to
289, so the second wave waited for a Theme Editor usability check on the
first.

- **Before the waves:** the Hero and Featured Categories overlay-opacity fix
  (#92) and the Hero and Promo Banner heading-colour fix (#93), both off
  `main`, shipped in Spark 1.7.0.
- **Wave 1 (rows 1-5), Spark 1.7.0.** Released once all five had merged.
- **Checkpoint.** The Theme Editor on a dev theme with every section on,
  judged for length, grouping and labels. Saved values survived a reload.
  The Homepage group read dense at 289 settings, so it was split into five
  menus of 21 to 115 settings (see `theme-settings-partials.md`).
- **Wave 2 (rows 6-7), Spark 1.8.0.** Comparison Table was cut from eight
  rows to six (43 fields to 35) to keep the Homepage group shorter.

| # | Section | Effort | Why this position |
| --- | --- | --- | --- |
| 1 | `section_press_logos` | S | Smallest surface (images and links), no copy layout, proves the slot pattern. |
| 2 | `section_value_props` | M | Most-used row in D2C storefronts; absorbs `section_benefit_grid`. Needs the design-rule decision below. |
| 3 | `section_faq` | S | Native `<details>`, no JS, used on every store. |
| 4 | `section_testimonials` | M | Social proof; needs care so authored quotes do not pose as verified reviews. |
| 5 | `section_cta_band` | S | Closing CTA and guarantee band; reuses the Promo Banner shape. |
| 6 | `section_process_steps` | M | Explainer layout with three layouts. |
| 7 | `section_comparison_table` | M | Largest setting count and the hardest mobile layout. |

The bundle builder and the country/region selector are not in this queue;
see "Tracked separately" below.

### 1. `section_press_logos`

**Purpose.** "As seen in" strip of publication or partner logos, usually right
under the hero.

**Settings (`Homepage Trust > Press Logos`).**

| Key | Type | Notes |
| --- | --- | --- |
| `press_logos_heading` | text, max 60 | Optional small label above the strip. No default copy. |
| `press_logos_logo_<n>_image` | image_picker | n = 1..6. Required for the slot to render. |
| `press_logos_logo_<n>_alt` | text, max 80 | Publication name, used as the image `alt`. |
| `press_logos_logo_<n>_url` | url | Optional link to the article. A logo links only when it also has alt text, so every link has an accessible name; without alt it renders unlinked with `alt=""`. |
| `press_logos_grayscale` | checkbox, default true | Tailwind `grayscale` utility, which `sass-compat` already accepts (the function sits in a custom property). |
| `press_logos_bg_color` | color | |
| `press_logos_text_color` | color | Heading colour, per the colours ground rule. Added at build. |

**Live when** at least one logo image is set.

**Layout.** Single row, logos centred vertically and evenly spaced with a
fixed max height; wraps to two rows below `md`. Logos keep their own
proportions; no boxes.

**Matches** Image with Text's image picker and alt pattern, and Text Block's
quiet heading. No CTA.

### 2. `section_value_props`

**Purpose.** A row of short benefit statements (free shipping, clinically
tested, made in X), each with an optional icon or image. Also covers the
richer "benefit grid" card layout, so `section_benefit_grid` is not built as a
second partial: it is this partial with `media = image` and `style = card`.

**Design-rule conflict.** `DESIGN.md` Anti-Slop rule 1 bans "3-column icon
feature grids". This section is that pattern in its common form. Proposed
resolution, to be decided before build: ship it with defaults that do not
produce the banned look (left-aligned, no icons, 4 columns, hairline top rule
per item instead of centred icon circles), and reword rule 1 to ban centred
icon-circle grids as a default composition, since merchants legitimately need
a benefits row. The rule change lands in the same PR.

**Decided at build:** the proposed resolution. `DESIGN.md` rule 1 now bans
centred icon-circle grids as a default composition, and the shipped defaults
are left-aligned, no media, four columns, and a top rule per item, so the
item style default is `rule` rather than `plain`.

**Settings (`Homepage Content > Value Props`).**

| Key | Type | Notes |
| --- | --- | --- |
| `value_props_eyebrow`, `value_props_heading` | text | Optional heading row via `section_heading.html` (`value_props_heading_size`, `value_props_heading_align`). |
| `value_props_columns` | range 2–4, step 1, unit empty, default 4 | Desktop columns; tablet 2, mobile 1. Capped at the rendered item count. |
| `value_props_media` | select: `none` (default), `icon`, `image` | `icon` renders the image small (40px) above the title; `image` renders it as a card-width image at `value_props_image_ratio`. |
| `value_props_image_ratio` | select: `square`, `landscape`, `portrait` | Used only with `image`. |
| `value_props_style` | select: `plain`, `rule` (default), `card` | `rule` adds a top border per item, `card` a bordered `rounded-card` box. |
| `value_props_align` | select: `left` (default), `center` | |
| `value_props_item_<n>_image` | image_picker | n = 1..6. |
| `value_props_item_<n>_title` | text, max 60 | Required for the slot to render. |
| `value_props_item_<n>_body` | text, max 200 | Plain text, so six items stay scannable. |
| `value_props_item_<n>_url` | url | Optional; wraps the title. |
| `value_props_bg_color`, `value_props_text_color` | color | |

**Live when** at least one item has a title.

**Matches** Featured Products (heading helper, columns range) and Image with
Text (colours, ratio select).

### 3. `section_faq`

**Purpose.** Accordion of questions and answers.

**Settings (`Homepage Trust > FAQ`).**

| Key | Type | Notes |
| --- | --- | --- |
| `faq_heading` | text | Localized fallback "Frequently asked questions" via a new `homepage.heading.faq` key; no schema default, and listed in `LOCALIZED_DEFAULT_OVERRIDE_SETTINGS`. |
| `faq_intro` | richtext, max 500 | Optional line under the heading, for a "still stuck? contact us" link. |
| `faq_layout` | select: `stacked` (default), `split` | `split` puts the heading and intro in a left column and the questions in a right column from `md` up. |
| `faq_open_first` | checkbox, default false | Opens the first rendered item on load. |
| `faq_item_<n>_question` | text, max 150 | n = 1..10. A slot renders only with both a question and an answer. |
| `faq_item_<n>_answer` | richtext, max 1000 | Rendered with `\|safe` under the same rich-text assumption as Text Block. |
| `faq_bg_color`, `faq_text_color` | color | |

**Live when** at least one item has a question and an answer.

**Behaviour.** Native `<details>`/`<summary>`, each item independent, a plus
or chevron icon from `partials/icons/`, `border-border` dividers. Works with
JavaScript off; keyboard and screen readers get native disclosure semantics.

**Structured data.** No `FAQPage` JSON-LD: search engines now show FAQ rich
results only for a small set of authoritative sites, and markup for content a
merchant may also repeat elsewhere invites mismatch. Revisit if that changes.

**Matches** Text Block (heading, intro, colours, width). This is the section
the import crosswalk maps Shopify `collapsible-content` to.

### 4. `section_testimonials`

**Purpose.** Customer quotes, as a grid or a single featured quote.

**Settings (`Homepage Trust > Testimonials`).**

| Key | Type | Notes |
| --- | --- | --- |
| `testimonials_heading` | text | Optional; heading helper with size and align. |
| `testimonials_layout` | select: `grid` (default), `single` | `single` shows the first filled quote large; `grid` shows 3 columns on desktop and a horizontal scroll-snap row on mobile (CSS only, no carousel JS). The row is a named, focusable region (`role="region"`, `aria-label`, `tabindex="0"`) so keyboard users can scroll it, as the PDP gallery does. |
| `testimonials_item_<n>_quote` | text, max 400 | n = 1..6. Required for the slot to render. |
| `testimonials_item_<n>_author` | text, max 60 | |
| `testimonials_item_<n>_detail` | text, max 60 | Role, location, or product bought. |
| `testimonials_item_<n>_image` | image_picker | Optional avatar or product photo. |
| `testimonials_item_<n>_rating` | select: none, 1–5 | Optional stars; `none` by default. |
| `testimonials_style` | select: `plain`, `card` | |
| `testimonials_bg_color`, `testimonials_text_color` | color | |

**Live when** at least one quote is set.

**Guardrail.** These are merchant-authored quotes. The section does not label
them "verified" or aggregate a rating, and the spec says so. Verified reviews
come from the Reviews app through the existing `home_review_feed` hook, which
stays where it is.

**Matches** Featured Products (heading helper, grid) and Text Block (colours).
The roster's `ugc` family also routes here; image-only UGC walls stay a
composed-asset use.

### 5. `section_cta_band`

**Purpose.** A closing band at the end of the page: one headline, an optional
line, one button, optionally a badge image (a guarantee seal) and a
background image. It differs from Promo Banner in sitting last, carrying an
image, and having alignment; it exists as a second band because one Promo
Banner instance cannot sit in two places.

**Settings (`Homepage Promotions > CTA Band`).**

| Key | Type | Notes |
| --- | --- | --- |
| `cta_band_heading` | text, max 100 | Required to go live. |
| `cta_band_body` | text, max 250 | |
| `cta_band_badge_image`, `cta_band_badge_alt` | image_picker, text | Optional seal or icon beside or above the heading. |
| `cta_band_bg_image` | image_picker | Optional background image. |
| `cta_band_overlay_color` | color | Overlay over the background image; default black. |
| `cta_band_overlay_opacity` | range 0–100, step 5, unit `%`, default 40 | Emitted as stored (the platform adds the `%`). |
| `cta_band_cta_text`, `cta_band_cta_url`, `cta_band_cta_style` | text, url, select | Localized "Shop now" fallback (listed in `LOCALIZED_DEFAULT_OVERRIDE_SETTINGS`); button hidden without a URL. |
| `cta_band_align` | select: `left` (default), `center` | |
| `cta_band_bg_color`, `cta_band_text_color` | color | Defaults: primary colour background, white text, as Promo Banner. |

**Live when** the heading is set.

**Matches** Promo Banner (band tokens, colours) and Hero (overlay).

### 6. `section_process_steps`

**Purpose.** A numbered sequence: how it works, how the subscription works,
from order to doorstep.

**Settings (`Homepage Content > Process Steps`).**

| Key | Type | Notes |
| --- | --- | --- |
| `process_steps_eyebrow`, `process_steps_heading`, `process_steps_intro` | text, text, text | Optional heading row. |
| `process_steps_layout` | select: `row` (default), `list`, `alternating` | `row`: steps side by side from `md`; `list`: vertical with number gutter; `alternating`: image/text rows alternating sides (Image with Text grid per step). Every layout stacks on mobile. |
| `process_steps_show_numbers` | checkbox, default true | Renders the step number in an ordered list; numbers come from the list, not settings. |
| `process_steps_step_<n>_image` | image_picker | n = 1..5. Optional per step. |
| `process_steps_step_<n>_title` | text, max 80 | Required for the slot to render. |
| `process_steps_step_<n>_body` | text, max 300 | |
| `process_steps_image_ratio` | select: `square`, `landscape`, `portrait` | |
| `process_steps_cta_text`, `process_steps_cta_url`, `process_steps_cta_style` | | Optional button under the steps. |
| `process_steps_bg_color`, `process_steps_text_color` | color | |

**Live when** at least two steps have titles. One step is not a process.

**Matches** Image with Text (alternating layout reuses its grid and ratio
boxes) and Value Props (item slots).

### 7. `section_comparison_table`

**Purpose.** A feature matrix: this product against the alternatives, one
plan against another.

**Settings (`Homepage Content > Comparison Table`).**

| Key | Type | Notes |
| --- | --- | --- |
| `comparison_table_heading`, `comparison_table_intro` | text | Optional heading row. |
| `comparison_table_column_<m>_label` | text, max 40 | m = 1..3 value columns. A column renders when its label is set; at least two are needed. |
| `comparison_table_highlight` | select: none, 1, 2, 3 | Gives one column the highlight treatment (tinted background and a top border in the primary colour, or in the text colour when one is set; decided at build). |
| `comparison_table_row_<n>_label` | text, max 80 | n = 1..6. Required for the row to render. |
| `comparison_table_row_<n>_col_<m>` | text, max 40 | `yes` renders a check icon, `no` a cross icon (both with visually hidden text), anything else renders as text (for "2 years", "$0"). |
| `comparison_table_cta_text`, `comparison_table_cta_url`, `comparison_table_cta_style` | | Optional button under the table. |
| `comparison_table_bg_color`, `comparison_table_text_color` | color | |

**Live when** two columns and one row are set.

**Markup.** A real `<table>` with `<th scope>` headers, inside a named,
focusable scroll wrapper like the one page-content tables use. Values wrap
(`break-words`); at 375px a two-column table fits without scrolling, and a
three-column table with long values scrolls inside its own box instead of
widening the page.

**Cost note.** 6 rows by 3 columns is 18 value fields plus labels, the
largest group in the theme. The slot limits are not raised without section
instances.

**Matches** Text Block (heading, colours) and the shared table styles added
for page content in #85.

## Tracked separately: commerce components

These change cart behaviour or site chrome and follow different rules (JS,
GraphQL cart mutations, CSRF, the cart drawer), so neither is sequenced behind
the homepage sections. Each gets its own issue, design note, and review before
any code, and each is a component rather than a homepage section. The scope
below is the starting point for those issues.

### Bundle builder (mix and match)

**What it is.** A shopper picks N items from a set of products (any mix of
flavours, kits, or colours) and adds them to the cart together. This is a
**commerce component**, not a homepage section: it adds cart lines, handles
variants and stock, and its price comes from a dashboard Offer.

**Proposed shape.**

- A `<spark-bundle-builder>` Web Component on a dedicated product template,
  `templates/catalogue/product.bundle.html`, so a merchant assigns the
  `bundle` template to a product that represents the bundle offer. Candidate
  products come from a category picker or from product metadata on that
  product; pick-count rules (exact N, or tiers such as 3 / 6 / 12) come from
  settings or metadata.
- Adds all picks in one `addCartLines` call through `SparkCartClient`, which
  today adds one line at a time and needs a multi-line method. Each line
  carries a `properties` entry identifying the bundle so the cart can group
  them.
- **Price is never computed in the theme.** The discount is a dashboard Offer
  with a count condition across the eligible products, which is how
  mix-and-match pricing already works for campaigns. The component shows the
  Offer copy the merchant sets and the cart shows the real price. The
  Dashboard-Theme bridge rule applies: no Offer, no promise.
- Variant children resolve through the same purchasable-identity rule as the
  PDP; sold-out children are disabled, not hidden.

**Open questions before design.** Whether the platform has, or plans, a
native bundle or kit product type that should back this instead of an Offer;
how the cart drawer groups bundle lines; whether removing one line from a
bundle should warn.

**Effort.** L (component, cart client method, template, tests, drawer
grouping).

**Design note:** [`bundle-builder-design.md`](./bundle-builder-design.md). Built:
`templates/catalogue/product.bundle.html` with `<spark-bundle-builder>`, set up in
Theme Settings > Bundle Builder.

### Country/region selector

**What it is.** A combined country, language, and currency switcher that posts
to `core:set-storefront` using the `storefront_geos` global. **Commerce
chrome**, not a section: it belongs in the header (and optionally the footer),
under `Navigation` settings, like the roster's `with_locale_switcher` footer
variant.

**Proposed shape.**

- Renders only when `storefront_geos|length > 1`; otherwise the footer's
  existing separate currency and language selects remain.
- A `<details>`-based disclosure listing each market (country name, currency
  code), with no flag images or icon font.
- Settings: `region_selector_placement` (`header`, `footer`, `both`, `none`).

**CSRF.** `spark-platform.js` already fetches `/csrf/` and rewrites every
hidden token, so cached markup is not by itself a failure. The selector must
still cover a submit before that refresh completes or after it fails, and it
must submit through a path that runs its own handler (the footer's
`this.form.submit()` bypasses submit listeners).

**Effort.** M.

**Design note:** [`region-selector-design.md`](./region-selector-design.md). Built:
`partials/region_selector.html`, placed by `region_selector_placement`.

## Skills and import updates per release

Section PRs stay self-contained. The companion repos change once per Spark
release, after the release tag exists, so the public roster never lists a
section as `shipped` before a tagged Spark has it:

- `NextCommerceCo/skills`: one PR flips the wave's roster rows in
  `next-theme-figma/references/spark-section-roster.json` from `unshipped` to
  `shipped` (tier 0), sets the Spark version, bumps the skill version, and
  runs `render-roster --write` for the markdown twin. `section_benefit_grid`
  leaves the alternates list because Value Props absorbs it.
- `next-theme-import` crosswalk: one PR moves the method hints from `build`
  to `adapt` with a note naming the Spark settings, for `collapsible-content`
  (FAQ) and `multicolumn` (Value Props). `email-signup-banner` and
  `newsletter` stay on `bottomcta` but keep `build`: a newsletter form is not
  a CTA band.

## Fixed before the waves

- Overlay opacity (#92): Hero and Featured Categories appended `%` to a
  `range` value the platform had already rendered with its unit, so the page
  served `opacity: 30%%`, which browsers drop, and the overlay drew solid.
- Heading colour (#93): Hero and Promo Banner set the text colour on the
  container, but the global heading colour overrides it on the heading.

## Out of scope

Tier 2 and 3 sections, `section_specs_table` and `section_promo_banner_2col`
(Tier 1 but narrower), section instances, per-product section content, and
any change to the four older sections' CTA settings.
