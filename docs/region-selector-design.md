# Region Selector Design Note

Status: built. Item 9 of [`section-build-plan.md`](./section-build-plan.md). The plan gives commerce components a design note and review before any code; this is that note. The selector is `partials/region_selector.html`, its switching logic is in `assets/js/spark-platform.js`, and `tests/test_region_selector_render.py` and `tests/js/spark-region-selector.test.js` cover the markup and the CSRF wait.

## What it is

One control that sets country, language, and currency together by posting to `core:set-storefront`, for stores that sell into more than one market. It is header and footer chrome under Navigation settings, not a homepage section.

## What the platform gives the template

- `storefront_geos`: the list of configured markets. Each entry has `country` (`code`, `name`), `language` (ISO 639 code), and `currency` (`code`, `symbol`).
- `geo`: the active market, same shape.
- `request.COUNTRY_CODE`, `request.LANGUAGE_CODE`, `request.CURRENCY_CODE`: the active values.
- `core:set-storefront`: a POST that sets the active market. The documented form sends `csrfmiddlewaretoken`, `country`, `language`, `currency`, and `next` (`{{ language_neutral_url_path }}`).

## What Spark does today

- The footer shows a currency select (posting to `core:set-currency`) and a language select (posting to `set_language`) when the store has more than one of either. Both submit with an inline `onchange="this.form.submit()"`, which bypasses submit listeners and the `/csrf/` refresh wait.
- `partials/footer.html` gates its entire payment-icons + locale row on `settings.pay_icons or currencies and currencies|length > 1 or languages_active_storefront`, which renders an empty bordered row when `pay_icons` is empty and there is only one language.
- `spark-platform.js` fetches `/csrf/` on load and rewrites every hidden `csrfmiddlewaretoken`, so cached markup carries a fresh token once that request finishes.
- `spark-platform.js` also has an `initStorefrontSwitcher()` that listens on `select[name="storefront"]`. No template renders that select, and `core:set-storefront` does not take a `storefront` field, so it is dead code. The selector replaces it.
- Navigation settings have no locale, country, or currency control.

## Proposed shape

- **Rendering rule:** only when `storefront_geos|length > 1`. Otherwise the footer's separate currency and language selects stay as they are. With two or more markets the footer's currency and language selects never render, whatever the placement, because the selector replaces them: the footer gates them on `currencies|length > 1` and `languages_active_storefront|length > 1` today, and gains a `storefront_geos|length < 2` condition. `none` therefore means no market switcher at all; shoppers keep the market the platform assigns. The outer footer bar condition updates so the bordered row renders only when payment icons, the footer region selector, or at least one single-market select actually renders.
- **Markup:** a `<details>` disclosure. The summary shows the active market as text ("United Kingdom · GBP"), and the panel lists every market as its own small form: hidden `country`, `language` and `currency` fields for that market and one submit button. When `storefront_geos` includes more than one language (or two markets share a country and currency, such as Canada EN/CAD and Canada FR/CAD), both the summary and the panel buttons include the language code ("Canada (FR) · CAD") so markets never look identical. No flag images, no icon font, no JavaScript needed to submit.
- **Form:** `method="post"` to `{% url 'core:set-storefront' %}` with `{% csrf_token %}` and `next`. One form per market (a few markets at most) keeps each submit self-contained; the active market is marked `aria-current="true"`.
- **Placement setting:** `region_selector_placement` in Navigation: `header`, `footer`, `both`, `none` (default `footer`, so headers do not change on update). In the header it sits beside the account and cart icons and collapses into `#mobile-nav` below `md`.
- **CSRF:** the form submits natively, so a submit listener runs. The listener holds the submit until the `/csrf/` refresh has settled, retries the refresh once if it failed, and then calls `form.submit()`; each market's values are hidden fields of its own form, so nothing depends on the clicked button. `refreshCSRF()` today catches every error and always resolves, so it must change to resolve `true` after it rewrites the tokens and `false` when the fetch or JSON parse fails, and `spark-platform.js` keeps that promise for the listener to await. Without JavaScript the cached token is used as today.
- **Repeat submits:** while one switch is waiting on the `/csrf/` refresh, every other switch is ignored. One page-level pending flag covers all market forms and the single-market footer selects, so clicking a second market, double-clicking a button, or changing a footer select during the wait does not queue a second POST. The listener calls `preventDefault()` on the extra submits, sets `aria-busy="true"` on the pending form, and sets `aria-disabled="true"` on the other switch buttons. Buttons keep focus and are not given the `disabled` attribute, so keyboard focus does not jump. The wait is capped: `refreshCSRF()` gains an `AbortController` timeout (3 seconds per attempt), and if the refresh and its retry have not settled within 6 seconds the listener submits the pending form with the cached token, so a hung `/csrf/` request never traps the switcher and the worst case matches today's immediate submit. A `pageshow` listener clears the flag and the attributes, so a page restored from the back/forward cache can switch again.
- **Cleanup:** remove `initStorefrontSwitcher()`. For the existing single-market footer selects, give both forms their expected ids (`set-currency`, `set-language`), drop the inline `onchange="this.form.submit()"`, and route their `spark-platform.js` handlers through the same `/csrf/` wait so single-market stores get fresh-token protection too.
- **Accessibility:** the summary keeps the active market as its visible text and adds visually hidden text after it, so its name reads "United Kingdom · GBP, change country, language and currency": the visible label stays inside the name (WCAG 2.5.3), and the name warns that a market change can switch the page language. It has no `aria-label`, which would hide the market, the panel is a list of buttons, focus returns to the summary on Escape, and the disclosure closes on outside click. Because `assets/js/theme.js` listens for `Escape` on `document` to close `#mobile-nav`, closing an open region-selector `<details>` on `Escape` calls `e.stopPropagation()` so pressing `Escape` inside the mobile menu closes the disclosure first instead of dismissing the whole drawer.

## Verification plan

- A dev store with at least two markets that differ in currency and language. The current test store has three currencies but needs `storefront_geos` checked before testing.
- Choosing a market: one POST to `core:set-storefront`, the page reloads at the same path in the new language, prices show the new currency, and the summary shows the new market.
- Same-country multi-language markets (unit/template test): summary and panel buttons include the language code and stay distinct.
- Cached page with a stale token: the submit waits for the refresh and succeeds.
- A store with one market: the selector does not render and the footer selects remain, awaiting the `/csrf/` refresh before submitting.
- A store with two or more markets: the footer currency and language selects do not render with any placement, `none` shows no switcher, and no empty bordered footer row renders when `pay_icons` is empty and placement is `none` or `header`.
- Mobile menu keyboard check: pressing `Escape` while the selector inside `#mobile-nav` is open closes the selector and returns focus to `<summary>` without closing `#mobile-nav`; a second `Escape` closes `#mobile-nav`.
- `/csrf/` failing once: the listener retries, then submits; failing twice: it submits with the cached token.
- Repeat submits: with `/csrf/` delayed, double-clicking one market, clicking a second market, or changing a footer select sends exactly one POST (the first); after Back restores the page from the back/forward cache, a new switch works.
- Hung refresh: with `/csrf/` never responding, the pending switch submits with the cached token after the 6-second cap.

## Approvals needed before building

- Agreement with this shape: `<details>` and one form per market, language code shown whenever multiple languages exist, default placement `footer`, the footer currency and language selects hidden on stores with two or more markets (so `none` removes market switching), single-market footer selects routed through the same CSRF wait, one pending switch at a time, and removal of the dead `initStorefrontSwitcher()`.
- A test store with two or more markets configured, if the current one has fewer.

## Effort

M, as the plan says.
