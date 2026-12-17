"""Gene-page links to outside resources point at hosts that still exist.

dictyExpress moved: dictyexpress.research.bcm.edu no longer resolves (checked
2026-12-17), and app.dictyexpress.org/bcm/?genes=<DDB_G id> opens the app with
the gene selected (biolab/dictyexpress-js reads the `genes` query parameter).
Stdlib only.
"""
import pathlib
import re
import unittest

APP = (pathlib.Path(__file__).resolve().parent.parent / "app.js").read_text()


class ExternalLinkTest(unittest.TestCase):
    def test_dictyexpress_uses_the_live_host(self):
        self.assertNotIn("https://dictyexpress.research.bcm.edu", APP)
        self.assertIn("https://app.dictyexpress.org/bcm/?genes=${encodeURIComponent(ddb)}", APP)

    def test_dictyexpress_link_shown_on_gene_page(self):
        self.assertRegex(APP, re.compile(r'\["dictyExpress",'))
        self.assertIn("single-cell expression in dictyExpress", APP)


if __name__ == "__main__":
    unittest.main()
