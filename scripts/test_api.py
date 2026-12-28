#!/usr/bin/env python3
"""Smoke-test the public API against a running server.

The site has no build step and no test suite, so a broken endpoint or a data
regression only shows up when a user hits it. This hits the key endpoints and
asserts status, shape, and a few values cross-checked against the asset files
(so e.g. a gene's served location must still equal gene_index.json — the exact
class of bug the accuracy audit found).

    python3 scripts/test_api.py                       # tests http://localhost:8774
    python3 scripts/test_api.py https://www.dicty.org

Start serve.py first. Exit 0 = all passed, 1 = at least one failed. Stdlib only.
"""
import json
import re
import os
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8774").rstrip("/")

_passed = _failed = 0


def check(name, cond, detail=""):
    global _passed, _failed
    if cond:
        _passed += 1
        print(f"  ok   {name}")
    else:
        _failed += 1
        print(f"  FAIL {name}{'  — ' + detail if detail else ''}")


def get(path, timeout=20):
    """Return (status, body_text). Never raises for HTTP errors."""
    try:
        with urllib.request.urlopen(BASE + path, timeout=timeout) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception as e:  # noqa: BLE001 — connection refused etc.
        return 0, str(e)


def get_json(path, timeout=20):
    st, body = get(path, timeout)
    try:
        return st, json.loads(body)
    except ValueError:
        return st, None


def post_json(path, payload):
    """(status, parsed_json | None) for a POST; never raises."""
    try:
        req = urllib.request.Request(
            BASE + path, method="POST",
            data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:      # keep the status and error body (4xx/5xx)
        try:
            return e.code, json.loads(e.read())
        except Exception:
            return e.code, None
    except Exception:
        return 0, None


def get_headers(path):
    """(status, {lowercased header: value}) — never raises."""
    try:
        with urllib.request.urlopen(BASE + path, timeout=20) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}
    except Exception:
        return 0, {}


def head_status(path):
    """Status of a HEAD request (never raises)."""
    try:
        req = urllib.request.Request(BASE + path, method="HEAD")
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return 0


def load_asset(name):
    with open(os.path.join(ROOT, "assets", name)) as fh:
        return json.load(fh)


def main():
    print(f"=== API smoke test against {BASE} ===")
    st, _ = get("/")
    check("GET / (SPA shell)", st == 200, f"status {st}")
    if st == 0:
        print("\nServer not reachable — start serve.py first.")
        return 1

    check("GET /api/health", get("/api/health")[0] == 200)

    st, v = get_json("/api/version")
    check("GET /api/version has a version", st == 200 and isinstance(v, dict) and "version" in v)

    st, ds = get_json("/api/data-status")
    labels = [d.get("label", "") for d in (ds.get("datasets") if isinstance(ds, dict) else [])]
    check("GET /api/data-status lists datasets", st == 200 and len(labels) > 8)
    check("data-status surfaces KEGG map count", any("KEGG maps" in l for l in labels),
          "expected a 'Pathways — N KEGG maps' row")

    # Gene records: served location must equal gene_index.json (audit invariant).
    idx = {r[0]: (r[1], r[3]) for r in load_asset("gene_index.json")}
    for ddb, sym in (("DDB_G0286355", "mhcA"), ("DDB_G0293434", "rasG")):
        st, g = get_json(f"/api/gene/{sym}")
        want = idx[ddb][1]
        check(f"GET /api/gene/{sym} status", st == 200 and isinstance(g, dict))
        check(f"/api/gene/{sym} location == gene_index",
              isinstance(g, dict) and g.get("location") == want,
              f"served {g.get('location') if isinstance(g, dict) else g!r} != {want}")

    check("rasG is on chromosome 6 (NC_007092)",
          "NC_007092" in (get_json("/api/gene/rasG")[1] or {}).get("location", ""))

    st, s = get_json("/api/search?q=myosin")
    n = len(s) if isinstance(s, list) else len(s.get("results", []) if isinstance(s, dict) else [])
    check("GET /api/search?q=myosin returns hits", st == 200 and n > 0)

    # AX2-214 gene ids (reads mapped to the AX2 genome) resolve to their AX4
    # ortholog without a manual conversion. mhcA is the single-copy canary.
    st, ax = get_json("/api/search?q=DD_AX2_00002714")
    axr = (ax or {}).get("results", []) if isinstance(ax, dict) else []
    check("GET /api/search finds an AX2-214 id -> AX4 gene (mhcA)",
          st == 200 and any(r.get("ddb") == "DDB_G0286355" and r.get("via") for r in axr))
    st, im = post_json("/api/idmap", {"ids": ["DD_AX2_00002714"]})
    imr = (im or {}).get("results", [])
    check("/api/idmap resolves an AX2-214 id (mhcA, via AX2-214)",
          st == 200 and any(r.get("ddb") == "DDB_G0286355" and r.get("via") == "AX2-214" for r in imr))
    # Any spelling a user might paste resolves (the first user report: tirA,
    # DD_AX2_00005286 -> DDB_G0289237, typed with and without underscores).
    for spelling in ("DD_AX2_00005286", "DDAX200005286", "dd-ax2-5286", "DD AX2 00005286"):
        st, sp = get_json("/api/search?q=" + urllib.parse.quote(spelling))
        check(f"/api/search resolves AX2 spelling {spelling!r} -> tirA",
              st == 200 and any(r.get("ddb") == "DDB_G0289237" for r in (sp or {}).get("results", [])))
    st, im2 = post_json("/api/idmap", {"ids": ["ddax2_5286"]})
    check("/api/idmap resolves a loosely spelled AX2 id (tirA)",
          st == 200 and any(r.get("ddb") == "DDB_G0289237" for r in (im2 or {}).get("results", [])))
    # List tools take single-copy AX2 ids; a paralog-family id stays unmatched
    # rather than expanding into every AX4 member (would bias enrichment).
    st, ba = post_json("/api/batch", {"genes": ["DD_AX2_00002714"], "columns": ["symbol"]})
    check("/api/batch accepts a single-copy AX2-214 id (-> mhcA)",
          st == 200 and any(str(r.get("symbol", "")) == "mhcA" for r in (ba or {}).get("rows", [])))
    st, en = post_json("/api/enrichment", {"genes": ["DD_AX2_00002714", "DD_AX2_00001375", "racE"], "set": "go"})
    check("/api/enrichment maps single-copy AX2 ids, leaves a paralog-family id unmatched",
          st == 200 and "DD_AX2_00001375" in ((en or {}).get("unmatched") or [])
          and "DD_AX2_00002714" not in ((en or {}).get("unmatched") or []))

    # Stock Center: live status relayed from the DSC order system, and the order
    # relay. Orders here ALWAYS force dryRun, so this can never place a real one.
    # The server gives up on the DSC after 20 s and answers 502; wait longer
    # than that, or a DSC outage reads as a timeout here and fails the deploy.
    st, ss = get_json("/api/stock-status?ids=DBS0350956,DBP0000502", timeout=45)
    sv = (ss or {}).get("status", {}) if isinstance(ss, dict) else {}
    check("GET /api/stock-status returns a live flag per id (or 502 if the DSC is down)",
          (st == 200 and set(sv) == {"DBS0350956", "DBP0000502"}
           and all(v in (True, False, None) for v in sv.values())) or st == 502)
    st, _ = get_json("/api/stock-status?ids=notanid")
    check("/api/stock-status rejects malformed ids", st == 400)
    order_form = {
        "firstName": "Test", "lastName": "Order", "email": "test@example.org",
        "organization": "Smoke Test U", "address1": "1 Test Way", "city": "Durham",
        "state": "NC", "country": "United States", "shippingAccount": "FedEx",
        "shippingAccountNumber": "123456789", "paymentMethod": "purchaseOrder",
        "purchaseOrderNum": "PO-1", "payerFirstName": "Pay", "payerLastName": "Er",
        "payerEmail": "payer@example.org", "payerOrganization": "Smoke Test U",
        "payerAddress1": "1 Test Way", "payerCity": "Durham", "payerState": "NC",
        "payerCountry": "United States"}
    st, so = post_json("/api/stock-order", {"form": order_form, "items": ["DBS0350956", "DBP0000502"], "dryRun": True})
    inp = (so or {}).get("input") or {}
    check("/api/stock-order dry run builds the DSC createOrder input",
          st == 200 and (so or {}).get("dryRun") is True and inp.get("status") == "IN_PREPARATION"
          and inp.get("items") == ["DBS0350956", "DBP0000502"] and inp.get("consumer") == "test@example.org"
          and inp.get("purchaser") == "test@example.org" and inp.get("payer") == "payer@example.org"
          and inp.get("courier") == "FedEx" and (inp.get("consumer_info") or {}).get("first_address") == "1 Test Way")
    st, so = post_json("/api/stock-order", {"form": {**order_form, "shippingAccount": "prepaid", "shippingAccountNumber": "",
                                                       "paymentMethod": "wire", "purchaseOrderNum": ""},
                                             "items": ["DBS0350956"], "dryRun": True})
    inp = (so or {}).get("input") or {}
    check("/api/stock-order fills the prepaid-label and non-PO defaults like the DSC app",
          st == 200 and inp.get("courier_account") == "sending prepaid shipping label" and inp.get("purchase_order_num") == "N/A")
    st, so = post_json("/api/stock-order", {"form": {**order_form, "email": "nope", "city": ""}, "items": ["DBS0350956"], "dryRun": True})
    check("/api/stock-order rejects invalid fields with per-field messages",
          st == 400 and set(((so or {}).get("fields") or {})) >= {"email", "city"})
    st, so = post_json("/api/stock-order", {"form": order_form, "items": [f"DBS{n:07d}" for n in range(1, 14)], "dryRun": True})
    check("/api/stock-order enforces the 12-item limit", st == 400 and "items" in ((so or {}).get("fields") or {}))

    # Batch annotator: one row per matched gene, only requested columns.
    st, b = post_json("/api/batch", {"genes": ["mhcA", "racE", "pten"],
                                     "columns": ["symbol", "human_ortholog", "expression_peak"]})
    rows = (b or {}).get("rows", [])
    check("POST /api/batch returns a row per gene", st == 200 and len(rows) == 3)
    check("/api/batch honors requested columns",
          bool(rows) and set(rows[0].keys()) <= {"ddb_g", "symbol", "human_ortholog", "expression_peak"})
    check("/api/batch resolves a known human ortholog (mhcA -> MYH*)",
          any("MYH" in (r.get("human_ortholog") or "") for r in rows))

    # UniProt accessions resolve the same as symbols/DDB ids (P13773 = carA).
    st, up = post_json("/api/batch", {"genes": ["P13773"], "columns": ["symbol"]})
    check("/api/batch accepts a UniProt accession",
          st == 200 and any(str(r.get("symbol", "")).lower().startswith("cara") for r in (up or {}).get("rows", [])))

    # GO-slim mapping mode of the enrichment endpoint.
    st, gs = post_json("/api/enrichment", {"genes": ["mhcA", "racE", "dagA", "carA", "gbpC"], "set": "goslim"})
    check("POST /api/enrichment set=goslim maps to slim categories",
          st == 200 and isinstance((gs or {}).get("results"), list) and len(gs["results"]) > 0)

    # Uncurated layers: including predictions must not shrink the GO universe, and
    # a lower Gomer cutoff keeps at least as many predicted terms as a higher one.
    def _pred_count(gomer_min):
        _, d = post_json("/api/batch", {"genes": ["DDB_G0267434"], "columns": ["go"],
                                        "include_predicted": True, "gomer_min": gomer_min})
        go = ((d or {}).get("rows") or [{}])[0].get("go", "")
        m = re.search(r"\+(\d+) predicted", go)
        return int(m.group(1)) if m else 0
    check("/api/batch Gomer cutoff 0.4 keeps >= terms than 0.6", _pred_count(0.4) >= _pred_count(0.6))
    st, ep = post_json("/api/enrichment", {"genes": ["mhcA", "racE", "pten"], "set": "go", "include_predicted": True})
    check("POST /api/enrichment include_predicted stays valid", st == 200 and (ep or {}).get("background_n", 0) > 0)

    # /api/domains?ddb= only serves genes in the precomputed cache, so pick one
    # from domains.json rather than assuming a specific gene is cached.
    try:
        dj = load_asset("domains.json")
        pool = [k for k in dj if str(k).startswith("DDB_G")]
        if not pool:  # unwrap a {_meta, <wrapper>: {...}} container
            inner = next((dj[k] for k in dj if not str(k).startswith("_") and isinstance(dj[k], dict)), {})
            pool = [k for k in inner if str(k).startswith("DDB_G")]
        cached = pool[0] if pool else None
    except (OSError, ValueError):
        cached = None
    if cached:
        st, dom = get_json(f"/api/domains?ddb={cached}")
        check(f"GET /api/domains?ddb={cached}", st == 200 and isinstance(dom, (dict, list)))
    else:
        check("GET /api/domains (cached gene available)", False, "no DDB_G key in domains.json")

    st, strain = get_json("/api/strain/DBS0236546")
    gene = strain.get("gene") if isinstance(strain, dict) else None
    check("GET /api/strain maps to its gene (mhcA)",
          isinstance(gene, dict) and (gene.get("symbol") == "mhcA"))

    for path, needle in (("/rss.xml", "<rss"), ("/news.xml", "<feed"),
                         ("/sitemap.xml", "/gene/"), ("/robots.txt", "Sitemap")):
        st, body = get(path)
        check(f"GET {path}", st == 200 and needle in body, f"status {st}")

    # Security regression: the curator-state tree must never be web-served, and
    # must not be reachable via percent-encoding or HEAD (the 2026 bypass). A
    # served file returns 200; a blocked one returns 404. Assert != 200.
    for path in ("/uploads/curator_state/curators.json",
                 "/%75ploads/curator_state/curators.json",
                 "/uploads%2fcurator_state/curators.json"):
        st, _ = get(path)
        check(f"blocked (GET) {path}", st != 200, f"status {st}")
    check("blocked (HEAD) /uploads/curator_state/",
          head_status("/uploads/curator_state/curators.json") != 200)

    # Security response headers present (CSP is the key XSS defense).
    _, h = get_headers("/")
    csp = h.get("content-security-policy", "")
    check("header: Content-Security-Policy", bool(csp))
    check("CSP script-src has no 'unsafe-inline'",
          "script-src" in csp and "'unsafe-inline'" not in csp.split("script-src", 1)[1].split(";", 1)[0])
    check("header: X-Content-Type-Options nosniff", h.get("x-content-type-options", "").lower() == "nosniff")
    check("header: X-Frame-Options", bool(h.get("x-frame-options")))
    check("header: Strict-Transport-Security", "max-age" in h.get("strict-transport-security", ""))
    check("Server header doesn't leak Python version", "python" not in h.get("server", "").lower())
    # script-src has no 'unsafe-inline', so the served page must contain NO inline
    # <script> (regression for the __ASSET_V inline-script CSP fix).
    _, home = get("/")
    check("served page has no inline <script> (CSP-safe)", "<script>" not in home)
    check("asset-version passed via <meta>", 'name="asset-version"' in home)

    # GoldenBraid SnapGene maps download as files, not as the HTML page (a .dna
    # missing from STATIC_EXTS silently falls through to the site shell).
    st, h = get_headers("/assets/goldenbraid/assemblies/pDGB_ACN_coaAp_PH%28dagA%29_FlexibleLinker_sfGFP_mhcAt.dna")
    check("GoldenBraid .dna file downloads as a binary file",
          st == 200 and h.get("content-type", "").startswith("application/octet-stream"))
    st, gb = get_json("/assets/goldenbraid/manifest.json")
    check("GoldenBraid file manifest lists the kit groups",
          st == 200 and {"assemblies", "backbones", "parts"} <= {g.get("key") for g in (gb or {}).get("groups", [])})

    print(f"\n{_passed}/{_passed + _failed} passed"
          + (f" — {_failed} FAILED" if _failed else " — all good"))
    return 1 if _failed else 0


if __name__ == "__main__":
    sys.exit(main())
