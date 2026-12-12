"""Range settings carry their unit from the platform, so templates must not add one.

The platform settings cleaner returns a saved `range` value as
`f"{value}{unit}"`. A template that writes `{{ settings.x }}%` therefore
serves `30%%`, which the browser drops as an invalid declaration.
"""

import importlib.util
import json
import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TEMPLATE_DIRS = ("layouts", "partials", "templates")

try:
    import django  # noqa: F401

    HAVE_DJANGO = True
except ImportError:
    HAVE_DJANGO = False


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
                r"settings\." + re.escape(setting["name"]) + r"\|default:(?:'([^']*)'|\"([^\"]*)\"|([^\s|}%]+))"
            )
            for path in template_files():
                for match in fallback.finditer(path.read_text()):
                    value = next(group for group in match.groups() if group is not None)
                    with self.subTest(setting=setting["name"], template=str(path.relative_to(ROOT)), fallback=value):
                        self.assertTrue(value.endswith(setting["unit"]))

    def test_fallback_pattern_reads_every_quote_style(self):
        pattern = re.compile(r"settings\.x\|default:(?:'([^']*)'|\"([^\"]*)\"|([^\s|}%]+))")
        for source, expected in (("{{ settings.x|default:'30%' }}", "30%"),
                                 ('{{ settings.x|default:"20" }}', "20"),
                                 ("{{ settings.x|default:20 }}", "20")):
            with self.subTest(source=source):
                match = pattern.search(source)
                self.assertEqual(next(g for g in match.groups() if g is not None), expected)


def unit_declarations():
    """Each CSS declaration value in a template that prints a range setting with a unit."""
    for setting in [s for s in range_settings() if s.get("unit")]:
        pattern = re.compile(r"[\w-]+:\s*([^;\"]*settings\." + re.escape(setting["name"]) + r"\b[^;\"]*);")
        for path in template_files():
            for match in pattern.finditer(path.read_text()):
                yield setting, path, match.group(1)


@unittest.skipUnless(HAVE_DJANGO, 'needs Django: pip install "django==4.2.*"')
class RenderedUnitTests(unittest.TestCase):
    """Render each declaration value with what the platform returns, so a unit added after a tag fails."""

    @classmethod
    def setUpClass(cls):
        spec = importlib.util.spec_from_file_location("check_dtl_units", ROOT / "scripts" / "check-dtl.py")
        check_dtl = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(check_dtl)
        cls.engine = check_dtl.build_engine(check_dtl.load_inventory())

    def test_declarations_render_one_unit(self):
        from django.template import Context

        found = list(unit_declarations())
        self.assertTrue(found, "expected a declaration that prints a range setting")
        for setting, path, expression in found:
            unit = setting["unit"]
            template = self.engine.from_string(expression)
            for saved in ("30" + unit, "0.0" + unit, "100" + unit, "45.0" + unit, None, 0):
                with self.subTest(setting=setting["name"], template=str(path.relative_to(ROOT)), saved=saved):
                    value = template.render(Context({"settings": {setting["name"]: saved}})).strip()
                    self.assertRegex(value, r"^(0|\d+(\.\d+)?" + re.escape(unit) + r")$")

    def test_a_unit_after_the_endif_fails(self):
        from django.template import Context

        expression = "{% if settings.x == 0 %}0{% else %}{{ settings.x|default:'30%' }}{% endif %}%"
        value = self.engine.from_string(expression).render(Context({"settings": {"x": "30%"}}))
        self.assertNotRegex(value, r"^(0|\d+(\.\d+)?%)$")


if __name__ == "__main__":
    unittest.main()
