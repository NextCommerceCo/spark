"""Render the bundle builder partial and the bundle product template with stubbed platform tags.

The builder lists every purchasable choice (standalone products and each child of a
parent), never prices the bundle, and the bundle template hides the stand-in product's
own price, sticky add-to-cart bar and schema.org Offer.
"""

import json
import re
import unittest

from test_section_render import HAVE_DJANGO, SectionRenderTestCase


class Price:
    def __init__(self, price):
        self.exists = price is not None
        self.price = price
        self.price_retail = price
        self.currency = "USD"


class Session:
    def __init__(self, price=10, available=True):
        self.price = Price(price)
        self.availability = type("Availability", (), {"is_available_to_buy": available})()


class Children:
    def __init__(self, children):
        self._children = children

    def all(self):
        return self._children

    @property
    def first(self):
        return self._children[0] if self._children else None


class Product:
    def __init__(self, pk, title, children=None, price=10, available=True):
        self.pk = pk
        self.id = pk
        self.title = title
        self.children = Children(children or [])
        self.is_parent = bool(children)
        self.is_child = False
        self.session = Session(price, available)
        self.primary_image = None
        self.metadata = {}
        self.sku = ""
        self.upc = ""
        self.description = ""
        self.rating = None
        self.num_approved_reviews = 0
        self.is_public = True
        self.slug = f"product-{pk}"
        self.data = {}

    def get_title(self):
        return self.title

    get_meta_title = get_title

    def get_meta_description(self):
        return ""

    def get_description(self):
        return ""

    def get_primary_url(self):
        return f"/catalogue/{self.slug}/"

    get_absolute_url = get_primary_url

    def get_all_images(self):
        return []

    def get_meta_image(self):
        return None

    def get_interval(self):
        return None

    def sorted_recommended_products(self):
        return []


BLUE = Product(37, "The Box - Blue")
GREEN = Product(38, "The Box - Green", available=False)
THE_BOX = Product(4, "The Box", children=[BLUE, GREEN])
RED = Product(36, "Red Box")
STAND_IN = Product(200, "Build your box", price=0)


@unittest.skipUnless(HAVE_DJANGO, 'needs Django: pip install "django==4.2.*"')
class BundleRenderTestCase(SectionRenderTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        from django import template

        stubs = template.Library()

        @stubs.simple_tag(name="url")
        def url(name, *args, **kwargs):
            return "/" + name.replace(":", "/") + "/"

        @stubs.simple_tag(name="purchase_info_for_product")
        def purchase_info_for_product(request, product):
            return product.session

        # Render translation keys with their arguments so tests can see which string and values were used.
        @stubs.simple_tag(name="t", takes_context=True)
        def t(context, key, *args, **kwargs):
            values = " ".join(f"{name}={kwargs[name]}" for name in sorted(kwargs))
            return f"[{key}{' ' + values if values else ''}]"

        cls.engine.template_builtins.append(stubs)

    def builder(self, settings=None, **context):
        values = {"bundle_products": [THE_BOX, RED], "bundle_size": "3", "bundle_allow_duplicates": True}
        values.update(settings or {})
        context.setdefault("request", {"COOKIES": {}})
        return self.render("bundle_builder.html", values, **context)

    @staticmethod
    def steppers(html):
        return re.findall(r"<spark-quantity[^>]*>", html, flags=re.S)


class BundleBuilderMarkup(BundleRenderTestCase):
    def test_bundle_card_ignores_stand_in_price_stock_and_sale(self):
        for available in (True, False):
            product = Product(999, "Build a box", price=0, available=available)
            product.template = "bundle"
            product.session.price.price_retail = 100
            for style in ("hide", "muted", "badge"):
                html = self.render("product_card.html", {"product_card_sold_out_style": style}, product=product)
                self.assertIn(product.get_absolute_url(), html)
                self.assertIn(product.title, html)
                for marker in ("product-price", "data-base-price", "sold-out", "store.catalogue.sale"):
                    self.assertNotIn(marker, html)

    def test_regular_cards_keep_prices_and_stock_behavior(self):
        product = Product(998, "Regular")
        html = self.render("product_card.html", {}, product=product)
        self.assertIn("data-base-price", html)
        product.session.availability.is_available_to_buy = False
        self.assertIn("product-card-sold-out-badge", self.render("product_card.html", {}, product=product))
        self.assertFalse(self.render("product_card.html", {"product_card_sold_out_style": "hide"}, product=product).strip())

    def test_every_child_and_standalone_product_is_a_choice_and_parents_are_not(self):
        pks = [re.search(r'data-bundle-pk="(\d+)"', s).group(1) for s in self.steppers(self.builder())]
        self.assertEqual(pks, ["37", "38", "36"])

    def test_choices_start_at_zero_and_cap_at_the_line_limit_or_one(self):
        repeat = self.steppers(self.builder(max_cart_quantity_per_line=12))
        self.assertTrue(all('min="0"' in s and 'value="0"' in s and 'max="12"' in s for s in repeat))
        default_cap = self.steppers(self.builder())
        self.assertTrue(all('max="15"' in s for s in default_cap))
        distinct = self.steppers(self.builder({"bundle_allow_duplicates": False}))
        self.assertTrue(all('max="1"' in s for s in distinct))

    def test_sold_out_choice_renders_disabled_not_hidden(self):
        html = self.builder()
        green = [s for s in self.steppers(html) if 'data-bundle-pk="38"' in s][0]
        self.assertRegex(green, r"\sdisabled>")
        self.assertIn("spark-bundle-choice--sold-out", html)
        self.assertIn("[store.catalogue.product_unavailable]", html)
        others = [s for s in self.steppers(html) if 'data-bundle-pk="38"' not in s]
        self.assertTrue(all(not re.search(r"\sdisabled>", s) for s in others))

    def test_line_property_label_and_count_use_heading_and_size(self):
        html = self.builder({"bundle_heading": "Mix six", "bundle_size": "6"})
        self.assertIn('data-size="6"', html)
        self.assertIn('data-bundle-label="Mix six (6)"', html)
        self.assertIn('data-count-template="[product.bundle.count count=__COUNT__ size=6]"', html)
        self.assertIn("[product.bundle.count count=0 size=6]", html)
        self.assertIn('aria-live="polite"', html)

    def test_saved_range_float_renders_a_whole_size(self):
        for saved in (3.0, "3.0", 3, None):
            html = self.builder({"bundle_heading": "Box", "bundle_size": saved})
            self.assertIn('data-size="3"', html, saved)
            self.assertIn('data-bundle-label="Box (3)"', html, saved)
            self.assertIn("[product.bundle.count count=0 size=3]", html, saved)
        self.assertIn('data-bundle-label="Box (6)"', self.builder({"bundle_heading": "Box", "bundle_size": 6.0}))

    def test_stepper_buttons_name_their_choice(self):
        stepper = [s for s in self.steppers(self.builder()) if 'data-bundle-pk="37"' in s][0]
        self.assertIn('decrease-label="[side_cart.default.decrease_quantity]: The Box - Blue"', stepper)
        self.assertIn('increase-label="[side_cart.default.increase_quantity]: The Box - Blue"', stepper)

    def test_blank_heading_uses_the_localized_default(self):
        html = self.builder({"bundle_heading": "   "})
        self.assertIn('data-bundle-label="[product.bundle.heading] (3)"', html)

    def test_never_prints_a_bundle_price_and_shows_the_offer_copy(self):
        html = self.builder({"bundle_offer_text": "Any 3 for 15% off"})
        self.assertIn("Any 3 for 15% off", html)
        self.assertNotIn("bundle_price", html)
        self.assertEqual(html.count("spark-bundle-choice__price"), 2, "only the in-stock choices show their own price")

    def test_add_button_starts_disabled(self):
        button = re.search(r"<button[^>]*data-bundle-add[^>]*>", self.builder()).group(0)
        self.assertIn("disabled", button)
        self.assertIn('type="button"', button)

    def test_no_choices_renders_nothing_live_and_a_placeholder_in_preview(self):
        self.assertEqual(self.builder({"bundle_products": []}).strip(), "")
        preview = self.builder({"bundle_products": []}, request={"COOKIES": {"preview_theme": "232"}})
        self.assertIn("[product.bundle.placeholder]", preview)
        self.assertNotIn("<spark-bundle-builder", preview)

    def test_titles_are_escaped_in_the_stepper_label(self):
        quoted = Product(90, 'Box "Deluxe"')
        stepper = self.steppers(self.builder({"bundle_products": [quoted]}))[0]
        self.assertIn('label="[product.bundle.choice_label title=Box &quot;Deluxe&quot;]"', stepper)


class BundleProductTemplate(BundleRenderTestCase):
    def page(self, template_name, settings=None):
        from django.template import Context

        context = {
            "settings": dict({"bundle_products": [THE_BOX, RED], "bundle_size": "3", "bundle_allow_duplicates": True}, **(settings or {})),
            "product": STAND_IN if template_name.endswith("bundle.html") else BLUE,
            "request": {"COOKIES": {}},
            "store": {},
            "shop_name": "Spark",
        }
        return self.engine.get_template(f"templates/catalogue/{template_name}").render(Context(context))

    def test_bundle_template_replaces_purchase_and_sticky_bar(self):
        html = self.page("product.bundle.html")
        self.assertIn("<spark-bundle-builder", html)
        self.assertIn("spark-bundle-builder.js", html)
        self.assertNotIn('id="add-to-cart"', html)
        self.assertNotIn('id="sticky-atc"', html)
        # The stand-in product's own price (PDP and sticky surfaces) is gone; choices keep their prices.
        self.assertNotIn('data-spark-membership-layout="pdp"', html)
        self.assertNotIn('data-spark-membership-layout="sticky"', html)
        self.assertEqual(html.count("data-spark-public-price"), 2, "one price per in-stock choice")

    def test_bundle_template_has_no_offer_or_price_meta(self):
        html = self.page("product.bundle.html")
        ld = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, flags=re.S).group(1)
        data = json.loads(ld)
        self.assertNotIn("offers", data)
        self.assertNotIn("product:price:amount", html)

    def test_product_template_keeps_purchase_sticky_bar_and_offer(self):
        html = self.page("product.html")
        self.assertIn('id="add-to-cart"', html)
        self.assertIn('id="sticky-atc"', html)
        self.assertNotIn("<spark-bundle-builder", html)
        data = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html, flags=re.S).group(1))
        self.assertEqual(data["offers"]["@type"], "Offer")
        self.assertIn("product:price:amount", html)


if __name__ == "__main__":
    unittest.main()
