"""Range settings carry their unit from the platform, so templates must not add one.

The platform settings cleaner returns a saved `range` value as
`f"{value}{unit}"`. A template that writes `{{ settings.x }}%` therefore
serves `30%%`, which the browser drops as an invalid declaration.
"""

import json
import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TEMPLATE_DIRS = ("layouts", "partials", "templates")


def range_settings():
    schema = json.loads((ROOT / "configs" / "settings_schema.json").read_text())
    found = []

    def walk(node):
        if isinstance(node, dict):
            if node.get("type") == "range":
                found.append(node)
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(schema)
    return found


def template_files():
    for directory in TEMPLATE_DIRS:
        yield from sorted((ROOT / directory).rglob("*.html"))


class RangeSettingTests(unittest.TestCase):
    def test_every_range_declares_step_and_unit(self):
        for setting in range_settings():
            with self.subTest(setting=setting["name"]):
                self.assertIn("step", setting)
                self.assertIn("unit", setting)

    def test_templates_do_not_append_the_unit(self):
        settings = [s for s in range_settings() if s.get("unit")]
        self.assertTrue(settings, "expected at least one range setting with a unit")
        for setting in settings:
            pattern = re.compile(
                r"\{\{\s*settings\." + re.escape(setting["name"]) + r"\b[^}]*\}\}\s*" + re.escape(setting["unit"])
            )
            for path in template_files():
                with self.subTest(setting=setting["name"], template=str(path.relative_to(ROOT))):
                    self.assertIsNone(pattern.search(path.read_text()))

    def test_unit_fallbacks_include_the_unit(self):
        for setting in [s for s in range_settings() if s.get("unit")]:
            fallback = re.compile(
                r"settings\." + re.escape(setting["name"]) + r"\|default:'([^']*)'"
            )
            for path in template_files():
                for match in fallback.finditer(path.read_text()):
                    with self.subTest(setting=setting["name"], template=str(path.relative_to(ROOT))):
                        self.assertTrue(match.group(1).endswith(setting["unit"]))


if __name__ == "__main__":
    unittest.main()
