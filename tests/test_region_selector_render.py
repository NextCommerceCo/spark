"""Render the region selector and the footer locale row against storefront market data.

The selector only appears with two or more markets and then replaces the footer's
currency and language selects; with one market those selects stay.
"""

import re
import unittest

from test_section_render import HAVE_DJANGO, SectionRenderTestCase

GB = {"country": {"code": "GB", "name": "United Kingdom"}, "language": "en", "currency": {"code": "GBP", "symbol": "£"}}
US = {"country": {"code": "US", "name": "United States"}, "language": "en", "currency": {"code": "USD", "symbol": "$"}}
CA_EN = {"country": {"code": "CA", "name": "Canada"}, "language": "en", "currency": {"code": "CAD", "symbol": "$"}}
CA_FR = {"country": {"code": "CA", "name": "Canada"}, "language": "fr", "currency": {"code": "CAD", "symbol": "$"}}


def request_for(market):
    return {
        "COUNTRY_CODE": market["country"]["code"],
        "LANGUAGE_CODE": market["language"],
        "CURRENCY_CODE": market["currency"]["code"],
    }


@unittest.skipUnless(HAVE_DJANGO, 'needs Django: pip install "django==4.2.*"')
class RegionSelectorRenderTestCase(SectionRenderTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        from django import template

        # The test engine has no URLconf; render a URL name as a path so forms are checkable.
        stubs = template.Library()

        @stubs.simple_tag(name="url")
        def url(name, *args, **kwargs):
            return "/" + name.replace(":", "/") + "/"

        cls.engine.template_builtins.append(stubs)

    def markets(self, partial, geos, active, settings=None, **context):
        values = {
            "storefront_geos": geos,
            "geo": active,
            "request": request_for(active),
            "language_neutral_url_path": "/shop/",
        }
        values.update(context)
        return self.render(partial, settings or {}, **values)


class RegionSelectorMarkup(RegionSelectorRenderTestCase):
    def test_one_market_renders_nothing(self):
        self.assertEqual(self.markets("region_selector.html", [GB], GB).strip(), "")
        self.assertEqual(self.markets("region_selector.html", [], GB).strip(), "")

    def test_one_form_per_market_posting_to_set_storefront(self):
        html = self.markets("region_selector.html", [GB, US], GB, region_context="header")
        forms = re.findall(r"<form[^>]*>.*?</form>", html, flags=re.S)
        self.assertEqual(len(forms), 2)
        for form, market in zip(forms, (GB, US)):
            self.assertIn('action="/core/set-storefront/"', form)
            self.assertIn('method="post"', form)
            self.assertIn("data-region-form", form)
            self.assertIn(f'name="country" value="{market["country"]["code"]}"', form)
            self.assertIn(f'name="language" value="{market["language"]}"', form)
            self.assertIn(f'name="currency" value="{market["currency"]["code"]}"', form)
            self.assertIn('name="next" value="/shop/"', form)
        self.assertIn("spark-region-selector--header", html)

    def test_active_market_is_marked_and_summarised(self):
        html = self.markets("region_selector.html", [GB, US], US)
        self.assertEqual(html.count('aria-current="true"'), 1)
        current = re.search(r'<button[^>]*aria-current="true"[^>]*>(.*?)</button>', html, flags=re.S).group(1)
        self.assertIn("United States", current)
        summary = re.search(r"<summary[^>]*>(.*?)</summary>", html, flags=re.S).group(1)
        self.assertIn('<span class="spark-region-selector__current">United States · USD</span>', summary)
        self.assertNotIn("aria-label", summary)
        self.assertIn('class="sr-only"', summary)

    def test_summary_uses_the_market_matching_the_request_without_geo(self):
        html = self.markets("region_selector.html", [GB, US], US, geo=None)
        current = re.search(r'<span class="spark-region-selector__current">(.*?)</span>', html, flags=re.S).group(1)
        self.assertEqual(current, "United States · USD")

    def test_summary_is_empty_for_the_css_fallback_when_no_market_matches(self):
        html = self.markets("region_selector.html", [GB, US], GB, request={"COUNTRY_CODE": "FR", "LANGUAGE_CODE": "fr", "CURRENCY_CODE": "EUR"})
        self.assertIn('<span class="spark-region-selector__current"></span><span class="spark-region-selector__fallback">FR · EUR</span>', html)
        self.assertNotIn('aria-current="true"', html)

    def test_one_language_hides_language_codes(self):
        html = self.markets("region_selector.html", [GB, US], GB)
        self.assertNotIn("(EN)", html)

    def test_same_country_markets_show_language_codes(self):
        html = self.markets("region_selector.html", [CA_EN, CA_FR, US], CA_FR)
        buttons = re.findall(r"<button[^>]*>\s*(.*?)\s*</button>", html, flags=re.S)
        self.assertEqual(buttons, ["Canada (EN) · $ CAD", "Canada (FR) · $ CAD", "United States (EN) · $ USD"])
        self.assertEqual(len(set(buttons)), 3)
        summary = re.search(r"<summary[^>]*>(.*?)</summary>", html, flags=re.S).group(1)
        self.assertIn("Canada (FR) · CAD", summary)


class FooterLocaleRow(RegionSelectorRenderTestCase):
    def footer(self, geos, placement=None, pay_icons=(), currencies=(), languages=()):
        settings = {"pay_icons": list(pay_icons)}
        if placement is not None:
            settings["region_selector_placement"] = placement
        active = geos[0] if geos else GB
        return self.markets(
            "footer.html",
            geos,
            active,
            settings=settings,
            currencies=list(currencies),
            languages_active_storefront=list(languages),
        )

    def row(self, html):
        return "border-t border-slate-200 mt-8 pt-6" in html

    def test_one_market_keeps_currency_and_language_selects(self):
        html = self.footer([GB], currencies=[{"code": "GBP"}, {"code": "USD"}], languages=[("en", "English"), ("fr", "Français")])
        self.assertIn('id="set-currency"', html)
        self.assertIn('id="set-language"', html)
        self.assertNotIn("onchange", html)
        self.assertNotIn("data-region-selector", html)

    def test_multiple_markets_replace_the_selects_with_the_selector(self):
        for placement in (None, "footer", "both"):
            with self.subTest(placement=placement):
                html = self.footer([GB, US], placement, currencies=[{"code": "GBP"}, {"code": "USD"}], languages=[("en", "English"), ("fr", "Français")])
                self.assertIn("spark-region-selector--footer", html)
                self.assertNotIn('id="set-currency"', html)
                self.assertNotIn('id="set-language"', html)

    def test_header_or_none_placement_leaves_no_footer_switcher_or_empty_row(self):
        for placement in ("header", "none"):
            with self.subTest(placement=placement):
                html = self.footer([GB, US], placement, currencies=[{"code": "GBP"}, {"code": "USD"}], languages=[("en", "English"), ("fr", "Français")])
                self.assertNotIn("data-region-selector", html)
                self.assertNotIn('id="set-currency"', html)
                self.assertFalse(self.row(html))

    def test_one_language_and_no_icons_renders_no_empty_row(self):
        html = self.footer([GB], languages=[("en", "English")])
        self.assertFalse(self.row(html))


class HeaderPlacement(RegionSelectorRenderTestCase):
    def test_header_and_mobile_menu_follow_placement(self):
        for placement, shown in (("footer", False), ("none", False), ("header", True), ("both", True)):
            with self.subTest(placement=placement):
                header = self.markets("header.html", [GB, US], GB, settings={"region_selector_placement": placement})
                self.assertEqual("spark-region-selector--header" in header, shown)
                self.assertEqual("spark-region-selector--mobile" in header, shown)


    def test_one_market_header_has_no_empty_wrapper(self):
        for placement in ("header", "both"):
            with self.subTest(placement=placement):
                header = self.markets("header.html", [GB], GB, settings={"region_selector_placement": placement})
                self.assertNotIn('<div class="hidden md:block">', header)


if __name__ == "__main__":
    unittest.main()
