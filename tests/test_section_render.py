"""Render homepage section partials with saved Theme Settings values.

The platform stores a `range` value as a float and returns it as a string
with its unit appended, so a saved 3 with no unit reaches the template as
`3.0`. These tests render the real partials with those values.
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


if __name__ == "__main__":
    unittest.main()
