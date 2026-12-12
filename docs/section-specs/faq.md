# FAQ Section Spec

Status: first-pass section authoring unit for the Spark Figma component library.

The FAQ section renders a list of questions that open to show their answers, with a heading and an optional intro line such as a link to the contact page. Each item is a native disclosure (`<details>` and `<summary>`), so it opens and closes with no JavaScript. Use Text Block for a single block of copy that is always visible.

## Module Summary

| Field | Value |
| --- | --- |
| Stable slug | `faq` |
| Merchant label | FAQ |
| Current Interface | Global Theme Settings under `show_faq` and `faq_*` |
| Current Implementation | `partials/section_faq.html`, one slot per `partials/faq_item.html` include |
| Included from | `templates/index.html`, after On Sale and before Promo Banner |
| Settings groups | `Homepage > Sections`, `Homepage Trust > FAQ` |
| Defaults file | `configs/settings_data.json` |
| Design references | `faq-desktop`, `faq-tablet`, `faq-mobile` |
| Runtime JS | None |
| App hooks | None |

## Current Render Contract

- The section renders only when `settings.show_faq` is true.
- An item renders only when `faq_item_<n>_question` has words (a question of only spaces counts as empty) and `faq_item_<n>_answer` still has words once a missing value becomes empty and tags and non-breaking spaces (`&nbsp;`, `&#160;`, `&#xa0;` in any letter case, or the character itself) are stripped, so an editor's empty `<p><br></p>` or a store whose saved settings predate the section counts as no answer. The same test decides whether the section is live and which item is first, so a question without an answer is skipped everywhere. The intro uses the same emptiness test.
- With the toggle on and no slot that has both, the section renders the setup placeholder (dashed border, a heading bar and four ruled question rows, pointer to the settings location), only in the Theme Editor or a theme preview. Live visitors see nothing.
- The heading is `faq_heading`, or the `homepage.heading.faq` translation ("Frequently asked questions") when it is blank. `faq_heading` has no schema default and stays empty in `settings_data.json`, so the store's language decides the fallback.
- `faq_intro` is optional rich text under the heading, rendered with `|safe` under the same rich-text assumption as Text Block.
- `faq_layout`: `stacked` (default) puts the heading and intro above the questions in a `max-w-3xl` column. `split` puts them in the left third and the questions in the right two thirds from 768px; below 768px it stacks.
- `faq_open_first` opens the first item that renders on page load. Every item opens and closes on its own; opening one does not close another.
- Answers are rich text rendered with `|safe` inside `.content-body`, so paragraphs, lists, and links keep their spacing and underlines, and the first and last child lose their outer margin.
- Background colour is applied only when set. Text colour, when set, colours the heading, questions, intro, answers, and their links; the heading and questions carry it inline because the base stylesheet gives every heading its own colour. Inside the intro and answers, links inherit it instead of the brand primary and use it as their focus outline, headings take it through `--body-header-color`, and preformatted blocks keep dark text on their light background.
- No `FAQPage` structured data is emitted: search engines now show FAQ rich results only for a small set of authoritative sites, and markup for content a merchant may repeat elsewhere invites mismatch.
- There is no client-side behavior and no GraphQL dependency.

## Figma Component

Recommended component name:

```text
Homepage/FAQ
```

Recommended reference frame names:

```text
faq-desktop
faq-tablet
faq-mobile
```

Recommended component properties:

| Property | Type | Maps To |
| --- | --- | --- |
| `show` | Boolean | `show_faq` |
| `heading` | Text | `faq_heading` |
| `intro` | Text | `faq_intro` |
| `layout` | Variant | `faq_layout` |
| `open_first` | Boolean | `faq_open_first` |
| `item_<n>_question` | Text | `faq_item_<n>_question` |
| `item_<n>_answer` | Text | `faq_item_<n>_answer` |
| `item_<n>_state` | Variant (closed, open) | Design state only; `open_first` sets the first item's load state |
| `background_color` | Color | `faq_bg_color` |
| `text_color` | Color | `faq_text_color` |

## Setting Map

| Key | Type | Default | Figma Property | Values / Limits | Notes |
| --- | --- | --- | --- | --- | --- |
| `show_faq` | `checkbox` | `false` | `show` | `true`, `false` | Lives in `Homepage > Sections`; hides the whole section when false. |
| `faq_heading` | `text` | empty | `heading` | Max 80 chars | Empty shows the localized "Frequently asked questions". Listed in `LOCALIZED_DEFAULT_OVERRIDE_SETTINGS`. |
| `faq_intro` | `richtext` | empty | `intro` | Max 500 chars | Optional line under the heading. |
| `faq_layout` | `select` | `stacked` | `layout` | `stacked`, `split` | Split applies from 768px. |
| `faq_open_first` | `checkbox` | `false` | `open_first` | `true`, `false` | Opens the first rendered item on load. |
| `faq_item_<n>_question` | `text` | empty | `item_<n>_question` | Max 150 chars | n = 1..10. Needs an answer to render. |
| `faq_item_<n>_answer` | `richtext` | empty | `item_<n>_answer` | Max 1000 chars | Needs a question to render. |
| `faq_bg_color` | `color` | empty | `background_color` | Color | Empty renders the page background. |
| `faq_text_color` | `color` | empty | `text_color` | Color | Empty renders a `text-slate-800` heading and questions and `text-slate-600` intro and answers. |

## Layout Details

| Element | Current Implementation |
| --- | --- |
| Section | `py-section-y md:py-section-y-md`, optional inline background and text colour, `aria-labelledby` the heading. |
| Container | Shared `.container`; `max-w-3xl` column when stacked, `md:grid md:grid-cols-3 md:gap-x-content-lg` when split. |
| Heading | `h2`, `text-h2 font-semibold break-words`, `mb-4` above an intro. The heading block has `mb-8`, `md:mb-0` when split. |
| Intro | `.content-body`, body size, `text-slate-600`; with a text colour, 90% opacity, links in that colour with a matching focus outline, and `--body-header-color` set to it. |
| Item list | `border-t border-border`; spans two columns when split. |
| Item | `details`, `border-b border-border`. |
| Question | `summary`, `flex items-start justify-between gap-4 py-4`, `text-base md:text-lg font-semibold break-words`, browser marker removed. |
| Icon | `partials/icons/chevron-down.html`, rotates 180° when open (transition only without reduced motion), `aria-hidden`. |
| Answer | `.content-body pb-5 pr-8`, body size, coloured like the intro. |

## Required Figma States

| State | Why It Matters |
| --- | --- |
| Default | Fallback heading, intro with a link, five closed questions, stacked: the shipped composition. |
| One open | An open item with a multi-paragraph answer and a list. |
| Split | Heading and intro beside the questions at desktop and tablet; stacked at mobile. |
| Long copy | A 150-character question and a 1000-character answer at 375px. |
| Custom background and text colour | Dark background with light text, including the intro link and a focused question. |
| Setup placeholder | Toggle on, no slot with both a question and an answer, seen in the Theme Editor. |

## Accessibility

- The heading is an `h2` and labels the section. Questions are `summary` elements, which assistive technology announces as expandable buttons with their open state; they are not headings.
- Disclosures are native, so Tab reaches each question, Enter and Space toggle it, and the open state survives with JavaScript off.
- Each question row is at least 56px tall, above the 44px touch target.
- Questions and the links in the intro and answers keep the theme's focus-visible outline and take the text colour as the outline colour when one is set. A dark background therefore needs a light text colour, as in every Spark section with merchant colours.
- The chevron is decorative; its rotation animates only when the visitor has not asked for reduced motion.

## Performance

- No images, no JavaScript, no per-user data. Answers are in the HTML whether open or closed, so on-page search finds them.

## QA Checklist

Fixture ids refer to [`docs/qa-fixtures.md`](../qa-fixtures.md). Check the placeholder state from the Theme Editor or a preview link; it never renders on the live storefront.

- Verify at desktop 1440px, tablet 768px, and mobile 390px and 375px.
- Confirm the default composition: the localized heading, the intro link, five closed questions stacked in one column; the 150-character question and 1000-character answer in item 3 wrap without widening the page when opened, and its list and link keep their spacing (FX-S20).
- Open and close an item with a mouse, then with Tab and Enter, and confirm the chevron turns (FX-S20).
- Confirm the split layout from 768px and the stacked layout below it; the question without an answer in slot 1 is skipped and slot 2 is open on load (FX-S21).
- Confirm the dark background and light text colour reach the heading, questions, answers, item 4's answer heading, and the intro and answer links, and Tab to a question and to a link to confirm their focus outlines take the text colour (FX-S21).
- Confirm the setup placeholder appears in the Theme Editor with the toggle on and only questions set, one of them with an editor-empty `<p><br></p>` answer, and that the live storefront shows nothing in that state (FX-S22).

## Future Theme Section Migration

| Current Key | Future Instance Setting |
| --- | --- |
| `faq_heading` | `section.settings.heading` |
| `faq_intro` | `section.settings.intro` |
| `faq_layout` | `section.settings.layout` |
| `faq_open_first` | `section.settings.open_first` |
| `faq_item_<n>_question` | `section.blocks[n].settings.question` |
| `faq_item_<n>_answer` | `section.blocks[n].settings.answer` |
| `faq_bg_color` | `section.settings.background_color` |
| `faq_text_color` | `section.settings.text_color` |

`show_faq` should become section presence once merchants can add, remove, reorder, and duplicate section instances. Each numbered slot becomes one item block, so the ten-slot cap goes away. Until then the list has one fixed position, after On Sale.

## Implementation Gaps Exposed

- An answer needs words: one that holds only an image or an embed is treated as empty and its question is skipped.
- One fixed position and shared content: a product FAQ on the PDP needs section instances or product metadata. A custom page template can include this partial, but it shows the same questions.
- No grouping or search; ten questions is the cap.
