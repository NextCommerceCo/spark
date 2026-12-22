# Spark Docs

This directory contains Spark's theme-developer, design-team, and architecture documentation.

## Start Here

| Doc | Audience | Purpose |
| --- | --- | --- |
| [extending-spark.md](extending-spark.md) | Theme developers, app developers | Supported extension surfaces for settings, partials, app hooks, events, and Web Components. |
| [app-hooks.md](app-hooks.md) | App developers, theme developers | The `{% app_hook %}` contract: full hook inventory with DOM context, naming convention, and stability policy. |
| [theme-settings-partials.md](theme-settings-partials.md) | Designers, theme developers | Catalog of Theme Settings-backed partials and template surfaces. |
| [figma-section-library-plan.md](figma-section-library-plan.md) | Design team, theme developers | Plan for mapping Figma section components to Spark section authoring units. |
| [section-specs/](section-specs/) | Design team, theme developers | Per-section specs for the current homepage section partials. |
| [section-build-plan.md](section-build-plan.md) | Design team, theme developers | Build order, settings, and scope for the remaining Tier 1 sections, a bundle builder, and a region selector. |
| [design-block-authoring.md](design-block-authoring.md) | Design team, theme developers | Guidance for adding or changing section-like design blocks. |
| [performance-load-order.md](performance-load-order.md) | Theme developers, app developers | Critical-path load order for CSS, LCP preloads, scripts, app hooks, and tracking. |
| [terminology.md](terminology.md) | Everyone | NEXT-native naming guardrails and Shopify migration mapping. |
| [qa-fixtures.md](qa-fixtures.md) | QA, design team, theme developers | Named content states (`FX-` ids) for real-content QA, with dev-store seeding steps; mirrored in `tests/fixtures/qa-fixtures.json`. |
| [release-checklist.md](release-checklist.md) | Spark maintainers | Steps for every Spark release, in order, including using the cart page with an item in it on a test store. |

## Commerce Interfaces

| Doc | Purpose |
| --- | --- |
| [pdp-customization.md](pdp-customization.md) | PDP redesign preservation checklist, QA runbook, and override-friendly structure guidance. |
| [pdp-variant-state.md](pdp-variant-state.md) | PDP selected-variant Interface for picker, gallery, price, and add-to-cart adapters. |
| [cart-events.md](cart-events.md) | Cart event Interface for cart badge, add-to-cart, side cart, and apps. |
| [cart-rewards.md](cart-rewards.md) | Side-cart reward and upsell rules. |
| [cart-drawer-architecture.md](cart-drawer-architecture.md) | Side-cart Module split and public drawer API guidance. |
| [catalogue-filters.md](catalogue-filters.md) | Category filter rail, always-reachable mobile filter drawer, sticky supplemental opener, and filter pagination state. |
| [bundle-builder-design.md](bundle-builder-design.md) | Proposed mix-and-match bundle builder: platform answers, cart line shape, and approvals needed before building. |
| [region-selector-design.md](region-selector-design.md) | Proposed country, language, and currency selector posting to `core:set-storefront`, with its CSRF handling and placement setting. |

## Platform Path

| Doc | Purpose |
| --- | --- |
| [sections-architecture-proposal.md](sections-architecture-proposal.md) | Future NEXT theme sections proposal. |
| [intro-bootstrap-comparison.md](intro-bootstrap-comparison.md) | Comparison with the prior Intro Bootstrap theme. |
