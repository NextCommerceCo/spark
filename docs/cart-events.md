# Spark Cart Events

Spark cart behavior is coordinated through a small event Interface in `assets/js/spark-events.js`.

Theme developers and app developers should use these events instead of reaching into cart drawer internals. The events are intentionally DOM-level `CustomEvent`s so they work with DTL-rendered markup, Web Components, and app hook snippets.

## Helper Module

Use `window.SparkEvents` when it is available:

```js
SparkEvents.cartToggle();
SparkEvents.cartUpdated(cart, 'update');
SparkEvents.cartAdded(cart, productId, quantity);
```

The helper dispatches bubbling events on `document`.

## Cart Events

| Event | Dispatched By | Detail | Purpose |
| --- | --- | --- | --- |
| `spark:cart:updated` | `SparkCartClient` mutations | `cart`, `count`, `action` | Tells all cart UI adapters to re-render from the latest cart. |
| `spark:cart:added` | `<spark-add-to-cart>` after a successful add; `<spark-bundle-builder>` once after a whole bundle is added | `cart`, `count`, `action`, `productId`, `quantity`, optional `openSideCart`, optional `lines`, optional `source` | Lets the side cart open after an add without making `SparkCartClient` own drawer behavior. A bundle add sends `productId: null`, `quantity` as the total picked, `lines` as the `{ productPk, quantity }` list and `source: "bundle"`. |
| `spark:cart:toggle` | Header cart trigger or custom UI | Optional detail object | Toggles the side cart drawer. |

Allowed `spark:cart:updated` actions:

- `add`
- `update`
- `remove`
- `voucher_add`
- `voucher_remove`

`spark:cart:added` also uses `action: "add"` so listeners can share common handling where useful.

## Current Adapters

| Adapter | Listens To | Responsibility |
| --- | --- | --- |
| `SparkCartLoader` | `spark:cart:updated`, `spark:cart:added`, `spark:cart:toggle` | Updates the cart badge, lazy-loads the drawer stack, and forwards add/toggle intent after the drawer is ready. |
| `<spark-cart-drawer>` | `spark:cart:updated`, `spark:cart:added`, `spark:cart:toggle` | Renders the side cart after it is loaded, opens after add, and toggles drawer visibility. |
| Header cart trigger in `theme.js` | User click | Dispatches `spark:cart:toggle`. |
| `<spark-add-to-cart>` | Form submit | Calls `SparkCartClient.addToCart`, then dispatches `spark:cart:added`. |
| `<spark-bundle-builder>` | Add button | Calls `SparkCartClient.addLines` once with every pick, then dispatches `spark:cart:added` once with `productId: null`, `quantity` the total picked, `source: "bundle"` and `lines` (`{ productPk, quantity }` per product). A refused add dispatches nothing. When the outcome is uncertain (a timeout, an unconfirmed success, or a refusal whose cart changed) it dispatches `spark:cart:updated` with the newest cart and opens the drawer. It never updates or removes cart lines. |

## Contract Rules

- `SparkCartClient` owns GraphQL cart mutations and dispatches `spark:cart:updated` after successful mutations.
- `<spark-add-to-cart>` and `<spark-bundle-builder>` own the extra "user added items" signal and dispatch `spark:cart:added`.
- Cart UI adapters should re-render from `event.detail.cart` instead of keeping their own stale line data.
- Listeners should tolerate missing optional fields, but `cart`, `count`, and `action` should be present for successful cart mutation events.
- App hook snippets should prefer listening to events over calling private methods on `<spark-cart-drawer>`.

## Progress Events

Cart milestone events are still progress-specific:

- `spark:progress:shipping-reached`
- `spark:progress:shipping-unreached`
- `spark:progress:gift-reached`
- `spark:progress:gift-unreached`

They are part of the rewards Interface and are documented separately from cart mutation events so reward behavior can evolve without changing cart CRUD.
