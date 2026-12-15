# Spark Theme Settings Partials

This catalog lists the Spark partials, homepage section partials, and setting-backed template surfaces that are controlled by Theme Settings. Use it as the source map for creating templated design blocks and quick storefront compositions. For the Figma library workflow, pair this catalog with `docs/figma-section-library-plan.md`.

Never push `configs/settings_data.json` to a live store by default; it overwrites the merchant's Theme Editor state. See [Settings Data Safety On Live Stores](extending-spark.md#settings-data-safety-on-live-stores).

## Mechanical Scope

- Spark has 32 partial files that reference `settings.*` directly.
- Spark has 4 layout/template files outside `partials/` that reference `settings.*` directly: `layouts/base.html`, `templates/index.html`, `templates/catalogue/index.html`, and `templates/catalogue/product.html`. `templates/catalogue/product.bundle.html` reads Bundle Builder settings through `partials/bundle_builder.html`, so it is listed with them below.
- Utility partials and inline icon partials are listed separately because they support the rendering system without owning Theme Settings.

## Homepage Section Partials

These are the primary design blocks for quick storefront builds. They are included from `templates/index.html` in this fixed order and are controlled by global Theme Settings.

Their settings sit in five Theme Settings menus: **Homepage** (the section toggles, Hero, and Custom CSS), **Homepage Products** (Featured Product, Featured Products, On Sale, Featured Categories), **Homepage Content** (Image with Text, Text Block, Value Props, Process Steps, Comparison Table), **Homepage Trust** (Press Logos, Testimonials, FAQ), and **Homepage Promotions** (Promo Banner, CTA Band). Settings are saved by name, not by menu, so moving a group to another menu leaves saved values in place.

| Partial | Setting Group | Purpose | Key Settings |
| --- | --- | --- | --- |
| `partials/section_hero.html` | Homepage > Hero | Full-width image hero with text overlay and CTA. | `show_hero`, `homepage_hero_image`, `homepage_hero_image_mobile`, `homepage_hero_heading`, `homepage_hero_subheading`, `homepage_hero_text_color`, `homepage_hero_text_align`, `homepage_hero_content_position`, `homepage_hero_content_width`, `homepage_hero_height`, `homepage_hero_overlay_color`, `homepage_hero_overlay_opacity`, `homepage_hero_alt`, `homepage_hero_link`, `homepage_hero_cta`, `homepage_hero_cta_style`, `homepage_hero_cta_outline` |
| `partials/section_press_logos.html` | Homepage Trust > Press Logos | "As seen in" strip of up to six publication logos below the hero, optionally linked, with a grayscale option. One slot per `partials/press_logo_item.html` include. | `show_press_logos`, `press_logos_heading`, `press_logos_logo_<n>_image`, `press_logos_logo_<n>_alt`, `press_logos_logo_<n>_url` (n = 1..6), `press_logos_grayscale`, `press_logos_bg_color`, `press_logos_text_color` |
| `partials/section_text_block.html` | Homepage Content > Text Block | Standalone eyebrow, heading, and rich-text body below the hero, with alignment and width options. | `show_text_block`, `text_block_eyebrow`, `text_block_heading`, `text_block_body`, `text_block_align`, `text_block_width`, `text_block_bg_color`, `text_block_text_color` |
| `partials/section_value_props.html` | Homepage Content > Value Props | Row of up to six short benefit statements, each with an optional icon or card image and link, after the Text Block. One slot per `partials/value_prop_item.html` include. | `show_value_props`, `value_props_eyebrow`, `value_props_heading`, `value_props_heading_size`, `value_props_heading_align`, `value_props_columns`, `value_props_media`, `value_props_image_ratio`, `value_props_style`, `value_props_align`, `value_props_item_<n>_image`, `value_props_item_<n>_title`, `value_props_item_<n>_body`, `value_props_item_<n>_url` (n = 1..6), `value_props_bg_color`, `value_props_text_color` |
| `partials/section_featured_product.html` | Homepage Products > Featured Product | Single product spotlight with image, copy, price, and CTA. | `show_featured_product`, `featured_product`, `featured_product_header`, `featured_product_header_size`, `featured_product_header_align`, `featured_product_description`, `featured_product_cta_text`, `featured_product_cta_style`, `featured_product_cta_outline`, `featured_product_bg_color` |
| `partials/section_featured_products.html` | Homepage Products > Featured Products | Merchant-curated product grid with optional section CTA. | `show_featured_products`, `featured_products`, `featured_products_header`, `featured_products_header_size`, `featured_products_header_align`, `featured_products_columns`, `featured_products_bg_color`, `featured_products_card_bg`, `featured_products_cta_text`, `featured_products_cta_url`, `featured_products_cta_style`, `featured_products_cta_outline` |
| `partials/section_featured_categories.html` | Homepage Products > Featured Categories | Category image tile grid. | `show_featured_categories`, `featured_categories`, `featured_categories_header`, `featured_categories_header_size`, `featured_categories_header_align`, `featured_categories_columns`, `featured_categories_bg_color`, `featured_categories_overlay_color`, `featured_categories_overlay_opacity`, `featured_categories_text_color` |
| `partials/section_image_text.html` | Homepage Content > Image with Text | 50/50 image and text split with eyebrow, heading, rich-text body, and CTA. | `show_image_text`, `image_text_image`, `image_text_image_alt`, `image_text_image_position`, `image_text_image_ratio`, `image_text_eyebrow`, `image_text_heading`, `image_text_body`, `image_text_cta_text`, `image_text_cta_url`, `image_text_cta_style`, `image_text_bg_color`, `image_text_text_color` |
| `partials/section_process_steps.html` | Homepage Content > Process Steps | A numbered sequence of two to five steps as a row, a list, or alternating image and text rows, after Image with Text. One slot per `partials/process_step_item.html` include. | `show_process_steps`, `process_steps_eyebrow`, `process_steps_heading`, `process_steps_intro`, `process_steps_layout`, `process_steps_show_numbers`, `process_steps_image_ratio`, `process_steps_step_<n>_image`, `process_steps_step_<n>_title`, `process_steps_step_<n>_body`, `process_steps_cta_text`, `process_steps_cta_url`, `process_steps_cta_style`, `process_steps_bg_color`, `process_steps_text_color` |
| `partials/section_comparison_table.html` | Homepage Content > Comparison Table | A feature matrix of up to three value columns and six rows, after Process Steps. One `partials/comparison_table_head.html`, `partials/comparison_table_row.html` and `partials/comparison_table_cell.html` include per column, row and value. | `show_comparison_table`, `comparison_table_heading`, `comparison_table_intro`, `comparison_table_column_<m>_label`, `comparison_table_highlight`, `comparison_table_row_<n>_label`, `comparison_table_row_<n>_col_<m>`, `comparison_table_cta_text`, `comparison_table_cta_url`, `comparison_table_cta_style`, `comparison_table_bg_color`, `comparison_table_text_color` |
| `partials/section_on_sale.html` | Homepage Products > On Sale | Merchant-curated sale product grid. | `show_on_sale`, `on_sale_products`, `on_sale_header`, `on_sale_header_size`, `on_sale_header_align`, `on_sale_columns`, `on_sale_bg_color`, `on_sale_card_bg` |
| `partials/section_testimonials.html` | Homepage Trust > Testimonials | Up to six merchant-authored customer quotes with name, detail, photo, and star rating, as a grid that scrolls sideways on mobile or as one large quote, after On Sale. One slot per `partials/testimonial_item.html` include; never labelled verified. | `show_testimonials`, `testimonials_heading`, `testimonials_heading_size`, `testimonials_heading_align`, `testimonials_layout`, `testimonials_style`, `testimonials_item_<n>_quote`, `testimonials_item_<n>_author`, `testimonials_item_<n>_detail`, `testimonials_item_<n>_image`, `testimonials_item_<n>_rating`, `testimonials_bg_color`, `testimonials_text_color` |
| `partials/section_faq.html` | Homepage Trust > FAQ | Up to ten questions that open to show rich-text answers, as native disclosures with no JavaScript, after On Sale. One slot per `partials/faq_item.html` include. | `show_faq`, `faq_heading`, `faq_intro`, `faq_layout`, `faq_open_first`, `faq_item_<n>_question`, `faq_item_<n>_answer`, `faq_bg_color`, `faq_text_color` |
| `partials/section_promo_banner.html` | Homepage Promotions > Promo Banner | Full-width text and CTA promotion band. | `show_promo_banner`, `promo_banner_heading`, `promo_banner_subheading`, `promo_banner_cta_text`, `promo_banner_cta_url`, `promo_banner_bg_color`, `promo_banner_text_color`, `promo_banner_cta_style`, `promo_banner_cta_outline` |
| `partials/section_cta_band.html` | Homepage Promotions > CTA Band | Closing band with a heading, optional line, badge image, background image under an overlay, and one button, after Promo Banner and last on the homepage. | `show_cta_band`, `cta_band_heading`, `cta_band_body`, `cta_band_badge_image`, `cta_band_badge_alt`, `cta_band_bg_image`, `cta_band_overlay_color`, `cta_band_overlay_opacity`, `cta_band_cta_text`, `cta_band_cta_url`, `cta_band_cta_style`, `cta_band_align`, `cta_band_bg_color`, `cta_band_text_color` |

## Global Partials

| Partial | Setting Group | Purpose | Key Settings |
| --- | --- | --- | --- |
| `partials/announcement_bar.html` | Navigation > Announcement Bar | Top announcement with optional link. | `ab_text`, `ab_bg_color`, `ab_text_color`, `ab_link`, `ab_link_text`, `ab_placement` |
| `partials/header.html` | Navigation | Primary nav, logo, search, region selector (header placement), account, cart. Includes `partials/mobile_menu.html` for the mobile drawer. | `main_menu`, `logo_align`, `region_selector_placement`, `navbar_style`, `navbar_bg_color`, `navbar_link_color` |
| `partials/mobile_menu.html` | Navigation > Main Navigation | Mobile navigation drawer with menu links, the account link, and the region selector when it is placed in the header. The focused partial seam lets derived themes extend the drawer without changing the header shell or its JavaScript hooks. | `main_menu`, `region_selector_placement` |
| `partials/region_selector.html` | Navigation > Main Navigation | Country, language and currency selector posting to `core:set-storefront`, one form per market. Renders only with two or more `storefront_geos`; included by the header, mobile menu, and footer with `region_context`. | `region_selector_placement` |
| `partials/footer.html` | Footer | Footer branding, menus, contact, payment icons, region selector (footer placement) or, with one market, the language/currency selects, disclaimer. | `region_selector_placement`, `footer_menu`, `footer_bg_color`, `footer_text_color`, `footer_link_color`, `enable_social`, `pay_icons`, `site_disclaimer` |
| `partials/social_links.html` | Footer > Social Media | Social link icon row. | `facebook_link`, `instragram_link`, `twitter_link`, `youtube_link`, `tiktok_link`, `pinterest_link`, `snapchat_link`, `vimeo_link` |
| `partials/account_only.html` | Advanced > Site Settings | Account-only storefront shell. | `account_only`, `account_only_show_footer` |

## Commerce Partials

| Partial | Setting Group | Purpose | Key Settings |
| --- | --- | --- | --- |
| `partials/product_card.html` | Product Pages > Product Images / Product Cards / Membership Pricing | Shared product card for catalogue, category, search, homepage grids, sale grids, and recommendations. Member price rendering is enabled by the global membership pricing script. | `product_media_fit`, `product_card_border`, `product_card_sold_out_style`, `enable_membership_pricing`, `membership_discount_percent`, `membership_status_metadata_key`, `membership_active_status_value`, `membership_label` |
| `partials/variant_picker.html` | Product Pages > Product Information | PDP variant option controls: select, radio, or chips with unavailable-combination marking and an optional size guide link. | `variant_picker`, `variant_size_guide_url`, `variant_size_guide_text`, `variant_size_guide_option` |
| `partials/bundle_builder.html` | Bundle Builder | Bundle builder on the `bundle` product template: choices, running count, add button, low-stock message and error line. Never prints a bundle price; the Offer line is merchant copy. Placeholder in preview when no products are chosen. | `bundle_products`, `bundle_size`, `bundle_allow_duplicates`, `bundle_heading`, `bundle_help`, `bundle_offer_text`, `bundle_button_text` |
| `partials/bundle_choice.html` | Bundle Builder | One bundle choice: a standalone product or one child of a parent, with its own price and a `<spark-quantity>` from 0 to the line cap (1 when repeat picks are off). Sold-out choices render disabled. | `bundle_allow_duplicates` |
| `partials/recommended_products.html` | Product Pages > Recommended Products | PDP recommended product section. | `show_recommended`, `recommended_products_header`, `recommended_products_header_size`, `recommended_products_header_align`, `recommended_products_columns`, `recommended_products_bg_color`, `recommended_products_card_bg` |
| `partials/side_cart.html` | Side Cart > General | Cart drawer shell and web component slots. | `cart_header_title`, `sidecart_open_on_add`, `gift_product`, `enable_upsells` |
| `partials/block_cart_progress_wrapper.html` | Side Cart > Rewards Progress | Default reward threshold selector and theme-developer extension point. | `usd_goal_1`, `usd_goal_2` |
| `partials/block_cart_progress_bar.html` | Side Cart > Rewards Progress | Milestone progress UI and messages. | `enable_progress_bar`, `step_1_message`, `step_2_message`, `final_step_message`, `gift_product` |
| `partials/block_cart_upsell.html` | Side Cart > Suggested Products | Suggested product module inside the cart drawer. | `enable_upsells`, `upsell_section_title`, `upsell_product_1`, `upsell_product_2`, `upsell_product_3` |
| `partials/block_cart_upsell_item.html` | Side Cart > Suggested Products | Single suggested product row. | `upsell_fallback_slots` |

## Template And Layout Surfaces

These files are not partials, but they are important setting-backed surfaces designers will see while composing storefronts.

| File | Setting Group | Purpose | Key Settings |
| --- | --- | --- | --- |
| `layouts/base.html` | Advanced / Theme Styles / Navigation / Membership Pricing | Global document shell, critical-path load order, typography variables, custom CSS, account-only routing, announcement placement, and optional membership pricing bootstrapping. | `site_index`, `font_script`, `font_body`, `font_header`, `body_text_color`, `body_header_color`, `body_link_color`, `body_bg_color`, `border_color`, `radius_control`, `radius_card`, `section_padding`, `content_gap`, `container_max_width`, `heading_scale`, `body_size`, `custom_css`, `account_only`, `ab_placement`, `enable_membership_pricing`, `membership_discount_percent`, `membership_status_metadata_key`, `membership_active_status_value`, `membership_label`, `membership_detail_text` |
| `templates/index.html` | Homepage | Homepage shell that includes the homepage section partials in the current fixed order. | `home_page_css`, `account_only`, `ab_text`, `ab_placement` |
| `templates/catalogue/index.html` | Product Pages > Shop All | Shop All product listing; renders the catalogue filter rail, mobile drawer, and sticky filter bar when enabled and the store has filters. | `shop_all_filters` |
| `templates/catalogue/product.bundle.html` | Bundle Builder | Product template a merchant assigns to the product that stands for a bundle offer. Extends `product.html`, replaces its `product_purchase` block with `partials/bundle_builder.html`, empties `product_sticky_atc`, and renders structured data with no price meta or schema.org `Offer`. | `bundle_products`, `bundle_size`, `bundle_allow_duplicates` |
| `templates/catalogue/product.html` | Product Pages / Membership Pricing | Product detail layout, gallery behavior, variant selector, reviews, page-scoped CSS, and member price surfaces for the PDP and sticky add-to-cart bar. Variant behavior is coordinated by `assets/js/spark-variant-state.js`; custom redesigns should follow `docs/pdp-customization.md`. | `product_page_css`, `product_description_placement`, `product_gallery_layout`, `product_reviews`, `variant_picker`, `enable_membership_pricing`, `membership_discount_percent`, `membership_status_metadata_key`, `membership_active_status_value`, `membership_label`, `membership_detail_text` |

## Utility Partials

These are reusable implementation helpers. They are not directly controlled by Theme Settings, but they inherit settings from the surrounding template.

| Partial | Purpose |
| --- | --- |
| `partials/store_logo.html` | Store logo/icon fallback renderer. |
| `partials/form_field.html` | Shared form field renderer. |
| `partials/cart_content.html` | Legacy/full cart content helper. |
| `partials/cart_summary.html` | Cart total summary helper. |
| `partials/catalogue_filters.html` | Catalogue filter form. Accepts `filter_form_id` and `hide_heading`. See `docs/catalogue-filters.md`. |
| `partials/catalogue_filter_button.html` | Shared mobile filter opener used above the grid and in the supplemental sticky bar. |
| `partials/catalogue_filter_drawer.html` | Mobile bottom-sheet dialog wrapping the filter form. |
| `partials/catalogue_bar.html` | Supplemental sticky mobile filter opener for long category result lists. |
| `partials/pagination.html` | Pagination controls. Uses the platform query tag to preserve active filters. |
| `partials/alert_messages.html` | Flash/message renderer. |
| `partials/product_carousel.html` | Legacy PDP carousel placeholder; Spark PDP currently uses `spark-gallery` directly. |
| `partials/section_heading.html` | Shared heading helper for section heading size and alignment. |
| `partials/product_grid.html` | Shared product grid helper for repeated commerce grids. |
| `partials/cta_button.html` | Shared CTA button helper for primary/accent and outline variants, with optional custom outline color. |
| `partials/icons/*.html` | Inline SVG icons used by header, search, pagination, and drawers. |

## Migration Notes

### Membership status metadata key default (1.4.1 -> 1.5.0)

The default for `membership_status_metadata_key` changed from a store-specific value to the neutral `member_status`. The same default is applied in `layouts/base.html` (`|default:` filter) and `assets/js/spark-membership-pricing.js`, so all three moved together.

A store that enabled membership pricing without setting the key explicitly was matching customer metadata under the old default, `uvbrite_member_status`. After updating Spark, such a store must set Theme Settings > Product Pages > Membership Pricing > Status Metadata Key to the key its customer metadata actually uses, or member pricing silently stops matching. Stores that already set the key explicitly are unaffected.

## Intro Bootstrap Parity

Spark now covers the highest-value Intro Bootstrap controls for quick design work:

- Homepage design blocks are now named partials instead of inline `index.html` markup.
- Existing Spark homepage schema controls are wired into rendering: mobile hero image, hero alignment/height/overlay, section background colors, headings, and desktop columns.
- Hero, featured product, featured products, and promo banner CTAs support primary/accent and outline controls.
- Featured category tiles support overlay color/opacity and text color.
- Header supports desktop logo alignment plus light/dark navbar scheme.
- Homepage and product detail pages support scoped custom CSS.
- Product/category section headings support size and alignment controls. `partials/section_heading.html` also takes an optional `heading_color` (inline text colour) and `heading_id` (for `aria-labelledby`); Value Props is the first caller to pass them.
- Product grids support section-level card background colors.
- Recommended products gained configurable heading, alignment, columns, background, and card background.
- Product cards gained an optional border control.
- Side-cart reward thresholds and suggested product settings are exposed in Theme Settings. Spark ships one default threshold pair; theme developers can extend the progress wrapper for store-specific currency rules.

Remaining candidates for core Spark:

- A future NEXT theme sections architecture so merchants can reorder section instances, duplicate section types, and compose pages outside the fixed `templates/index.html` include order.
- Override-friendly PDP partials for gallery, buy box, variant picker, quantity/cart controls, trust strip, size guide, reviews, and related products once repeated custom PDP work justifies the split. Until then, keep `templates/catalogue/product.html` behavior-preserving and use `docs/pdp-customization.md` as the redesign checklist.

See `docs/terminology.md` for NEXT-native vocabulary and `docs/sections-architecture-proposal.md` for the proposed platform contract.
