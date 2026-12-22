# Release Checklist

Do these steps in order for every Spark release. If you change the theme along the way, run the
checks again.

## Prepare

- [ ] On a branch, update the version markers and the changelog as the top of
  [CHANGELOG.md](../CHANGELOG.md#changelog) describes.
- [ ] Run `make verify-theme`. In a new clone or worktree, run `make install-tailwind` first.
- [ ] Open a pull request and wait for CI to pass.

## Check It On A Test Store

- [ ] [Upload the branch](../README.md#install-on-a-store) to a test store with no real shoppers.
  Check the store and theme ID in `config.yml` first: `ntk push` uploads the whole theme there and
  [replaces its saved Theme Editor values](extending-spark.md#settings-data-safety-on-live-stores).
- [ ] If `ntk list` does not mark that theme as active, add `?preview_theme={theme_id}&skip_cache=1`
  to the store address. Without it the store shows its active theme, not the release.
- [ ] Open the cart page (`/cart/`) with at least one item in it and the browser console open
  ([QA fixture FX-K02](qa-fixtures.md#fx-k02-one-line-cart) sets up such a cart). Do this before
  every release, whatever changed: tests that never load a cart with an item cannot catch cart
  controls that stop responding. Do all four of these on a phone-sized screen (375px wide), then
  again on a desktop-sized screen (1440px wide). Each must work, with no errors from the theme in
  the console.
  1. Change the quantity. The line total and the cart total change with it.
  2. Apply a discount code that is valid on that store, then take it off.
  3. Go to checkout, then come back.
  4. Remove the item. Add it again before the next screen size.
- [ ] Do the same in the side cart. It runs separate code.

## Publish

- [ ] Write what you checked in the pull request, then merge it.
- [ ] Tag the merged commit and publish the release notes as the top of
  [CHANGELOG.md](../CHANGELOG.md#changelog) describes.
- [ ] If the release adds homepage sections, follow
  [Skills and import updates per release](section-build-plan.md#skills-and-import-updates-per-release).

Publishing changes no store: a store theme [never updates from this repository](theme-contract.md).
