# Region Selector Design Note

Status: proposed. Item 9 of [`section-build-plan.md`](./section-build-plan.md). The plan gives commerce components a design note and review before any code; this is that note. Nothing here is built yet.

## What it is

One control that sets country, language, and currency together by posting to `core:set-storefront`, for stores that sell into more than one market. It is header and footer chrome under Navigation settings, not a homepage section.

## What the platform gives the template

- `storefront_geos`: the list of configured markets. Each entry has `country` (`code`, `name`), `language` (ISO 639 code), and `currency` (`code`, `symbol`).
- `geo`: the active market, same shape.
- `request.COUNTRY_CODE`, `request.LANGUAGE_CODE`, `request.CURRENCY_CODE`: the active values.
- `core:set-storefront`: a POST that sets the active market. The documented form sends `csrfmiddlewaretoken`, `country`, `language`, `currency`, and `next` (`{{ language_neutral_url_path }}`).

## What Spark does today

- The footer shows a currency select (posting to `core:set-currency`) and a language select (posting to `set_language`) when the store has more than one of either. Both submit with an inline `onchange="this.form.submit()"`, which bypasses submit listeners.
- `spark-platform.js` fetches `/csrf/` on load and rewrites every hidden `csrfmiddlewaretoken`, so cached markup carries a fresh token once that request finishes.
- `spark-platform.js` also has an `initStorefrontSwitcher()` that listens on `select[name="storefront"]`. No template renders that select, and `core:set-storefront` does not take a `storefront` field, so it is dead code. The selector replaces it.
- Navigation settings have no locale, country, or currency control.

## Proposed shape

- **Rendering rule:** only when `storefront_geos|length > 1`. Otherwise the footer's separate currency and language selects stay as they are.
- **Markup:** a `<details>` disclosure. The summary shows the active market as text ("United Kingdom · GBP"), and the panel lists every market as a submit button inside one form, each button carrying `name`/`value` pairs through a small hidden-field set per market. No flag images, no icon font, no JavaScript needed to submit.
- **Form:** `method="post"` to `{% url 'core:set-storefront' %}` with `{% csrf_token %}` and `next`. One form per market (a few markets at most) keeps each submit self-contained; the active market is marked `aria-current="true"`.
- **Placement setting:** `region_selector_placement` in Navigation: `header`, `footer`, `both`, `none` (default `footer`, so headers do not change on update). In the header it sits beside the account and cart icons and collapses into the mobile menu below `md`.
- **CSRF:** the form submits natively, so a submit listener runs. The listener holds the submit until the `/csrf/` refresh has resolved (`spark-platform.js` gains a promise for it), retries the refresh once if it failed, and then submits. Without JavaScript the cached token is used as today.
- **Cleanup:** remove `initStorefrontSwitcher()` and give the existing footer forms ids so the platform script's auto-submit handlers match, or drop those handlers in favour of the inline submit; pick one in the build PR.
- **Accessibility:** the summary names the control ("Country and currency"), the panel is a list of buttons, focus returns to the summary on Escape, and the disclosure closes on outside click.

## Verification plan

- A dev store with at least two markets that differ in currency and language. The current test store has three currencies but needs `storefront_geos` checked before testing.
- Choosing a market: one POST to `core:set-storefront`, the page reloads at the same path in the new language, prices show the new currency, and the summary shows the new market.
- Cached page with a stale token: the submit waits for the refresh and succeeds.
- A store with one market: the selector does not render and the footer selects remain.

## Approvals needed before building

- Agreement with this shape: `<details>` and buttons, default placement `footer`, removal of the dead `initStorefrontSwitcher()`.
- A test store with two or more markets configured, if the current one has fewer.

## Effort

M, as the plan says.
