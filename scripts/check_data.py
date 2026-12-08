#!/usr/bin/env python3
"""Data self-check — cross-validate the site's derived data against its sources.

Run before every deploy:  python3 scripts/check_data.py
Exit code 0 = all good; 1 = at least one check failed.

This exists because the two worst bugs the 2026 accuracy audit found were both
"derived file drifted out of sync with its source, silently":
  * gene_facets.json (the advanced finder) was built from an older
    ortholog_disease.json and under-counted orthologs/disease/phenotypes;
  * the featured genes carried hand-typed genomic coordinates that were wrong.
Each check below is an invariant that, had it been enforced, would have caught
one of those before it shipped. Add a check whenever you add a derived file.

Standard library only. Reads assets/ and parses the featured-gene block of
app.js. Prints one line per check; a FAIL never aborts the run so you see every
problem at once.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets")

_fail = 0
_checks = 0


def load(name):
    with open(os.path.join(ASSETS, name)) as fh:
        return json.load(fh)


def ok(msg):
    global _checks
    _checks += 1
    print(f"  ok   {msg}")


def fail(msg):
    global _checks, _fail
    _checks += 1
    _fail += 1
    print(f"  FAIL {msg}")


def check(cond, msg):
    ok(msg) if cond else fail(msg)


# ---------------------------------------------------------------------------
def check_facets():
    """gene_facets.json must match ortholog_disease/phenotypes, restricted to the
    genes that exist in gene_index (the finder can only show indexed genes)."""
    print("gene_facets.json vs sources")
    try:
        facets = load("gene_facets.json")
        idx = {r[0] for r in load("gene_index.json")}
        od = load("ortholog_disease.json")
        ph = load("phenotypes.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load inputs ({e})")

    f_orth = sum(1 for v in facets.values() if len(v) > 1 and v[1] == 1)
    f_dis = sum(1 for v in facets.values() if len(v) > 2 and v[2] == 1)
    f_phe = sum(1 for v in facets.values() if len(v) > 0 and v[0] == 1)

    exp_orth = sum(1 for k, v in od.items() if k in idx and (v.get("orthologs") or []))
    exp_dis = sum(1 for k, v in od.items() if k in idx
                  and any(x.get("diseases") for x in (v.get("orthologs") or [])))
    exp_phe = sum(1 for k in ph if k in idx)

    check(f_orth == exp_orth, f"ortholog facet count {f_orth} == indexed source {exp_orth}")
    check(f_dis == exp_dis, f"disease facet count {f_dis} == indexed source {exp_dis}")
    check(f_phe == exp_phe, f"phenotype facet count {f_phe} == indexed source {exp_phe}")


# ---------------------------------------------------------------------------
def featured_locations():
    """Parse the featured-gene block at the top of app.js -> {ddb: location}."""
    with open(os.path.join(ROOT, "app.js")) as fh:
        head = "".join(fh.readlines()[:400])
    out = {}
    for m in re.finditer(r'symbol:\s*"([^"]+)"', head):
        seg = head[m.start():m.start() + 900]
        loc = re.search(r'location:\s*"([^"]+)"', seg)
        ddb = re.search(r'(DDB_G\d+)', seg)
        if loc and ddb:
            out[ddb.group(1)] = loc.group(1)
    return out


def check_featured_loci():
    """Every featured gene's hardcoded location must equal gene_index.json."""
    print("featured-gene locations vs gene_index.json")
    try:
        idx = {r[0]: r[3] for r in load("gene_index.json")}
        feat = featured_locations()
    except (OSError, ValueError) as e:
        return fail(f"could not load inputs ({e})")
    if not feat:
        return fail("no featured genes parsed from app.js (regex drift?)")
    norm = lambda s: s.replace(" ", "")
    bad = [(d, feat[d], idx.get(d)) for d in feat
           if d not in idx or norm(feat[d]) != norm(idx[d])]
    if bad:
        for d, got, want in bad[:8]:
            fail(f"{d}: app.js {got!r} != gene_index {want!r}")
    else:
        ok(f"all {len(feat)} featured-gene locations match gene_index")


# ---------------------------------------------------------------------------
def check_gaf_fresh():
    """gene_annotations.json must be the current GAF, not the stale 2013 copy
    (which had ~57.6k annotations and no dates past 2013)."""
    print("GO annotation freshness")
    try:
        a = load("gene_annotations.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load gene_annotations.json ({e})")
    total = 0
    years = []
    for ddb, rec in a.items():
        if str(ddb).startswith("_") or not isinstance(rec, dict):
            continue
        go = rec.get("go") or {}
        for rows in (go.values() if isinstance(go, dict) else []):
            for r in rows:
                total += 1
                if isinstance(r, list) and len(r) > 4 and r[4]:
                    years.append(str(r[4])[:4])
    check(total > 60000, f"GO annotation total {total} looks current (> 60,000)")
    if years:
        check(max(years) >= "2020", f"newest GO annotation year {max(years)} >= 2020")


# ---------------------------------------------------------------------------
def check_headline():
    """Sanity floors on the headline datasets so a truncated rebuild is obvious."""
    print("headline dataset sizes")
    try:
        genes = len(load("gene_index.json"))
        od = load("ortholog_disease.json")
        sc = load("stock_center.json")
        kegg = load("kegg_pathways.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load inputs ({e})")
    orth = sum(1 for v in od.values() if v.get("orthologs"))
    dis = sum(1 for v in od.values() if any(x.get("diseases") for x in (v.get("orthologs") or [])))
    strains = len(sc.get("strains", [])) if isinstance(sc, dict) else 0
    maps = len({p.get("id") for lst in kegg.values() for p in (lst or []) if isinstance(p, dict)})
    check(genes > 13000, f"gene catalog {genes} (> 13,000)")
    check(orth > 3000, f"human orthologs {orth} (> 3,000)")
    check(dis > 1400, f"disease-linked genes {dis} (> 1,400)")
    check(strains > 6000, f"stock strains {strains} (> 6,000)")
    check(maps > 100, f"KEGG pathway maps {maps} (> 100)")


# ---------------------------------------------------------------------------
def check_gomer():
    """gomer_annotations.json (optional layer): if present, must be keyed by
    DDB_G ids and the annotator field must be a name, not a leaked data line."""
    print("Gomer Lab annotations")
    path = os.path.join(ASSETS, "gomer_annotations.json")
    if not os.path.exists(path):
        return ok("gomer_annotations.json absent (layer not installed) — skipped")
    try:
        g = load("gomer_annotations.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load gomer_annotations.json ({e})")
    prots = {k: v for k, v in g.items() if not str(k).startswith("_")}
    check(len(prots) > 100, f"annotated proteins {len(prots)} (> 100)")
    bad = [k for k in prots if not re.match(r"^DDB_G\d+$", k)]
    check(not bad, "all keys are DDB_G ids" if not bad else f"{len(bad)} non-DDB_G keys")
    # A leaked data line (a STRING/analog row misread as a header) carries an
    # e-value or a comma-separated score; a real annotator name/note never does.
    leaked = [k for k, v in prots.items() if isinstance(v, dict)
              and re.search(r"e-?\d|,\s*\d+\.\d|\d,\s*\d", str(v.get("annotator", "")))]
    check(not leaked, "annotator fields are clean" if not leaked
          else f"{len(leaked)} annotator fields look like leaked data")


def check_function_summaries():
    """function_summaries.json (inferred 'what does this protein do?' layer):
    keyed by DDB_G, every entry has text + a known source, and it must NOT
    contain a gene that carries a real curated dictyBase description — those keep
    their curation. cln5/rasC/regA are the canary against a classifier regression
    that would hide real curation behind an inferred line."""
    print("inferred function summaries")
    path = os.path.join(ASSETS, "function_summaries.json")
    if not os.path.exists(path):
        return ok("function_summaries.json absent (layer not built) — skipped")
    try:
        fs = load("function_summaries.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load function_summaries.json ({e})")
    ent = {k: v for k, v in fs.items() if not str(k).startswith("_")}
    check(len(ent) > 5000, f"genes covered {len(ent)} (> 5000)")
    bad = [k for k in ent if not re.match(r"^DDB_G\d+$", k)]
    check(not bad, "all keys are DDB_G ids" if not bad else f"{len(bad)} non-DDB_G keys")
    src_ok = {"go", "product", "none"}
    badv = [k for k, v in ent.items() if not isinstance(v, dict)
            or not str(v.get("text", "")).strip() or v.get("source") not in src_ok]
    check(not badv, "every entry has text + a known source"
          if not badv else f"{len(badv)} malformed entries")
    canary = ["DDB_G0275299", "DDB_G0281385", "DDB_G0284331"]  # cln5, rasC, regA
    leaked = [g for g in canary if g in ent]
    check(not leaked, "curated genes (cln5/rasC/regA) not overridden by inferred lines"
          if not leaked else f"curated genes wrongly in inferred layer: {leaked}")


def check_strain_gene_links():
    """strain_gene_links.json (the "Mutant strains" list on a gene page): keyed
    by DDB_G, values are DBS strain ids. Built from dictyBase's Mutant Phenotypes
    downloads; a regression here silently shrinks the strain list back toward the
    old ~525-gene snapshot. racE is the canary — it must carry its 14 phenotyped
    strains (matches dictybase.org), not the 2 the legacy snapshot had."""
    print("strain -> gene links")
    path = os.path.join(ASSETS, "strain_gene_links.json")
    if not os.path.exists(path):
        return ok("strain_gene_links.json absent (not built) — skipped")
    try:
        data = load("strain_gene_links.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load strain_gene_links.json ({e})")
    by_gene = data.get("by_gene") or {}
    check(len(by_gene) > 900, f"genes with linked strains {len(by_gene)} (> 900)")
    bad = [k for k in by_gene if not re.match(r"^DDB_G\d+$", k)]
    check(not bad, "all gene keys are DDB_G ids" if not bad else f"{len(bad)} non-DDB_G keys")
    # Strain ids are mostly DBS ids; a minority are legacy systematic names the
    # downloads use instead (AK1200, HM1440, ...), which are valid identifiers.
    # Guard against a mapping regression by requiring the bulk to be DBS ids and
    # every id to be a plausible strain token (no markup/whitespace).
    allids = [s for v in by_gene.values() for s in v]
    dbs = sum(1 for s in allids if str(s).startswith("DBS"))
    check(allids and dbs / len(allids) > 0.8,
          f"strain ids are predominantly DBS ({dbs}/{len(allids)})")
    junk = [s for s in set(allids) if not re.match(r"^[A-Za-z0-9()/:._+-]+$", str(s))]
    check(not junk, "all strain ids are clean tokens" if not junk else f"{len(junk)} malformed strain ids")
    race = by_gene.get("DDB_G0280975") or []
    check(len(race) >= 14, f"racE carries its phenotyped strains ({len(race)} >= 14)")


def check_phenotype_refs():
    """phenotypes.json: nearly every gene with a curated phenotype should carry at
    least one PMID reference (the note + reference come from strain_phenotype.tsv,
    the complete strain->gene map, and the recovered strain-detail scrape). A
    regression in that attribution shows up as a drop in referenced coverage.
    cln5 and zplC-1 are canaries — the first fixed by the complete map, the second
    by the reference-recovery scrape."""
    print("phenotype references")
    try:
        d = load("phenotypes.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load phenotypes.json ({e})")
    genes = {k: v for k, v in d.items() if v}
    withref = sum(1 for rows in genes.values()
                  if any((r[2] if len(r) > 2 else "").strip() for r in rows))
    frac = withref / len(genes) if genes else 0
    check(frac >= 0.97, f"genes with a referenced phenotype {withref}/{len(genes)} "
                        f"({frac:.0%} >= 97%)")
    for ddb, sym in (("DDB_G0275299", "cln5"), ("DDB_G0273091", "zplC-1")):
        has = any((r[2] if len(r) > 2 else "").strip() for r in d.get(ddb, []))
        check(has, f"{sym} carries a phenotype reference"
              if has else f"{sym} lost its phenotype reference")


def check_strain_metadata():
    """strain_metadata.json (rich Stock Center fields shown on strain pages): must
    cover both the GWDI insertion bank AND the curated named strains. listStrains
    pagination silently omits the curated ones, so racE- (DBS0235413) is the canary
    that the by-id fill ran."""
    print("strain metadata")
    path = os.path.join(ASSETS, "dictybase-corpus", "strain_metadata.json")
    if not os.path.exists(path):
        return ok("strain_metadata.json absent — skipped")
    try:
        with open(path) as fh:
            d = json.load(fh)
    except (OSError, ValueError) as e:
        return fail(f"could not load strain_metadata.json ({e})")
    check(len(d) > 15000, f"strains captured {len(d)} (> 15,000)")
    check("DBS0235413" in d, "curated named strains present (racE- DBS0235413)"
          if "DBS0235413" in d else "curated strains MISSING — only GWDI captured?")
    withmm = sum(1 for s in d.values() if s.get("mutagenesis_method"))
    check(withmm > 12000, f"strains with mutagenesis method {withmm} (> 12,000)")


def check_ddb0_ids():
    """ddb0_ids.json (dictyBase internal feature/model ids per gene): derived from
    the mirrored DDB-GeneID-UniProt.txt. act15's current model DDB0185015 is the
    canary (matches the live gene page)."""
    print("DDB0 feature ids")
    path = os.path.join(ASSETS, "ddb0_ids.json")
    if not os.path.exists(path):
        return ok("ddb0_ids.json absent — skipped")
    try:
        d = load("ddb0_ids.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load ddb0_ids.json ({e})")
    check(len(d) > 13000, f"genes with DDB0 ids {len(d)} (> 13,000)")
    act = d.get("DDB_G0272520") or {}
    check(act.get("current") == "DDB0185015" and "DDB0185015" in (act.get("ids") or []),
          "act15 DDB0 ids correct (current DDB0185015)")
    bad = [g for g, v in d.items() if any(not str(i).startswith("DDB0") for i in v.get("ids", []))]
    check(not bad, "all ids are DDB0 ids" if not bad else f"{len(bad)} genes with non-DDB0 ids")


def check_insitu_maeda():
    """insitu_maeda.json (Maeda 2003 in-situ prestalk subtypes): every gene must
    exist in gene_index, carry a known subtype, and cite the study."""
    print("in-situ (Maeda 2003) spatial expression")
    path = os.path.join(ASSETS, "insitu_maeda.json")
    if not os.path.exists(path):
        return ok("insitu_maeda.json absent — skipped")
    try:
        d = load("insitu_maeda.json")
        idx = {r[0] for r in load("gene_index.json")}
    except (OSError, ValueError) as e:
        return fail(f"could not load inputs ({e})")
    meta = d.get("_meta") or {}
    genes = {k: v for k, v in d.items() if not k.startswith("_")}
    subtypes = set((meta.get("subtype_labels") or {}).keys())
    bad_id = [g for g in genes if g not in idx]
    bad_sub = [g for g, v in genes.items() if v.get("subtype") not in subtypes]
    check(meta.get("pmid") == "12796308", "cites Maeda 2003 (PMID 12796308)")
    check(not bad_id, "all in-situ genes exist in gene_index"
          if not bad_id else f"{len(bad_id)} in-situ genes not in gene_index")
    check(not bad_sub, f"all {len(genes)} genes have a known prestalk subtype"
          if not bad_sub else f"{len(bad_sub)} genes with unknown subtype")


def check_go_complex_terms():
    print("\n[GO complex terms (enrichment set=complexes)]")
    d = load("go_complex_terms.json")
    ids = d.get("terms", [])
    check(len(ids) > 1000 and "GO:0032991" in ids and "GO:0000502" in ids, f"{len(ids)} complex terms, root and proteasome complex present")
    check(len(set(ids)) == len(ids) and all(i.startswith("GO:") for i in ids), "ids are unique GO ids")
    check(d.get("_meta", {}).get("relations") == ["is_a"] and bool(d["_meta"].get("data_version")), "built over is_a only, with the ontology release recorded")


def check_ax2_orthologs():
    """orthogroups.json must still link the AX2-214 proteome to AX4, because the
    AX2-id search and the converter resolve AX2 ids through it (reads mapped to
    the AX2 genome, Holland*, Ahmed* et al. 2025). mhcA (DDB_G0286355) is the
    canary: its single AX2 ortholog DD_AX2_00002714 must map back to it alone."""
    print("AX2-214 ortholog map")
    try:
        og = load("orthogroups.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load orthogroups.json ({e})")
    species = {s.get("id") for s in og.get("_meta", {}).get("species", [])}
    check("dd-ax2-214" in species, "AX2-214 is a hosted orthogroup species")
    idx = {r[0] for r in load("gene_index.json")}
    ax2 = {}
    for ddb, rec in og.get("genes", {}).items():
        for a2 in rec.get("orthologs", {}).get("dd-ax2-214", []):
            ax2.setdefault(a2.upper(), set()).add(ddb)
    check(len(ax2) > 10000, f"AX2-214 ids mapped {len(ax2)} (> 10,000)")
    single = sum(1 for v in ax2.values() if len(v) == 1)
    frac = single / len(ax2) if ax2 else 0
    check(frac >= 0.70, f"AX2 ids resolving to one AX4 gene {single}/{len(ax2)} ({frac:.0%} >= 70%)")
    # Search/converter can only open an AX4 gene we actually serve. A few dozen of
    # the paper's AX4 targets were retired/merged out of our gene_index since its
    # OrthoFinder run; those AX2 ids fall through. Guard the coverage, not 100%.
    served = sum(1 for v in ax2.values() if any(d in idx for d in v))
    cov = served / len(ax2) if ax2 else 0
    check(cov >= 0.99, f"AX2 ids with a served AX4 target {served}/{len(ax2)} ({cov:.1%} >= 99%)")
    canary = ax2.get("DD_AX2_00002714", set())
    check(canary == {"DDB_G0286355"}, "mhcA canary DD_AX2_00002714 -> DDB_G0286355 (single)"
          if canary == {"DDB_G0286355"} else f"mhcA canary drifted: {sorted(canary)}")


def check_gene_loci():
    """Every ortholog locus in gene_loci.json must sit on a seqid the genome
    browser actually has, inside that seqid's length. The orthogroup table's
    browser jump buttons use these loci; a wrong seqid opens a contig that does
    not exist. That happened for 6,644 AX2-214 genes, because the .gbf contig
    names differ from the relabeled browser FASTA for chromosome-level scaffolds.
    _meta.browser_seqids is the browser's seqid table, written by
    build_gene_loci.py with relabel_paper_genomes.py's naming rule. Where the
    genome files are present (the server, or a local copy) the table is also
    re-derived from them, so a relabel that drifts is caught. tirA's AX2 ortholog
    and an OT3A mitochondrial gene are the canaries for the two renamed cases."""
    print("gene_loci.json vs genome browser seqids")
    try:
        d = load("gene_loci.json")
    except (OSError, ValueError) as e:
        return fail(f"could not load gene_loci.json ({e})")
    loci = d.get("loci", {})
    table = d.get("_meta", {}).get("browser_seqids", {})
    missing = sorted(set(loci) - set(table))
    check(not missing, f"browser seqid table covers all {len(loci)} genomes"
          if not missing else f"no browser seqid table for {missing}")
    bad = {}
    for g, genes in loci.items():
        lens = table.get(g, {})
        for gid, loc in genes.items():
            seqid, _, rng = loc.rpartition(":")
            try:
                lo, hi = (int(x) for x in rng.split("-"))
            except ValueError:
                lo = hi = 0
            if seqid not in lens or not 1 <= lo <= hi <= lens[seqid]:
                bad.setdefault(g, []).append(f"{gid} {loc}")
    total = sum(len(v) for v in loci.values())
    check(not bad, f"all {total} loci on a browser seqid, within its length" if not bad
          else "loci off the browser: " + "; ".join(
              f"{g} {len(v)} (e.g. {v[0]})" for g, v in sorted(bad.items())))
    for g, gid, want in (("dd-ax2-214", "DD_AX2_00005286", "CM142511.1:2575192-2579391"),
                         ("dd-ot3a", "DD_OT_00013124", "JBTAPG010000045.1:38143-40750")):
        got = loci.get(g, {}).get(gid)
        check(got == want, f"canary {gid} -> {want}" if got == want
              else f"canary {gid} drifted: {got} (want {want})")
    # Re-derive the table from the genome files where they exist.
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    try:
        from build_gene_loci import STEMS, browser_seqids
    except ImportError as e:
        return fail(f"could not import build_gene_loci ({e})")
    gdir = os.path.join(ASSETS, "genomes")
    seen, drift = 0, []
    for g, lens in table.items():
        live = browser_seqids(STEMS.get(g, ""), gdir) if g in STEMS else None
        if live is None:
            continue
        seen += 1
        if {s: n for s, (n, _) in live.items()} != lens:
            drift.append(g)
    if not seen:
        return ok("genome files absent here, table not re-derived (skipped)")
    check(not drift, f"table matches the {seen} genome FASTA(s) present" if not drift
          else f"table differs from the genome FASTA for {drift}: rebuild gene_loci.json")


def check_goldenbraid_files():
    """assets/goldenbraid/manifest.json (Downloads page): every file that ships
    in git must exist at the listed size, and each such group needs its zip.
    The legacy groups live only on the server, so here they are reported, not
    required (on the server, a missing one is a broken download link)."""
    print("GoldenBraid plasmid files")
    try:
        m = load(os.path.join("goldenbraid", "manifest.json"))
    except (OSError, ValueError) as e:
        return fail(f"could not load goldenbraid/manifest.json ({e})")
    groups = {g["key"]: g for g in m.get("groups", [])}
    check({"assemblies", "backbones", "parts"} <= set(groups), "assemblies, backbones and parts groups listed")
    for g in groups.values():
        files = g.get("files", [])
        present = [f for f in files if os.path.isfile(os.path.join(ASSETS, f["path"]))]
        wrong = [f["name"] for f in present if os.path.getsize(os.path.join(ASSETS, f["path"])) != f["bytes"]]
        if g.get("in_git"):
            zp = os.path.join(ASSETS, (g.get("zip") or {}).get("path", ""))
            check(len(present) == len(files) and not wrong and os.path.isfile(zp),
                  f"{g['title']}: all {len(files)} files present at the listed size, plus zip"
                  if len(present) == len(files) and not wrong and os.path.isfile(zp)
                  else f"{g['title']}: {len(files) - len(present)} missing, {len(wrong)} wrong size, zip {'ok' if os.path.isfile(zp) else 'MISSING'}")
        else:
            check(not wrong, f"{g['title']} (server only): {len(present)} of {len(files)} present here"
                  if not wrong else f"{g['title']}: {len(wrong)} files differ in size from the manifest")


def check_stock_goldenbraid():
    """stock_center.json tags the GoldenBraid plasmids (from the API's
    plasmid_type filter) for the Stock Center's GoldenBraid tab. A rebuild that
    drops the tag empties that tab silently. pDGB_O2_0006 (DBP0391806) is the canary."""
    print("Stock Center GoldenBraid plasmids")
    try:
        plasmids = load("stock_center.json").get("plasmids", [])
    except (OSError, ValueError) as e:
        return fail(f"could not load stock_center.json ({e})")
    gb = [p for p in plasmids if p.get("goldenbraid")]
    check(len(gb) >= 250, f"GoldenBraid plasmids tagged {len(gb)} (>= 250)")
    canary = next((p for p in plasmids if p.get("id") == "DBP0391806"), {})
    check(canary.get("goldenbraid") is True, "canary DBP0391806 (pDGB_O2_0006) is tagged GoldenBraid"
          if canary.get("goldenbraid") else "canary DBP0391806 lost its GoldenBraid tag")


def main():
    print("=== dictyBase data self-check ===")
    for fn in (check_facets, check_featured_loci, check_gaf_fresh, check_headline,
               check_gomer, check_function_summaries, check_strain_gene_links,
               check_phenotype_refs, check_strain_metadata, check_ddb0_ids,
               check_insitu_maeda, check_go_complex_terms, check_ax2_orthologs,
               check_gene_loci, check_goldenbraid_files, check_stock_goldenbraid):
        fn()
    print(f"\n{_checks - _fail}/{_checks} checks passed"
          + (f" — {_fail} FAILED" if _fail else " — all good"))
    sys.exit(1 if _fail else 0)


if __name__ == "__main__":
    main()
