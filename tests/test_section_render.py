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


if __name__ == "__main__":
    unittest.main()
