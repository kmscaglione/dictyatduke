"""Paper-curation queue: DDPHENO mapping of AI phenotypes, and the curator's
"add to GO / add phenotype" trail.

Both drafting routes (the server's own AI draft and the Claude Code batch
import) must give every phenotype the same shape: the observation in plain
words plus a DDPHENO term, or an explicit no_term flag. Nothing is silently
dropped. Author submissions keep the AI's mapping for entries they left as
drafted. Stdlib only; runs against a temporary drafts file, never the real one.
"""
import json
import os
import pathlib
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("CURATOR_PASSWORD", "test-secret-pw")  # before importing serve
import serve  # noqa: E402


class MapPhenotypeTest(unittest.TestCase):
    def test_valid_id_takes_the_ontology_name(self):
        m = serve.map_phenotype({"phenotype": "more lysosomal enzymes secreted",
                                 "ddpheno_id": "ddpheno:0000433", "ddpheno_term": "wrong name"})
        self.assertEqual(m["ddpheno_id"], "DDPHENO:0000433")
        self.assertEqual(m["ddpheno_term"], "increased secretion of lysosomal enzymes")
        self.assertNotIn("no_term", m)

    def test_term_name_and_synonym_resolve(self):
        m = serve.map_phenotype({"phenotype": "x", "ddpheno_term": "aberrant proteasomal protein catabolic process"})
        self.assertEqual(m["ddpheno_id"], "DDPHENO:0000810")
        m = serve.map_phenotype({"phenotype": "Aberrant  spore pigmentation"})   # a synonym
        self.assertEqual(m["ddpheno_id"], "DDPHENO:0000001")

    def test_older_phenotype_id_field_still_read(self):
        self.assertEqual(serve.map_phenotype({"phenotype": "x", "phenotype_id": "DDPHENO:0000433"})["ddpheno_id"],
                         "DDPHENO:0000433")

    def test_no_term_is_flagged_not_dropped(self):
        m = serve.map_phenotype({"phenotype": "something no ontology covers"})
        self.assertTrue(m["no_term"])
        self.assertEqual(m["ddpheno_note"], "No suitable DDPHENO term")

    def test_invented_id_is_named_in_the_flag(self):
        m = serve.map_phenotype({"phenotype": "x", "ddpheno_id": "DDPHENO:9999999"})
        self.assertTrue(m["no_term"])
        self.assertIn("DDPHENO:9999999", m["ddpheno_note"])

    def test_clean_phenotypes_keeps_everything(self):
        rows = serve.clean_phenotypes([
            {"gene": "cln5", "phenotype": "secretes more lysosomal enzymes", "ddpheno_id": "DDPHENO:0000433",
             "support": "quote"},
            {"gene": "cln5", "phenotype": "an unmappable observation", "negative": True},
            "not a dict", {"gene": "x", "phenotype": ""},
        ])
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["phenotype"], "secretes more lysosomal enzymes")   # observation kept
        self.assertEqual(rows[0]["support"], "quote")
        self.assertTrue(rows[1]["no_term"] and rows[1]["negative"])

    def test_server_route_uses_the_same_shape(self):
        rows = serve._normalize_phenotypes([{"gene": "g", "phenotype": "no ontology term for this"}])
        self.assertEqual(len(rows), 1)                  # used to be dropped
        self.assertTrue(rows[0]["no_term"])


class DraftStoreTest(unittest.TestCase):
    """Import, author submission and the added-record trail on a temp store."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.real_path = serve.PAPER_DRAFTS_PATH
        serve.PAPER_DRAFTS_PATH = pathlib.Path(self.tmp.name) / "drafts.json"
        serve.PAPER_DRAFTS_PATH.write_text(json.dumps({"drafts": [
            {"pmid": "123", "token": "tok", "title": "t", "status": "sent", "genes": []}]}))
        # Curation is done from full text only, so the test paper has one.
        self.real_ft = serve.FULLTEXT_DIR
        serve.FULLTEXT_DIR = pathlib.Path(self.tmp.name) / "fulltext"
        serve.store_full_text("123", {"source": "test", "chars": 600, "text": "FULL PAPER TEXT " * 40, "url": ""})

    def tearDown(self):
        serve.PAPER_DRAFTS_PATH = self.real_path
        serve.FULLTEXT_DIR = self.real_ft
        self.tmp.cleanup()

    def draft(self):
        return serve._load_paper_drafts()["drafts"][0]

    def test_import_maps_and_flags(self):
        serve.import_curation_results([{"pmid": "123", "phenotypes": [
            {"gene": "cln5", "phenotype": "elevated lysosomal enzyme secretion", "ddpheno_id": "DDPHENO:0000433"},
            {"gene": "cln5", "phenotype": "free text the ontology lacks", "ddpheno_id": ""},
        ]}])
        ph = self.draft()["ai"]["phenotypes"]
        self.assertEqual(ph[0]["ddpheno_term"], "increased secretion of lysosomal enzymes")
        self.assertTrue(ph[1]["no_term"])

    def test_redraft_keeps_the_earlier_draft(self):
        serve.import_curation_results([{"pmid": "123", "summary": "first",
                                        "phenotypes": [{"gene": "g", "phenotype": "old free text"}]}])
        serve.import_curation_results([{"pmid": "123", "summary": "second"}])
        d = self.draft()
        self.assertEqual(d["ai"]["summary"], "second")
        self.assertEqual(d["ai_history"][-1]["summary"], "first")
        self.assertEqual(d["ai_history"][-1]["phenotypes"][0]["phenotype"], "old free text")
        self.assertTrue(d["ai_history"][-1]["replaced_at"])
        for i in range(8):
            serve.import_curation_results([{"pmid": "123", "summary": f"again {i}"}])
        self.assertEqual(self.draft()["ai_history"][0]["summary"], "first")   # what the author saw, never trimmed

    def test_bundle_carries_the_ontology(self):
        b = serve.paper_export_bundle()
        self.assertGreater(len(b["phenotype_ontology"]), 500)
        self.assertTrue(all(t["id"].startswith("DDPHENO:") for t in b["phenotype_ontology"]))
        self.assertIn("ddpheno_id", b["instructions"])

    def test_author_submission_keeps_or_clears_mapping(self):
        serve.import_curation_results([{"pmid": "123", "phenotypes": [
            {"gene": "cln5", "phenotype": "elevated lysosomal enzyme secretion", "ddpheno_id": "DDPHENO:0000433"},
            {"gene": "cln5", "phenotype": "free text the ontology lacks"},
        ]}])
        serve.paper_session_submit("tok", {"curation": {"phenotypes": [
            {"gene": "cln5", "phenotype": "Elevated lysosomal enzyme  secretion"},   # as drafted
            {"gene": "cln5", "phenotype": "free text the ontology lacks"},           # as drafted, no term
            {"gene": "cln5", "phenotype": "author rewrote this entirely"},           # new wording
            {"gene": "cln5", "phenotype": "aberrant spore color"},                   # exact DDPHENO name
        ]}})
        ph = self.draft()["submission"]["phenotypes"]
        self.assertEqual(ph[0]["ddpheno_id"], "DDPHENO:0000433")
        self.assertTrue(ph[1].get("no_term"))
        self.assertNotIn("ddpheno_id", ph[2])          # unmapped, and NOT claimed as "no term"
        self.assertNotIn("no_term", ph[2])
        self.assertEqual(ph[3]["ddpheno_id"], "DDPHENO:0000001")

    def test_added_record_survives_resubmission(self):
        cur = {"go": [{"gene": "cln5", "term": "phagocytosis", "aspect": "P", "go_id": "GO:0006909"}]}
        serve.paper_session_submit("tok", {"curation": cur})
        key = serve.annotate_submission(self.draft()["submission"])["go"][0]["key"]
        self.assertTrue(serve.record_submission_added("123", key, "GO:0006909 phagocytosis, IMP", "Bob"))
        self.assertFalse(serve.record_submission_added("123", "go:nonexistent", "x", "Bob"))
        serve.paper_session_submit("tok", {"curation": cur})          # unchanged resubmission
        item = serve.annotate_submission(self.draft()["submission"])["go"][0]
        self.assertEqual(item["added"][0]["what"], "GO:0006909 phagocytosis, IMP")


class ReturnedPaperTest(DraftStoreTest):
    """Redraft and term suggestions on a paper an author has returned."""

    def setUp(self):
        super().setUp()
        self.saved = {k: getattr(serve, k) for k in (
            "fetch_pubmed_meta", "fetch_pubmed_full", "_build_draft", "_analyze_generate", "ANTHROPIC_API_KEY",
            "GEMINI_API_KEY", "PAPER_AUTODRAFT", "_analyze_record_tokens", "_SUGGEST_BATCH")}
        serve.fetch_pubmed_meta, serve.fetch_pubmed_full = (lambda ids: []), (lambda ids: {})
        serve.ANTHROPIC_API_KEY, serve.GEMINI_API_KEY, serve.PAPER_AUTODRAFT = "", "k", "gemini"
        serve._analyze_record_tokens = lambda n: None

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(serve, k, v)
        super().tearDown()

    def returned(self):
        serve.import_curation_results([{"pmid": "123", "phenotypes": [
            {"gene": "g", "phenotype": "AI original wording"}, {"gene": "g", "phenotype": "left unticked"},
            {"gene": "g", "phenotype": "kept", "ddpheno_id": "DDPHENO:0000433"}]}])
        serve.paper_session_submit("tok", {"note": "SECRET NOTE", "submitter": "Author Name", "curation": {"phenotypes": [
            {"gene": "g", "phenotype": "author wording", "edited": True, "figure": "Fig 1"},
            {"gene": "g", "phenotype": "kept"},
            {"gene": "g", "phenotype": "HELD entry", "unsure": True}]}})
        return self.draft()

    def stub_ai(self, reply):
        self.prompts = []
        def gen(q, ctx):
            self.prompts.append(q)
            return (reply(q) if callable(reply) else reply), 1
        serve._analyze_generate = gen

    def build(self, ai):
        serve._build_draft = lambda p: {"genes": [], "ai": ai, "token": "other"}

    def test_redraft_keeps_original_and_submission(self):
        before = self.returned()
        self.build({"ok": True, "summary": "new", "phenotypes": []})
        self.assertTrue(serve.redraft_paper("123").get("ok"))
        d = self.draft()
        self.assertEqual(d["submission"], before["submission"])
        self.assertEqual((d["token"], d["status"]), (before["token"], before["status"]))
        kept = [p["phenotype"] for p in d["ai_history"][-1]["phenotypes"]]
        self.assertEqual(kept, ["AI original wording", "left unticked", "kept"])
        self.assertNotIn("curated_source", d)
        serve.paper_session_submit("tok", {"curation": {"phenotypes": [{"gene": "g", "phenotype": "kept"}]}})
        self.assertEqual(self.draft()["submission"]["phenotypes"][0]["ddpheno_id"], "DDPHENO:0000433")

    def test_failed_redraft_changes_nothing(self):
        before = self.returned()
        self.build({"ok": False, "note": "AI failed."})
        self.assertIn("Nothing was changed", serve.redraft_paper("123")["error"])
        self.assertEqual(self.draft(), before)

    def test_reply_without_json_is_not_a_draft(self):
        self.stub_ai("I can't help with that request.")
        self.assertFalse(serve._curation_ai_draft({"pmid": "1", "abstract": "a"}, [], full_text="x")["ok"])

    def test_author_submitting_during_a_redraft_is_kept(self):
        def slow(p):
            serve.paper_session_submit("tok", {"curation": {"phenotypes": [{"gene": "g", "phenotype": "arrived meanwhile"}]}})
            return {"genes": [], "ai": {"ok": True, "phenotypes": []}, "token": "other"}
        serve._build_draft = slow
        serve.redraft_paper("123")
        self.assertEqual(self.draft()["submission"]["phenotypes"][0]["phenotype"], "arrived meanwhile")

    GOOD = json.dumps({"terms": [
        {"n": 1, "id": "DDPHENO:0000433", "name": "increased secretion of lysosomal enzymes"}, {"n": 2, "id": "", "name": ""}]})

    def test_suggestions_leave_the_submission_alone(self):
        before = self.returned()
        self.stub_ai(self.GOOD)
        r = serve.suggest_submission_terms("123", "Bob")
        self.assertEqual((r["suggested"], r["no_term"], r["held_back"], r["unanswered"]), (1, 1, 1, 0))
        d = self.draft()
        sugs = d.pop("term_suggestions")
        self.assertEqual(d, before)                                  # everything else identical
        self.assertEqual(len(sugs), 2)
        view = serve.curator_submission_view({**d, "term_suggestions": sugs})["phenotypes"]
        self.assertEqual(view[0]["suggestion"]["ddpheno_id"], "DDPHENO:0000433")
        self.assertTrue(view[1]["suggestion"]["no_term"])
        self.assertEqual(view[2]["suggestion"], {})

    def test_private_text_never_reaches_the_ai_or_the_author(self):
        self.returned()
        self.stub_ai(self.GOOD)
        serve.suggest_submission_terms("123", "Bob")
        sent = " ".join(self.prompts)
        self.assertIn("author wording", sent)
        for private in ("SECRET NOTE", "HELD entry", "Author Name", "tok\""):
            self.assertNotIn(private, sent)
        self.assertNotIn("suggestion", json.dumps(serve.paper_session_get("tok")[1]))

    def test_id_and_name_must_agree(self):
        self.returned()
        for tid, name in (("DDPHENO:0000433", "aberrant spore color"), ("DDPHENO:9999999", "made up"), ("DDPHENO:0000433", "")):
            self.stub_ai(json.dumps({"terms": [{"n": 1, "id": tid, "name": name}, {"n": 99, "id": tid, "name": name}]}))
            r = serve.suggest_submission_terms("123", "Bob")
            self.assertEqual((r["suggested"], r["no_term"], r["unanswered"]), (0, 1, 1))

    def test_failed_suggestion_saves_nothing(self):
        before = self.returned()
        serve._SUGGEST_BATCH = 1                                     # second batch fails
        self.stub_ai(lambda q: self.GOOD if len(self.prompts) == 1 else "no JSON here")
        with self.assertRaises(ValueError):
            serve.suggest_submission_terms("123", "Bob")
        self.assertEqual(self.draft(), before)


class BackupScriptTest(unittest.TestCase):
    """The pushed copy of the paper drafts carries nothing private."""

    def test_redacted_copy_and_private_snapshot(self):
        import subprocess
        with tempfile.TemporaryDirectory() as t:
            t = pathlib.Path(t)
            state, repo, bare = t / "state", t / "repo", t / "bare.git"
            state.mkdir()
            git = lambda *a: subprocess.run(["git", *a], check=True, capture_output=True, text=True)
            git("init", "-q", "--bare", str(bare))
            git("clone", "-q", str(bare), str(repo))
            draft = {"pmid": "1", "token": "LINKTOKEN", "session_url": "/c?t=LINKTOKEN", "email_text": "see LINKTOKEN",
                     "corr_email": "a@example.org", "ai": {"ok": True, "summary": "kept"},
                     "ai_history": [{"summary": "original"}], "submission": {"note": "PRIVATE", "go": []}}
            (state / "curation_paper_drafts.json").write_text(json.dumps({"drafts": [draft]}))
            env = {**os.environ, "HOME": str(t), "CURATION_STATE_DIR": str(state), "CURATION_BACKUP_REPO": str(repo),
                   "CURATION_SNAPSHOT_DIR": str(t / "snaps")}
            run = lambda: subprocess.run(["bash", str(ROOT / "scripts/backup_curation.sh")], env=env, capture_output=True, text=True)
            r = run()
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            pushed = git("--git-dir", str(bare), "log", "-p", "--all").stdout
            self.assertIn("original", pushed)
            for private in ("LINKTOKEN", "a@example.org", "PRIVATE"):
                self.assertNotIn(private, pushed)
            snaps = list((t / "snaps").glob("*.json"))
            self.assertEqual(json.loads(snaps[0].read_text())["drafts"][0]["token"], "LINKTOKEN")
            self.assertEqual(snaps[0].stat().st_mode & 0o077, 0)
            # A token hiding in an unexpected field: refuse to push the new copy.
            draft["abstract"] = "stray LINKTOKEN"
            (state / "curation_paper_drafts.json").write_text(json.dumps({"drafts": [draft]}))
            self.assertIn("not pushed", run().stdout)
            self.assertNotIn("LINKTOKEN", git("--git-dir", str(bare), "log", "-p", "--all").stdout)


if __name__ == "__main__":
    unittest.main()


class FullTextOnlyTest(DraftStoreTest):
    """Curation is done from the whole manuscript, never the abstract."""

    def setUp(self):
        super().setUp()
        self.saved = {k: getattr(serve, k) for k in (
            "fetch_pubmed_meta", "fetch_pubmed_full", "fetch_full_text", "_analyze_generate",
            "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "PAPER_AUTODRAFT", "_analyze_record_tokens")}
        serve.fetch_pubmed_meta, serve.fetch_pubmed_full = (lambda ids: []), (lambda ids: {})
        serve.ANTHROPIC_API_KEY, serve.GEMINI_API_KEY, serve.PAPER_AUTODRAFT = "", "k", "gemini"
        serve._analyze_record_tokens = lambda n: None
        self.prompts = []
        def gen(q, ctx):
            self.prompts.append(q)
            return json.dumps({"summary": "drafted", "phenotypes": []}), 1
        serve._analyze_generate = gen
        # A second paper with no full text anywhere.
        store = serve._load_paper_drafts()
        store["drafts"].append({"pmid": "456", "token": "tok2", "title": "u", "status": "new",
                                "genes": [], "abstract": "ABSTRACT ONLY",
                                "ai": {"ok": True, "summary": "old abstract draft"}})
        serve._atomic_write_json(serve.PAPER_DRAFTS_PATH, store)

    def tearDown(self):
        for k, v in self.saved.items():
            setattr(serve, k, v)
        super().tearDown()

    def d(self, pmid):
        return next(x for x in serve._load_paper_drafts()["drafts"] if x["pmid"] == pmid)

    def no_copy_anywhere(self):
        serve.fetch_full_text = lambda pmid, doi=None: {"source": "none", "chars": 0, "text": "", "url": ""}

    def test_no_full_text_means_no_ai_call(self):
        r = serve._curation_ai_draft({"pmid": "456", "abstract": "ABSTRACT ONLY"}, [], full_text="")
        self.assertFalse(r["ok"])
        self.assertTrue(r["needs_fulltext"])
        self.assertEqual(self.prompts, [])

    def test_draft_uses_the_full_text_not_the_abstract(self):
        r = serve._curation_ai_draft({"pmid": "123", "abstract": "ABSTRACT ONLY"}, [])
        self.assertTrue(r["ok"])
        self.assertEqual(r["drafted_from"], "full_text")
        self.assertIn("FULL PAPER TEXT", self.prompts[0])
        self.assertNotIn("ABSTRACT ONLY", self.prompts[0])

    def test_redraft_without_full_text_changes_nothing_but_the_fetch_record(self):
        self.no_copy_anywhere()
        before = self.d("456")
        r = serve.redraft_paper("456")
        self.assertTrue(r.get("needs_fulltext"))
        self.assertIn("Upload a copy", r["error"])
        after = self.d("456")
        self.assertEqual(after["ai"], before["ai"])
        self.assertEqual(after["fulltext"]["chars"], 0)          # shows the curator the fetch found nothing
        self.assertEqual(self.prompts, [])

    def test_redraft_fetches_the_full_text_first(self):
        serve.fetch_full_text = lambda pmid, doi=None: {"source": "PMC Open Access", "chars": 900,
                                                        "text": "FETCHED MANUSCRIPT " * 50, "url": "u"}
        self.assertTrue(serve.redraft_paper("456").get("ok"))
        d = self.d("456")
        self.assertEqual(d["ai"]["drafted_from"], "full_text")
        self.assertEqual(d["ai_history"][-1]["summary"], "old abstract draft")
        self.assertEqual(d["fulltext"]["source"], "PMC Open Access")
        self.assertIn("FETCHED MANUSCRIPT", self.prompts[0])
        self.assertTrue(serve.load_full_text("456")["text"].startswith("FETCHED"))

    def test_new_draft_without_full_text_waits_for_one(self):
        self.no_copy_anywhere()
        d = serve._build_draft({"pmid": "789", "title": "t", "abstract": "ABSTRACT ONLY"})
        self.assertTrue(d["ai"]["needs_fulltext"])
        self.assertEqual(d["fulltext"]["chars"], 0)
        self.assertEqual(self.prompts, [])

    def test_batch_export_and_import_are_full_text_only(self):
        b = serve.paper_export_bundle()
        self.assertEqual([p["pmid"] for p in b["papers"]], ["123"])
        self.assertEqual(b["skipped_no_full_text"], ["456"])
        r = serve.import_curation_results([{"pmid": "456", "summary": "from an abstract"},
                                           {"pmid": "123", "summary": "from the paper"}])
        self.assertEqual((r["imported"], r["skipped_no_full_text"]), (1, ["456"]))
        self.assertEqual(self.d("456")["ai"]["summary"], "old abstract draft")
