"""Render homepage section partials with Theme Settings values and check the markup.

Each test class renders a real partial with values a store can save.
"""

import importlib.util
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "check-dtl.py"

spec = importlib.util.spec_from_file_location("check_dtl_render", SCRIPT)
check_dtl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_dtl)

try:
    import django  # noqa: F401

    HAVE_DJANGO = True
except ImportError:
    HAVE_DJANGO = False


@unittest.skipUnless(HAVE_DJANGO, 'needs Django: pip install "django==4.2.*"')
class SectionRenderTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from django.template import Engine

        base = check_dtl.build_engine(check_dtl.load_inventory())
        cls.engine = Engine(
            dirs=[str(ROOT)],
            debug=True,
            builtins=base.builtins,
            libraries=base.libraries,
        )

    def render(self, partial, settings, **context):
        from django.template import Context

        template = self.engine.get_template(f"partials/{partial}")
        return template.render(Context({"settings": settings, **context}))


class PressLogosLinks(SectionRenderTestCase):
    def render_logo(self, alt):
        return self.render("press_logo_item.html", {}, image="/logo.png", alt=alt, url="/press/")

    def test_link_needs_alt_text_with_words(self):
        for alt in ("", None, " ", "   "):
            with self.subTest(alt=alt):
                html = self.render_logo(alt)
                self.assertNotIn("<a ", html)
                self.assertIn('alt=""', html)
        html = self.render_logo("The Daily Paper")
        self.assertIn('<a href="/press/"', html)
        self.assertIn('alt="The Daily Paper"', html)



class ValuePropsColumns(SectionRenderTestCase):
    """The platform saves a range value as a float, so a saved 3 with no unit arrives as `3.0`."""

    def settings(self, columns):
        values = {"show_value_props": True, "value_props_columns": columns}
        for n in range(1, 7):
            values[f"value_props_item_{n}_title"] = f"Benefit {n}"
        return values

    def desktop_columns(self, html):
        grid = re.search(r'<ul role="list" class="([^"]*)"', html).group(1)
        return re.findall(r"lg:grid-cols-(\d)", grid)

    def test_saved_values_set_the_desktop_columns(self):
        for saved, expected in (("2", "2"), ("2.0", "2"), ("3", "3"), ("3.0", "3"), ("4.0", "4"), (3.0, "3")):
            with self.subTest(saved=saved):
                html = self.render("section_value_props.html", self.settings(saved))
                self.assertEqual(self.desktop_columns(html), [expected])

    def test_missing_value_uses_four_columns(self):
        html = self.render("section_value_props.html", self.settings(None))
        self.assertEqual(self.desktop_columns(html), ["4"])

    def test_titles_of_only_spaces_count_as_empty(self):
        settings = self.settings("4")
        settings["value_props_item_2_title"] = "   "
        for n in (4, 5, 6):
            settings[f"value_props_item_{n}_title"] = ""
        html = self.render("section_value_props.html", settings)
        self.assertEqual(html.count("<li"), 2)
        self.assertEqual(self.desktop_columns(html), ["2"])


class FaqEmptyAnswers(SectionRenderTestCase):
    BLANKS = ("", None, "<p><br></p>", "<p>&nbsp;</p>", "<p>&#160;</p>", "<p>&#xA0;</p>",
              "<p>&#xa0;</p>", "<p>&#Xa0;</p>", "<p>&NBSP;</p>", "<p>\u00a0</p>")

    def settings(self, first_answer):
        return {
            "show_faq": True,
            "faq_open_first": True,
            "faq_item_1_question": "Blank question",
            "faq_item_1_answer": first_answer,
            "faq_item_2_question": "Real question",
            "faq_item_2_answer": "<p>A real answer.</p>",
        }

    def test_blank_answers_are_skipped_and_the_first_real_answer_opens(self):
        for blank in self.BLANKS:
            with self.subTest(answer=blank):
                html = self.render("section_faq.html", self.settings(blank))
                self.assertNotIn("Blank question", html)
                self.assertEqual(html.count("<details"), 1)
                self.assertRegex(html, r"<details[^>]* open>")

    def test_question_of_only_spaces_is_skipped(self):
        settings = self.settings("<p>An answer.</p>")
        settings["faq_item_1_question"] = "   "
        html = self.render("section_faq.html", settings)
        self.assertEqual(html.count("<details"), 1)
        self.assertIn("Real question", html)
        self.assertRegex(html, r"<details[^>]* open>")

    def test_all_blank_answers_hide_the_section(self):
        settings = self.settings("<p>&#xa0;</p>")
        settings["faq_item_2_answer"] = "<p>&nbsp;</p>"
        self.assertNotIn("<section", self.render("section_faq.html", settings))


class TestimonialsLayout(SectionRenderTestCase):
    def settings(self, layout):
        values = {"show_testimonials": True, "testimonials_layout": layout}
        for n in range(1, 5):
            values[f"testimonials_item_{n}_quote"] = f"Quote number {n}"
        return values

    def test_grid_ignores_a_single_variable_from_the_caller(self):
        for inherited in (None, True, "1"):
            with self.subTest(inherited=inherited):
                html = self.render("section_testimonials.html", self.settings("grid"), single=inherited)
                self.assertEqual(html.count("<blockquote"), 4)

    def test_single_layout_shows_the_first_quote(self):
        html = self.render("section_testimonials.html", self.settings("single"), single=False)
        self.assertEqual(html.count("<blockquote"), 1)
        self.assertIn("Quote number 1", html)

    def test_star_rating_accepts_a_number_or_a_string(self):
        for rating in ("2", 2):
            with self.subTest(rating=rating):
                html = self.render("testimonial_item.html", {}, n="1", quote="Great", rating=rating,
                                   first_slot="1", item_count=1)
                self.assertEqual(html.count('fill="currentColor"'), 2)
                self.assertEqual(html.count('fill="none"'), 3)


class CtaBandRender(SectionRenderTestCase):
    def settings(self, **values):
        base = {"show_cta_band": True, "cta_band_heading": "Ready when you are",
                "cta_band_cta_text": "Shop the range", "cta_band_cta_url": "/shop/"}
        base.update(values)
        return base

    def test_heading_of_only_spaces_renders_nothing_live(self):
        html = self.render("section_cta_band.html", self.settings(cta_band_heading="   "))
        self.assertNotIn("<section", html)

    def test_overlay_opacity_over_a_background_image(self):
        for saved, expected in ((0, "opacity: 0;"), ("0.0%", "opacity: 0.0%;"), ("60%", "opacity: 60%;"),
                                (None, "opacity: 40%;")):
            with self.subTest(saved=saved):
                html = self.render("section_cta_band.html", self.settings(
                    cta_band_bg_image="/band.jpg", cta_band_overlay_opacity=saved))
                self.assertIn(expected, html)

    def test_no_overlay_without_a_background_image(self):
        html = self.render("section_cta_band.html", self.settings(cta_band_overlay_opacity="60%"))
        self.assertNotIn("opacity:", html)

    def test_button_text_without_a_url_renders_no_button(self):
        html = self.render("section_cta_band.html", self.settings(cta_band_cta_url=""))
        self.assertIn("Ready when you are", html)
        self.assertNotIn('class="btn', html)
        html = self.render("section_cta_band.html", self.settings())
        self.assertIn('href="/shop/"', html)


if __name__ == "__main__":
    unittest.main()


class ProcessStepsRender(SectionRenderTestCase):
    def settings(self, *titles, **extra):
        values = {"show_process_steps": True, **extra}
        for n, title in enumerate(titles, 1):
            values[f"process_steps_step_{n}_title"] = title
        return values

    def test_section_needs_two_titled_steps(self):
        for titles in (("Pick",), ("Pick", " "), ("Pick", "   ", "")):
            with self.subTest(titles=titles):
                self.assertNotIn("<section", self.render("section_process_steps.html", self.settings(*titles)))
        html = self.render("section_process_steps.html", self.settings("Pick", " ", "Pack"))
        self.assertIn("<ol", html)
        self.assertEqual(html.count("<li"), 2)

    def test_step_titles_are_h3_under_a_heading_and_h2_without(self):
        html = self.render("section_process_steps.html", self.settings("Pick", "Pack", process_steps_heading="How it works"))
        self.assertIn('id="process-steps-heading"', html)
        self.assertEqual(html.count("<h3"), 2)
        html = self.render("section_process_steps.html", self.settings("Pick", "Pack", process_steps_heading=" "))
        self.assertNotIn("process-steps-heading", html)
        self.assertNotIn("<h3", html)

    def test_eyebrow_intro_and_body_of_only_spaces_render_nothing(self):
        html = self.render("section_process_steps.html", self.settings(
            "Pick", "Pack", process_steps_eyebrow=" ", process_steps_intro="  ", process_steps_step_1_body=" "))
        self.assertNotIn("<p", html)
        html = self.render("section_process_steps.html", self.settings(
            "Pick", "Pack", process_steps_eyebrow="Simple", process_steps_intro="Three steps.", process_steps_step_1_body="Choose."))
        self.assertEqual(html.count("<p"), 3)


class ComparisonTableRender(SectionRenderTestCase):
    def settings(self, columns, rows, **extra):
        values = {"show_comparison_table": True, **extra}
        for n, label in enumerate(columns, 1):
            values[f"comparison_table_column_{n}_label"] = label
        for n, label in enumerate(rows, 1):
            values[f"comparison_table_row_{n}_label"] = label
        return values

    def table(self, *args, **extra):
        return self.render("section_comparison_table.html", self.settings(*args, **extra))

    def test_section_needs_two_columns_and_one_row(self):
        for columns, rows in ((("Us",), ("Price",)), (("Us", "Them"), ()), (("Us", " "), ("Price",)), (("Us", "Them"), (" ",))):
            with self.subTest(columns=columns, rows=rows):
                self.assertNotIn("<section", self.table(columns, rows))
        html = self.table(("Us", " ", "Them"), ("Price", "  ", "Shipping"))
        self.assertEqual(html.count('<th scope="col"'), 2)
        self.assertEqual(html.count('<th scope="row"'), 2)

    def test_yes_and_no_render_icons_and_other_values_render_as_text(self):
        html = self.table(("Us", "Them"), ("Price",), comparison_table_row_1_col_1=" Yes ",
                          comparison_table_row_1_col_2="no")
        self.assertEqual(html.count('class="sr-only"'), 2)
        html = self.table(("Us", "Them"), ("Price",), comparison_table_row_1_col_1="$20",
                          comparison_table_row_1_col_2="Yes, with fees")
        self.assertNotIn('class="sr-only"', html)
        self.assertIn("$20", html)
        self.assertIn("Yes, with fees", html)

    def test_highlight_accepts_a_number_or_a_string(self):
        for saved in ("2", 2):
            with self.subTest(saved=saved):
                html = self.table(("Us", "Them"), ("Price", "Speed"), comparison_table_highlight=saved)
                self.assertEqual(html.count("bg-[var(--comparison-table-tint)]"), 3)
        html = self.table(("Us", "Them"), ("Price",), comparison_table_highlight="none")
        self.assertNotIn("bg-[var(--comparison-table-tint)]", html)

    def test_highlight_uses_no_positioned_cells(self):
        html = self.table(("Us", "Them"), ("Price",), comparison_table_highlight="1")
        self.assertNotIn("before:", html)
        self.assertNotIn("isolate", html)

    def test_intro_of_only_spaces_renders_nothing(self):
        self.assertNotIn("<p", self.table(("Us", "Them"), ("Price",), comparison_table_intro="  "))
        self.assertIn("<p", self.table(("Us", "Them"), ("Price",), comparison_table_intro="How we compare."))

