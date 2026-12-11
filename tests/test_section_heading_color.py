"""Section headings must carry the section's text colour themselves.

`css/input.css` gives every h1-h6 an explicit colour, and `layouts/base.html`
adds another when the global heading colour is set. A heading inside a
section that sets `color` on its container therefore never inherits that
colour: it has to set it on the heading tag.
"""

import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TEXT_COLOR = re.compile(r"settings\.(\w+_text_color)")
HEADING_TAG = re.compile(r"<h[1-6]\b[^>]*>", re.S)


class SectionHeadingColorTests(unittest.TestCase):
    def test_headings_in_coloured_sections_set_their_colour(self):
        checked = 0
        for path in sorted((ROOT / "partials").rglob("*.html")):
            text = path.read_text()
            settings = set(TEXT_COLOR.findall(text))
            if not settings:
                continue
            for tag in HEADING_TAG.findall(text):
                checked += 1
                with self.subTest(template=str(path.relative_to(ROOT)), tag=tag[:80]):
                    self.assertTrue(
                        any(setting in tag for setting in settings) or "color:" in tag,
                        "heading ignores the section text colour",
                    )
        self.assertGreater(checked, 0)


if __name__ == "__main__":
    unittest.main()
