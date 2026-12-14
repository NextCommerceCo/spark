# Bundle Builder Design Note

Status: built. Listed under "Tracked separately: commerce components" in [`section-build-plan.md`](./section-build-plan.md). The plan gives commerce components a design note and review before any code, because they change cart behaviour; this is that note. The builder is `templates/catalogue/product.bundle.html`, `partials/bundle_builder.html` and `partials/bundle_choice.html`, with `<spark-bundle-builder>` in `assets/js/components/spark-bundle-builder.js` and `SparkCartClient.addLines` in `assets/js/spark-cart.js`. `tests/test_bundle_builder_render.py`, `tests/js/spark-bundle-builder.test.js`, `tests/js/spark-quantity.test.js` and `tests/js/spark-cart-client.test.js` cover it. "What the build found" below records where the build differs from the proposal.

## What it is

A shopper picks N items from a set of products (flavours, colours, kit parts) and adds them to the cart in one step. The discount comes from a dashboard Offer. It is a commerce component on a product template, not a homepage section.

## Answers to the plan's open questions

### Is there a native bundle or kit product type?

No. A product's `structure` is `parent` or `child` (legacy `standalone`); the Admin API never creates anything else, Storefront GraphQL exposes `structure` as a plain string, and template objects only expose `is_child`. Every "bundle" in the public docs belongs to Campaigns (the Campaign Cart bundle selector and campaign packages), not to the storefront catalogue. The builder therefore adds ordinary product lines and leaves pricing to an Offer. If a native kit type ships later, the component's pick-and-add half stays and its pricing note changes.

### How is the price set?

Never in the theme. The Offers dashboard already has the two count conditions a mix-and-match bundle needs:

- "Depends on number of items in cart that are in condition range": any N items from the range.
- "Needs to contain a set number of DISTINCT items from the condition range": N different items.

Both attach to a Product Range, and the incentives include a percentage off, a fixed amount off, and the cheapest item free. So "any 3 from this range, 15% off" and "3 different flavours, cheapest free" are both dashboard configuration. The merchant docs show ranges as custom product groupings and do not say a range can be built from a category, and the theme cannot read ranges. The builder therefore takes its candidates from a category picker, and the setup guide tells the merchant to put the same products in the Offer's range. Without a matching Offer the component would promise a discount checkout does not apply, so it shows the merchant's own Offer copy and never prints a computed price.

### How does the cart drawer group bundle lines?

The drawer already shows line properties: the renderer joins `line.properties` into a "key: value" line under the title, and the cart query already asks for `properties { key value }`. Each bundle line carries a visible property:

```json
{ "Bundle": "Build your box (3)" }
```

so the drawer shows "Bundle: Build your box (3)" on each line with no drawer change. Grouping the lines under one heading is a follow-up, not a requirement: the properties are enough to read the cart. A property name starting with `_` is stored but hidden from GraphQL, so the grouping key cannot be hidden.

Line properties are set once, and different values make separate lines. Two copies of the same flavour in one bundle are one line of quantity 2, as long as both carry the same property value.

### Should removing one bundle line warn?

No warning in the first version. Removing a line drops the cart below the Offer's count, and the cart total updates to the real price straight away, which is the honest signal. A warning would need the drawer to know the bundle's size, and the cart has no record of it beyond the property text.

## Proposed shape

- **Template:** `templates/catalogue/product.bundle.html`, extending `product.html`. Custom product templates are selected per product in the dashboard (Product Template), so a merchant creates a product that stands for the offer (title, photos, description) and assigns it the `bundle` template. `product.html` gains `{% block product_purchase %}` wrapping the price block, variant picker, and add-to-cart form (today all three sit inside the single `content` block), plus `{% block product_sticky_atc %}` around `#sticky-atc`. `product.bundle.html` overrides `product_purchase` with the builder, empties `product_sticky_atc`, and overrides `{% block seo %}` (or passes a flag to `partials/product_structured_data.html`) so the stand-in product's placeholder price does not render on screen, in the sticky bar, or as a `$0`/placeholder Schema.org `Offer`.
- **Settings** (Theme Settings > Bundle Builder, global, since product templates have no per-product settings): candidate category, bundle size (exact N), allow duplicate picks (`bundle_allow_duplicates`, boolean, default `true`; set to `false` for "DISTINCT items" Offers so each candidate caps at 1 and the add button only enables at N distinct picks), heading and help line, Offer copy line, and button text. Per-product overrides through product metadata are a later step.
- **Component:** `<spark-bundle-builder>`, light DOM, server-rendered candidate list with a quantity stepper per product (reusing `<spark-quantity>`), a running count ("2 of 3 chosen"), and an add button enabled only at exactly N. Sold-out children render disabled, not hidden. Each stepper caps at `max_cart_quantity_per_line` (or `1` when duplicates are disallowed); per-item inventory limits below that surface through `addCartLines` error handling. With duplicates allowed, a single candidate can fill the whole bundle: three of the same flavour satisfy a bundle of three when that stepper's cap is at least 3, and the "number of items" Offer condition counts quantity, so it applies the discount. (The "DISTINCT items" condition would not, which is why distinct Offers pair with `bundle_allow_duplicates` off.) The theme knows whether a candidate is in stock, not how many units are left, so a pick above the remaining stock is caught by `addCartLines` and handled as a failed add (below). When the in-stock candidates cannot reach N (with duplicates allowed: none in stock, or their stepper caps add up to less than N; with duplicates disallowed: fewer than N in stock), the builder shows a short message in place of the button ("Not enough choices are in stock to build this bundle"), so the page never offers a button that cannot enable. The Theme Editor and theme previews show the same message, so the merchant sees what a shopper would; the setup placeholder appears only when no products are chosen.
- **`<spark-quantity>` prerequisite:** `assets/js/components/spark-quantity.js` currently parses `min` and `value` with `parseInt(...) || 1` (and `max` with `parseInt(...) || 99`), so `0` coerces to `1`, and it does not support a `disabled` attribute. The build PR updates `<spark-quantity>` to use `isNaN` fallbacks (preserving the `1`, `1`, and `99` defaults while accepting `min="0"` and `value="0"`), adds `disabled` support for sold-out candidates, and localizes its button `aria-label` strings.
- **Variants:** candidates resolve through the PDP's purchasable-identity rule: a parent product lists its children as separate choices (or a select per parent), each submitting the child PK; a standalone product submits its own PK.
- **Cart client:** `SparkCartClient.addLines(lines)` sends every pick in one `addCartLines` call, each line `{ productPk, quantity, properties: { "Bundle": "<heading> (<N>)" }, isUpsell, subscription }`, with the same expired-cart recovery `addToCart` has. `isUpsell` and `subscription` are optional per line and carry what `addToCart(productPk, quantity, isUpsell, subscriptionData)` handles today: gift adds with `isUpsell: true` from `SparkCartRewards.toggleGift` and the drawer's gift fallback, and the subscription input `<spark-add-to-cart>` validates. `<spark-upsell-item>` passes `isUpsell: false`: its suggestions are paid lines. `addToCart` then becomes a one-line caller passing one such line, so gift lines stay free and subscription adds keep their plan. Bundle picks send neither. The developer docs' generated `CartLineInput` reference omits `properties`, while the Personalized Products guide and the July 2026 changelog document it; the implementation PR confirms on a store before relying on it.
- **Failed or partial adds:** the bundle goes into the cart whole or not at all, and the platform guarantees it: `addCartLines` is atomic (see What the build found). The builder never changes the cart itself. Before the add, it calls `SparkCartClient.getCart()` and records the quantity of each line already in the cart that carries this bundle's property; the client keeps no cart of its own, and the page's `window.SparkCartInitialCart` snapshot can be stale. A repeat bundle has the same property value, so its picks merge into those earlier lines. The outcome is one of three:
  - **Added:** the mutation succeeded and each pick raised its line by at least the picked quantity (an earlier line of 3 plus a pick of 3 must reach 6 or more; more counts, because another tab can add the same bundle at the same moment). On a cart the client recreated mid-add, each pick must be on the new cart in full, without the old cart's quantities. `spark:cart:added` fires once and the picks reset.
  - **Refused:** the mutation returned `success: false` and the cart it returned shows this bundle's lines as they were. Nothing was added. The builder keeps the picks and shows the error under the add button ("Some items could not be added. Your cart has not changed."), naming the item when the error names it. No event fires; the drawer stays closed.
  - **Uncertain:** the request failed (a timeout), a success could not be confirmed, or a refusal returned a cart whose bundle lines changed. The builder reads the cart if it has none, dispatches `spark:cart:updated` with it, opens the drawer so the shopper sees what is there, keeps the picks, and shows "We couldn't confirm your items were added. Check your cart."

  An earlier draft put the lines back with `updateCartLines` and `removeCartLines` after a short add. It was dropped: the label identifies the Offer, not the request, so a rollback could remove another tab's items or a whole merged line.
- **Events:** dispatch `spark:cart:added` once, so the drawer opens once, through `SparkEvents.cartAdded(cart, productId, quantity, detail)` with `productId` null, `quantity` the total picked, and `detail.lines` the `{ productPk, quantity }` list and `detail.source` `"bundle"`. The implementation PR adds `<spark-bundle-builder>` as a dispatcher row in `docs/cart-events.md` and documents the `lines` and `source` fields.

## What the build found

- **Choices come from a products picker, not a category.** A template cannot list a category's products, and a `products` setting (Theme Settings > Bundle Builder > Bundle Choices) gives the builder the same list the merchant puts in the Offer's product range. A parent product in the list shows each child as a choice. The platform returns the chosen products in its own order, not the order they were picked in. A product that reaches the list twice (a parent and one of its own children) shows two steppers; the builder adds and checks picks per product, because the cart merges them into one line.
- **`properties` works on `addCartLines`.** On a dev store, `properties: { Bundle: "<label>" }` is stored, returned by the cart query, and two adds with the same value merge into one line.
- **`addCartLines` is atomic.** A batch with one bad line (an unknown product, a quantity over the per-order cap, or a parent product) returns `success: false` and adds nothing. Errors come back as an object, for example `{ nonFieldErrors: [{ quantity: [{ message }] }] }`; the builder shows each `message` after its own error text. Because of this the builder has no rollback path.
- **The low-stock check runs in the component.** A template cannot add up the in-stock choices, so the server renders the button and the message, and `<spark-bundle-builder>` hides the button and shows the message when the in-stock caps add up to less than the bundle size.
- **The bundle template extends `templates/catalogue/product.html`.** Template paths resolve from the theme root.
- **Each stepper's max follows the room left in the bundle,** so the total can never pass the size; the add button enables at exactly the size.
- **A failed first cart read sends nothing.** A failed add request (sent, no answer) re-reads the cart and shows it, because the add may have landed.

## Setting it up on a store

1. Theme Settings > Bundle Builder: choose the products, the number of items, whether repeat picks are allowed, and the heading, help line, Offer line and button text.
2. Create a product that stands for the offer (title, photos, description) and set its Product Template to `bundle`.
3. Marketing > Offers: create an Offer whose condition counts items in a product range that holds the same products: "number of items" when repeat picks are allowed, "set number of DISTINCT items" when they are not. Without it, checkout charges full price.

## Verification plan

- A dev store product with the `bundle` template assigned, a category of at least four candidates with one sold out and one parent with children, and an Offer on a matching range.
- Stand-in product markup: no placeholder price block, no `#sticky-atc` bar, and no `$0`/placeholder `Offer` in `application/ld+json`.
- Add 3 picks: one `addCartLines` request, three lines (or two with one quantity 2), each showing the Bundle property in the drawer, and the Offer discount in the cart total.
- Distinct-only mode (`bundle_allow_duplicates` off): each candidate caps at 1 and the add button enables only when N distinct items are chosen.
- `<spark-quantity>` unit tests cover `min="0"`, `value="0"`, `disabled`, and existing PDP `min="1"` defaults.
- Duplicates allowed: three of one candidate enable the add button and the "number of items" Offer discounts them; with only one candidate in stock and a cap of at least N, no low-stock message shows.
- Failed add: picking more units of one candidate than it has in stock fails the add, the cart is the same as before (lines and quantities), the picks stay in the builder, and the error shows. With an earlier bundle line of 3 in the cart, a failing pick of 3 of the same item still shows the error and leaves that line at 3.
- Expired cart id: the add recovers once, as `addToCart` does.
- A gift add, a suggested-product add from `<spark-upsell-item>` and a subscription add through `addToCart` behave as before (gift line at $0 with the free-gift label, suggestion at full price, subscription plan kept).
- With fewer than N candidates in stock: the message shows and no add button renders.
- Keyboard: steppers and the add button reachable, count announced through a polite live region.

## Approvals needed before building

- Agreement with this shape (template plus global settings, `bundle_allow_duplicates` toggle, no per-product settings in the first version, no removal warning, all-or-nothing adds that never roll the cart back, and suppressing the stand-in product's price/sticky-bar/JSON-LD `Offer`).
- Assigning the `bundle` template to a product on a test store, which changes store state outside the dev theme, and creating the matching Offer for the test.

## Effort

L, as the plan says: template blocks, `<spark-quantity>` zero/disabled support, component, cart client method, settings, spec, fixtures, and store verification.
