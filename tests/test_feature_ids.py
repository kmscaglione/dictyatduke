"""dictyBase feature ids (DDB0...) resolve to their gene everywhere a gene id is
accepted: single lookups, the general search API, the ID converter, and the
gene-list tools. STRING writes them as 44689.DDB0185015, so that form works too.

act15 (DDB_G0272520) is the canary: current model DDB0185015, with historical
ids including DDB0168836 (see check_ddb0_ids in scripts/check_data.py).
Stdlib only.
"""
import json
import os
import pathlib
import sys
import threading
import unittest
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("CURATOR_PASSWORD", "test-secret-pw")  # before importing serve
import enrichment  # noqa: E402
import serve  # noqa: E402

ACT15 = "DDB_G0272520"
SPELLINGS = ("DDB0185015", "ddb0185015", " DDB0185015 ", "44689.DDB0185015", "DDB0168836")


class FeatureIdTest(unittest.TestCase):
    def test_normalizer(self):
        self.assertEqual(enrichment.norm_ddb0("44689.ddb0185015"), "DDB0185015")
        for bad in ("DDB_G0272520", "DDB018501", "DDB01850150", "9606.DDB0185015", "act15", ""):
            self.assertIsNone(enrichment.norm_ddb0(bad), bad)

    def test_ids_are_one_gene_each(self):
        d = json.loads((ROOT / "assets/ddb0_ids.json").read_text())
        ids = [i for v in d.values() for i in v.get("ids", [])]
        self.assertEqual(len(ids), len(set(ids)))

    def test_single_lookup(self):
        for t in SPELLINGS:
            self.assertEqual(serve.resolve_gene(t), ACT15, t)
        self.assertIsNone(serve.resolve_gene("DDB0999999"))

    def test_converter_both_ways(self):
        rows = serve.resolve_ids(["44689.DDB0185015", "act15", "DDB0999999"])
        self.assertEqual([r["found"] for r in rows], [True, True, False])
        self.assertEqual(rows[0]["ddb"], ACT15)
        self.assertEqual(rows[0]["via"], serve.DDB0_SOURCE)
        self.assertEqual(rows[1]["ddb0"], "DDB0185015")          # gene -> feature id too
        self.assertNotIn("via", rows[1])

    def test_gene_lists(self):
        matched, unmatched = enrichment.resolve_genes(["44689.DDB0185015", "DDB0999999"])
        self.assertEqual((matched, unmatched), ({ACT15}, ["DDB0999999"]))
        self.assertEqual(enrichment.resolve_background(["DDB0185015"])[0], {ACT15})

    def test_search_api(self):
        serve.apply_gene_overrides()
        srv = serve.Server(("127.0.0.1", 0), serve.Handler)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            url = f"http://127.0.0.1:{srv.server_address[1]}/api/search?q=44689.DDB0185015"
            res = json.loads(urllib.request.urlopen(url, timeout=30).read())["results"]
            self.assertEqual(res[0]["ddb"], ACT15)
            self.assertEqual(res[0]["via"], {"source": serve.DDB0_SOURCE, "id": "DDB0185015"})
        finally:
            srv.shutdown()


if __name__ == "__main__":
    unittest.main()
