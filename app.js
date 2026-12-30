// fetch() shim with two jobs:
// 1. Append the data-asset version to /assets/*.json fetches so those files can
//    be cached immutably by the browser and a CDN. window.__ASSET_V comes from
//    the always-revalidated index.html and changes the moment any data file is
//    rebuilt, so a new version busts the cache automatically — no stale data.
// 2. Route GET fetches to the public bio APIs (NCBI/UniProt/EBI/STRING/OMA/RCSB)
//    through our /api/ext server proxy, which caches them, hides the user's IP
//    and query from those upstreams, and avoids CORS. Done in one place so the
//    ~16 call sites don't each have to wrap their URL. (The STRING network
//    *image* is an <img src>, not a fetch, so it stays a direct browser load.)
// 3. Catch a 401 from any /api/curator/ call and send the dashboard back to the
//    sign-in screen. Sessions live in the server's memory, so a restart or the
//    8-hour TTL invalidates a token the page still holds; without this the
//    dashboard looks signed in while every action fails with "Unauthorized".
//    Done here so all ~40 curator call sites are covered, including future ones.
// Data-asset version, passed by serve.py as a <meta> tag (not an inline
// <script>, which the strict CSP blocks). Read once here so the existing
// window.__ASSET_V consumers below keep working.
window.__ASSET_V = (document.querySelector('meta[name="asset-version"]') || {}).content || "";

const EXT_PROXY_HOSTS = new Set([
  "eutils.ncbi.nlm.nih.gov", "rest.uniprot.org", "www.ebi.ac.uk",
  "string-db.org", "omabrowser.org", "search.rcsb.org", "data.rcsb.org",
]);
(function () {
  const _fetch = window.fetch;
  window.fetch = function (input, init) {
    if (typeof input === "string") {
      if (window.__ASSET_V && input.indexOf("/assets/") === 0 &&
          input.slice(-5) === ".json" && input.indexOf("?") === -1) {
        input += "?v=" + window.__ASSET_V;
      } else if (input.indexOf("https://") === 0) {
        const method = (init && init.method ? init.method : "GET").toUpperCase();
        let host = "";
        try { host = new URL(input).host; } catch (e) { /* leave as-is */ }
        if (method === "GET" && EXT_PROXY_HOSTS.has(host)) {
          input = "/api/ext?url=" + encodeURIComponent(input);
          init = init ? Object.assign({}, init, { headers: undefined }) : undefined;
        }
      }
    }
    const res = _fetch.call(this, input, init);
    if (typeof input === "string" && input.indexOf("/api/curator/") === 0 &&
        input.indexOf("/api/curator/login") !== 0) {
      return res.then((r) => {
        if (r.status === 401) curatorSessionExpired();
        return r;
      });
    }
    return res;
  };
})();

// First-party, cookieless pageview beacon. The server buckets the path and
// stores only aggregate counts — no cookies, no IP/User-Agent, no PII. Fires on
// initial load and on every SPA navigation (pushState / back-forward).
let _lastPageview = null;
let _firstView = true;
function recordPageview(path) {
  const p = path || window.location.pathname;
  if (p === _lastPageview) return;     // ignore tab-only (?tab=) changes — same path
  _lastPageview = p;
  try {
    const payload = { path: p };
    // Attribute the traffic source once per visit: send document.referrer on the
    // first pageview only (server counts it once, not on every SPA navigation).
    if (_firstView) { payload.ref = document.referrer || ""; _firstView = false; }
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) navigator.sendBeacon("/api/hit", body);
    else fetch("/api/hit", { method: "POST", body, keepalive: true });
  } catch (e) { /* analytics is best-effort */ }
}
(function () {
  const _push = history.pushState;
  history.pushState = function () {
    const r = _push.apply(this, arguments);
    try { recordPageview(window.location.pathname); } catch (e) { /* ignore */ }
    return r;
  };
  window.addEventListener("popstate", () => recordPageview(window.location.pathname));
  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", () => recordPageview(window.location.pathname));
  } else {
    recordPageview(window.location.pathname);
  }
})();

const genes = [
  {
    id: "CLN5",
    symbol: "cln5",
    name: "Ceroid-lipofuscinosis neuronal protein 5 homolog",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007088.5:5,272,269-5,273,564",
    summary: "Dictyostelium CLN5 homolog connected to lysosome biology, protein trafficking, autophagy, and disease-model literature.",
    aliases: ["CLN5_DICDI", "DDB_G0275299", "8619889", "Q553W9"],
    tags: ["lysosome", "protein trafficking", "autophagy", "Batten disease"],
    ncbiGene: "8619889",
    uniprot: "Q553W9",
    veupath: "DDB_G0275299",
    go: [
      ["lysosome", "UniProt keyword"],
      ["protein transport", "UniProt annotation"],
      ["autophagy-linked phenotype", "PubMed curated"]
    ],
    phenotypes: [
      ["growth", "altered growth under cln5-deficient conditions"],
      ["development", "multicellular development defects reported in knockout model"],
      ["trafficking", "altered intracellular degradation and protein trafficking"]
    ],
    literature: [
      ["42031177", "CLN5 disease-causing mutations impact lysosomal biology by affecting intracellular degradation and protein trafficking.", "Biochim Biophys Acta Mol Basis Dis · 2026"],
      ["38272448", "Mechanisms regulating the intracellular trafficking and release of CLN5 and CTSD.", "Traffic · 2024"],
      ["34291044", "Aberrant Autophagy Impacts Growth and Multicellular Development in a Dictyostelium Knockout Model of CLN5 Disease.", "Front Cell Dev Biol · 2021"],
      ["36437924", "An altered transcriptome underlies cln5-deficiency phenotypes in Dictyostelium discoideum.", "Front Genet · 2022"],
      ["32087303", "Mfsd8 localizes to endocytic compartments and influences the secretion of Cln5 and cathepsin D in Dictyostelium.", "Cell Signal · 2020"]
    ],
    structures: [["AlphaFold", "Q553W9", "Predicted protein structure"]]
  },
  {
    id: "acaA",
    symbol: "acaA",
    name: "adenylate cyclase",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007089.4:4,958,602-4,963,128",
    summary: "Adenylyl cyclase A is a central cAMP signaling gene involved in aggregation, chemotaxis, and developmental signaling.",
    aliases: ["DDB_G0281545", "8623247", "Q03100", "ACA"],
    tags: ["cAMP signaling", "aggregation", "chemotaxis"],
    ncbiGene: "8623247",
    uniprot: "Q03100",
    veupath: "DDB_G0281545",
    go: [["adenylate cyclase activity", "UniProt"], ["cAMP biosynthetic process", "curated"], ["aggregation", "phenotype-linked"]],
    phenotypes: [["aggregation", "aggregation defects when signaling is disrupted"], ["chemotaxis", "altered cAMP relay and movement"]],
    literature: [
      ["36261860", "Adenylate cyclase A amplification and functional diversification during Polyspondylium pallidum development.", "EvoDevo · 2022"],
      ["31016257", "Sir2D regulates adenylate cyclase A expression early in Dictyostelium development upon starvation.", "Heliyon · 2019"],
      ["29618632", "Adenylyl cyclase A mRNA localized at the back of cells is actively translated in live chemotaxing Dictyostelium.", "J Cell Sci · 2018"],
      ["28057864", "Adenylate cyclase A acting on PKA mediates induction of stalk formation by cyclic diguanylate.", "PNAS · 2017"],
      ["26840347", "Biological Activity of the Alternative Promoters of the Dictyostelium discoideum Adenylyl Cyclase A Gene.", "PLoS One · 2016"]
    ],
    structures: [["AlphaFold", "Q03100", "Predicted protein structure"]]
  },
  {
    id: "myosin II",
    symbol: "mhcA",
    name: "myosin II heavy chain",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007090.3:4,451,077-4,457,427",
    summary: "Myosin II heavy chain is connected to cytokinesis, cortical contractility, cell mechanics, and multicellular morphogenesis.",
    aliases: ["mhcA", "DDB_G0286355", "8625606", "P08799"],
    tags: ["cytokinesis", "contractility", "cell mechanics"],
    ncbiGene: "8625606",
    uniprot: "P08799",
    veupath: "DDB_G0286355",
    go: [["motor activity", "UniProt"], ["actin binding", "UniProt"], ["cytokinesis", "curated"]],
    phenotypes: [["cytokinesis", "contractility and division phenotypes"], ["motility", "altered movement and mechanics"]],
    literature: [
      ["41437214", "Actomyosin dynamics in detached cells: linking clutch model to cell migration and cytokinesis.", "BMC Mol Cell Biol · 2025"],
      ["41332277", "The RNA-binding protein RNP1A is essential and interacts with contractility kit proteins to facilitate cell mechanics.", "J Cell Sci · 2026"]
    ],
    structures: [["AlphaFold", "P08799", "Predicted protein structure"]]
  },
  {
    id: "carA",
    symbol: "carA",
    name: "cAMP receptor 1",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007088.5:3,066,091-3,067,412",
    summary: "cAR1 is a cAMP receptor involved in chemotaxis, signaling relay, and aggregation-stage responses.",
    aliases: ["cAR1", "DDB_G0273533", "8619010", "P13773"],
    tags: ["GPCR", "chemotaxis", "cAMP receptor"],
    ncbiGene: "8619010",
    uniprot: "P13773",
    veupath: "DDB_G0273533",
    go: [["G protein-coupled receptor activity", "UniProt"], ["chemotaxis", "curated"]],
    phenotypes: [["chemotaxis", "cAMP sensing defects"], ["development", "aggregation-stage signaling defects"]],
    literature: [],
    structures: [["AlphaFold", "P13773", "Predicted protein structure"]]
  },
  {
    id: "rasG",
    symbol: "rasG",
    name: "Ras protein G",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007092.3:2,877,682-2,878,372",
    summary: "RasG is a small GTPase connected to chemotaxis, macropinocytosis, and signaling dynamics.",
    aliases: ["DDB_G0293434", "8629223", "P15064"],
    tags: ["Ras", "chemotaxis", "macropinocytosis"],
    ncbiGene: "8629223",
    uniprot: "P15064",
    veupath: "DDB_G0293434",
    go: [["GTP binding", "UniProt"], ["signal transduction", "curated"]],
    phenotypes: [["chemotaxis", "migration and polarity phenotypes"], ["uptake", "macropinocytosis-linked phenotypes"]],
    literature: [],
    structures: [["AlphaFold", "P15064", "Predicted protein structure"]]
  },
  {
    id: "pkaC",
    symbol: "pkaC",
    name: "protein kinase A catalytic subunit",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007090.3:1,394,958-1,397,005",
    summary: "PKA catalytic subunit is a central developmental regulator connected to cAMP signaling, differentiation, and multicellular development.",
    aliases: ["DDB_G0283907", "8624359", "P34099", "PKA-C"],
    tags: ["protein kinase", "cAMP signaling", "development"],
    ncbiGene: "8624359",
    uniprot: "P34099",
    veupath: "DDB_G0283907",
    go: [["protein kinase activity", "UniProt"], ["cAMP-mediated signaling", "curated"], ["multicellular organism development", "curated"]],
    phenotypes: [["development", "PKA signaling is linked to developmental transitions"], ["differentiation", "cell-type and maturation phenotypes"]],
    literature: [],
    structures: [["AlphaFold", "P34099", "Predicted protein structure"]]
  },
  {
    id: "gbpC",
    symbol: "gbpC",
    name: "cyclic GMP-binding protein C",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007091.3:4,959,991-4,968,054",
    summary: "NCBI Gene and UniProt seed for a cGMP-binding protein connected to chemotaxis and myosin regulation.",
    aliases: ["DDB_G0291079", "8627976", "Q8MVR1", "RasGEF domain-containing protein T"],
    tags: ["cGMP", "chemotaxis", "myosin regulation"],
    ncbiGene: "8627976",
    uniprot: "Q8MVR1",
    veupath: "DDB_G0291079",
    go: [["protein kinase activity", "UniProt"], ["chemotaxis", "curated"], ["myosin regulation", "curated"]],
    phenotypes: [["chemotaxis", "linked to signal relay and movement"], ["contractility", "connected to myosin regulation"]],
    literature: [],
    structures: [["AlphaFold", "Q8MVR1", "Predicted protein structure"]]
  },
  {
    id: "sadA",
    symbol: "sadA",
    name: "substrate adhesion molecule",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007091.3:1,638,800-1,641,837",
    summary: "NCBI Gene and UniProt seed for a substrate-adhesion molecule involved in cell-substrate adhesion and migration.",
    aliases: ["DDB_G0288511", "8626671", "Q8I7T3"],
    tags: ["adhesion", "migration", "cell-substrate"],
    ncbiGene: "8626671",
    uniprot: "Q8I7T3",
    veupath: "DDB_G0288511",
    go: [["cell adhesion", "UniProt"], ["cell migration", "curated"]],
    phenotypes: [["adhesion", "cell-substrate attachment phenotypes"], ["migration", "movement phenotypes"]],
    literature: [],
    structures: [["AlphaFold", "Q8I7T3", "Predicted protein structure"]]
  },
  {
    id: "tgrB1",
    symbol: "tgrB1",
    name: "Tiger protein B1",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007089.4:3,633,930-3,636,846",
    summary: "NCBI Gene and UniProt seed for a transmembrane TIG/IPT repeat protein involved in self-recognition and development.",
    aliases: ["DDB_G0280689", "8622683", "Q54V07"],
    tags: ["self recognition", "development", "cell adhesion"],
    ncbiGene: "8622683",
    uniprot: "Q54V07",
    veupath: "DDB_G0280689",
    go: [["cell adhesion", "UniProt"], ["multicellular development", "curated"]],
    phenotypes: [["development", "self-recognition and multicellular development context"], ["adhesion", "cell-cell recognition context"]],
    literature: [],
    structures: [["AlphaFold", "Q54V07", "Predicted protein structure"]]
  },
  {
    id: "tgrC1",
    symbol: "tgrC1",
    name: "Tiger protein C1",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007089.4:3,630,672-3,633,406",
    summary: "NCBI Gene and UniProt seed for a transmembrane TIG/IPT repeat protein paired with tgrB1 in self-recognition biology.",
    aliases: ["DDB_G0280531", "8622682", "P42523"],
    tags: ["self recognition", "development", "cell adhesion"],
    ncbiGene: "8622682",
    uniprot: "P42523",
    veupath: "DDB_G0280531",
    go: [["cell adhesion", "UniProt"], ["multicellular development", "curated"]],
    phenotypes: [["development", "self-recognition and multicellular development context"], ["adhesion", "cell-cell recognition context"]],
    literature: [],
    structures: [["AlphaFold", "P42523", "Predicted protein structure"]]
  },
  {
    id: "pdsA",
    symbol: "pdsA",
    name: "cAMP phosphodiesterase",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007090.3:3,929,775-3,931,286",
    summary: "NCBI Gene and UniProt seed for a cyclic nucleotide phosphodiesterase connected to cAMP signaling and aggregation.",
    aliases: ["DDB_G0285995", "8625393", "P12019", "PDEase A"],
    tags: ["phosphodiesterase", "cAMP signaling", "aggregation"],
    ncbiGene: "8625393",
    uniprot: "P12019",
    veupath: "DDB_G0285995",
    go: [["3',5'-cyclic-nucleotide phosphodiesterase activity", "UniProt"], ["cAMP signaling", "curated"]],
    phenotypes: [["aggregation", "linked to extracellular cAMP signaling"], ["development", "cyclic nucleotide signaling context"]],
    literature: [],
    structures: [["AlphaFold", "P12019", "Predicted protein structure"]]
  },
  {
    id: "csaA",
    symbol: "csaA",
    name: "contact site A protein",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007091.3:2,342,795-2,344,339",
    summary: "NCBI Gene and UniProt seed for a cell adhesion molecule also known as contact site A protein or gp80.",
    aliases: ["DDB_G0289073", "8626958", "P08796", "gp80"],
    tags: ["cell adhesion", "aggregation", "surface protein"],
    ncbiGene: "8626958",
    uniprot: "P08796",
    veupath: "DDB_G0289073",
    go: [["cell adhesion", "UniProt"], ["aggregation", "curated"]],
    phenotypes: [["adhesion", "contact-site and aggregation-stage phenotypes"], ["development", "aggregation-stage cell surface context"]],
    literature: [],
    structures: [["AlphaFold", "P08796", "Predicted protein structure"]]
  },
  {
    id: "regA",
    symbol: "regA",
    name: "cAMP phosphodiesterase RegA",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007090.3:1,956,975-1,959,735",
    summary: "NCBI Gene and UniProt seed for a response-regulator phosphodiesterase connected to cAMP signaling and development.",
    aliases: ["DDB_G0284331", "8624583", "Q23917", "PDEase regA"],
    tags: ["phosphodiesterase", "development", "response regulator"],
    ncbiGene: "8624583",
    uniprot: "Q23917",
    veupath: "DDB_G0284331",
    go: [["3',5'-cyclic-nucleotide phosphodiesterase activity", "UniProt"], ["development", "curated"]],
    phenotypes: [["development", "developmental timing and signaling context"], ["signaling", "cAMP regulation context"]],
    literature: [],
    structures: [["AlphaFold", "Q23917", "Predicted protein structure"]]
  },
  {
    id: "act15",
    symbol: "act15",
    name: "major actin",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007088.5:1,781,191-1,782,321",
    summary: "NCBI Gene and UniProt seed for a major actin connected to cytoskeletal structure and motility.",
    aliases: ["DDB_G0272520", "8618493", "P07830", "actin-15"],
    tags: ["actin", "cytoskeleton", "motility"],
    ncbiGene: "8618493",
    uniprot: "P07830",
    veupath: "DDB_G0272520",
    go: [["actin binding", "UniProt"], ["cytoskeleton organization", "curated"]],
    phenotypes: [["motility", "cytoskeletal movement context"], ["morphology", "actin organization context"]],
    literature: [],
    structures: [["AlphaFold", "P07830", "Predicted protein structure"]]
  },
  {
    id: "ecmA",
    symbol: "ecmA",
    name: "extracellular matrix protein A",
    organism: "Dictyostelium discoideum AX4",
    location: "NC_007089.4:558,488-563,918",
    summary: "NCBI Gene and UniProt seed for extracellular matrix protein A, a development and prestalk marker.",
    aliases: ["DDB_G0277853", "8621449", "Q54YG2", "ST430"],
    tags: ["extracellular matrix", "development", "prestalk"],
    ncbiGene: "8621449",
    uniprot: "Q54YG2",
    veupath: "DDB_G0277853",
    go: [["extracellular matrix organization", "UniProt"], ["development", "curated"]],
    phenotypes: [["development", "prestalk and extracellular matrix context"], ["differentiation", "cell-type marker context"]],
    literature: [],
    structures: [["AlphaFold", "Q54YG2", "Predicted protein structure"]]
  }
];

const state = {
  activeGene: null,
  activeTab: "Summary",
  activeResearch: "techniques",
  aiAssistant: false   // set from /api/version at boot; gates the AI analysis tool
};

const pubMedCache = new Map();

const researchResources = [
  {
    id: "techniques",
    label: "Techniques",
    dek: "Common Dictyostelium methods, protocols, assays, and preparations from the dictyBase techniques collection.",
    paragraphs: [
      "Browse technique resources by category. Links open the original protocol or reference page."
    ],
    sourceUrl: "https://dictybase.dev/research/techniques/show",
    linkSections: [
      {
        title: "Media and buffers",
        links: [
          ["Media and Buffers", "https://dictybase.dev/research/techniques/media/"],
          ["Recipe for FM defined medium", "https://dictybase.dev/research/techniques/fm-medium/"],
          ["Recipe for low fluorescence axenic medium", "https://dictybase.dev/research/techniques/low-flo-medium"],
          ["Recipe for synthetic medium", "https://github.com/dictyBase/migration-data/files/3220576/synthetic_medium.pdf"]
        ]
      },
      {
        title: "Growth and development of Dictyostelium",
        links: [
          ["Methods for growing Dictyostelium", "https://dictybase.dev/research/techniques/growth"],
          ["Methods for Dictyostelium development", "https://dictybase.dev/research/techniques/development"],
          ["Dictyostelium cell storage procedures", "https://dictybase.dev/research/techniques/dicty-storage/"],
          ["Plating Dictyostelium in soft agar", "https://dictybase.dev/research/techniques/soft-agar"],
          ["Thawing cells from DMSO stocks", "https://github.com/dictyBase/migration-data/files/5922084/Thawing.cells.from.DMSO.stocks.docx"]
        ]
      },
      {
        title: "Sexual genetics",
        links: [
          ["Methods for parasexual genetics", "https://dictybase.dev/research/techniques/parasexual-genetics"],
          ["Method for determining mating types", "https://dictybase.dev/research/techniques/mating-types"]
        ]
      },
      {
        title: "Molecular biology",
        links: [
          ["Quick extraction of genomic DNA", "https://dictybase.dev/research/techniques/quick-genomic-dna-extraction"],
          ["Isolation of genomic DNA", "https://dictybase.dev/research/techniques/genomic-dna-extraction"],
          ["Isolation of genomic DNA with CsCl", "https://dictybase.dev/research/techniques/genomic-dna-extraction-csci"],
          ["RT-PCR for Knockout Screening and Expression Analysis", "https://dictybase.dev/research/techniques/rt-pcr"]
        ]
      },
      {
        title: "Transformation",
        links: [
          ["Transformation protocols", "https://dictybase.dev/research/techniques/transformation-protocols"],
          ["Gaudet et al. 2007", "https://pubmed.ncbi.nlm.nih.gov/17545968/"],
          ["Calcium phosphate precipitation", "https://dictybase.dev/research/techniques/calcium-phosphate-precipitation"],
          ["Electroporation", "https://dictybase.dev/research/techniques/electroporation"],
          ["Transformation of NC4 or D. mucoroides", "https://dictybase.dev/research/techniques/transformation-nc4"],
          ["Microinjection", "https://dictybase.dev/research/techniques/microinjection"],
          ["Transformation by particle gun", "https://dictybase.dev/research/techniques/transformgun"],
          ["Addition of heat-killed bacteria to transformants", "https://dictybase.dev/research/techniques/addheatkilledbac"],
          ["Transformant selection on bacterial lawns using the V18-Tn5-cassette", "https://dictybase.dev/research/techniques/transformantselectv8tn5cassette"],
          ["DAPI Electroporation", "https://dictybase.dev/research/techniques/dapi-electroporation"]
        ]
      },
      {
        title: "Mutagenesis",
        links: [
          ["Restriction-enzyme mediated insertional mutagenesis (REMI)", "https://dictybase.dev/research/techniques/remi-mutagenesis"],
          ["RNAi procedure", "https://dictybase.dev/research/techniques/rnai-procedure"]
        ]
      },
      {
        title: "Gene expression",
        links: [
          ["Chromatin Immuno-precipitation", "https://dictybase.dev/research/techniques/genexp"],
          ["Whole mount in situ hybridization", "https://dictybase.dev/research/techniques/wmish"],
          ["Agar overlay technique", "https://dictybase.dev/research/techniques/agovlay"],
          ["Indirect immunofluorescence", "https://dictybase.dev/research/techniques/indimmun"]
        ]
      },
      {
        title: "Microscopy",
        links: [
          ["Fixation techniques for immunofluorescence", "https://dictybase.dev/research/techniques/fixtech"],
          ["Visualizing weak fluorescence in multicellular stages", "https://dictybase.dev/research/techniques/weakfluor"]
        ]
      },
      {
        title: "Biochemistry",
        links: [
          ["35S-methionine labelling of Dictyostelium", "https://dictybase.dev/research/techniques/slabel"],
          ["32phosphate labelling of Dictyostelium", "https://dictybase.dev/research/techniques/phoslabel"]
        ]
      },
      {
        title: "Cytoskeleton protein preparation",
        links: [
          ["Isolation of Dictyostelium cytoskeleton", "https://dictybase.dev/research/techniques/cytoisol"],
          ["Isolation of Dictyostelium centrosomes", "https://dictybase.dev/research/techniques/centroiso"],
          ["Preparation of microtubule-associated motor proteins", "https://dictybase.dev/research/techniques/prepmitomamp"],
          ["Purification of muscle actin", "https://dictybase.dev/research/techniques/purmusact"],
          ["One-day Dictyostelium myosin preparation", "https://dictybase.dev/research/techniques/myoprepone"],
          ["Three-day Dictyostelium myosin preparation", "https://dictybase.dev/research/techniques/myoprepthree"]
        ]
      },
      {
        title: "Protein assays",
        links: [
          ["Microtubule gliding assay for microtubule-associated motors", "https://dictybase.dev/research/techniques/micrbindassay"],
          ["ATPase assay for dynein (radioactive)", "https://dictybase.dev/research/techniques/atpdyneinassay"],
          ["CTPase assay for dynein (colorimetric)", "https://dictybase.dev/research/techniques/ctpdyneinassay"],
          ["in vitro motility assay", "https://dictybase.dev/research/techniques/invitmot"],
          ["ATPase assay for Dictyostelium myosin", "https://dictybase.dev/research/techniques/atpasemyoassay"],
          ["Estimation of the number of active myosin heads in isolated myosin", "https://dictybase.dev/research/techniques/activemyohead"],
          ["Myosin-F-actin binding by pelleting assay", "https://dictybase.dev/research/techniques/myofactinpelletassay"],
          ["Dictyostelium anti-gamma-tubulin Westerns", "https://dictybase.dev/research/techniques/gtubwest"],
          ["Dictyostelium cell staining for tubulin", "https://dictybase.dev/research/techniques/tubulstain"]
        ]
      }
    ]
  },
  {
    id: "nomenclature-guidelines",
    label: "Nomenclature guidelines",
    dek: "A uniform nomenclature is essential for compiling Dictyostelium gene, protein, allele, strain, phenotype, genotype, plasmid, construct, and chromosome information.",
    paragraphs: [
      "Dictyostelium discoideum AX4 has a genome of approximately 34 Mb, containing roughly 13,900 genes. Thousands of mutant strains have been obtained, many of which are available from the Dicty Stock Center.",
      "Researchers are encouraged to conform to these guidelines when naming Dictyostelium genes, proteins, mutant alleles, strains, phenotypes, genotypes, plasmids, molecular genetic constructs, and chromosomes.",
      "Questions and comments should be addressed to matt.scaglione@duke.edu."
    ],
    sections: [
      {
        title: "Gene nomenclature",
        definition: "Dictyostelium gene names should use lower-case italicized letters, followed when necessary by a capital italicized letter or a number to distinguish genes sharing a prefix.",
        terms: [
          ["Avoid uninformative prefixes", "", "The use of D, d, or Dd for Dictyostelium, and g or p for gene and protein, is strongly discouraged."],
          ["Established family nomenclature", "", "Established nomenclature for gene families has precedence. Examples include abcA1, abcA2, abcB1, atg1, and atg4."],
          ["1:1 human orthologs", "", "One-to-one human orthologs are named using the established human name, for example eif3f, nmd3, and dgat1."],
          ["Many-to-one homologs", "", "If Dictyostelium has one gene similar to a group of human genes, the Dictyostelium gene is named by dropping numbers or letters that distinguish group members. For example, PCBD1 and PCBD2 correspond to pcbd."],
          ["One-to-many homologs", "", "If Dictyostelium has an expanded gene group compared with organisms that have established nomenclature, additional letters or numbers may distinguish members, for example cyb5A-C."],
          ["Many-to-many homologs", "", "Letter and number suffixes can be mixed when some family members are orthologs and others are Dictyostelium-specific paralogs, for example rab21, rab7A, rab7B, and rabH."],
          ["Human-name exceptions", "", "Human names are discouraged when they do not make sense for Dictyostelium, such as OPA3 or TEX2."],
          ["No appropriate name", "", "If no appropriate name can be identified, leave the DDB_G identifier as the gene name for the time being."],
          ["New gene names", "", "New names, especially for non-conserved genes, should use a three-letter lower-case locus descriptor followed by a capital letter when needed, such as rdeA, rdeB, rdeC or tagA, tagB, tagC."],
          ["Large gene families", "", "For gene families with more than 26 members, numbers are encouraged rather than letters."],
          ["Existing names", "", "Existing gene names remain unchanged. Examples include act15, mhcA, and pyr5-6."],
          ["Name changes", "", "Original naming authors can change a gene name by describing the change in the next publication containing the gene and informing dictyBase."],
          ["Synonyms", "", "All names found in the literature remain in dictyBase as synonyms. For example, pkaC has the synonyms PKA, pkacat, DdPK3, DdPK2, and PKA-C."]
        ]
      },
      {
        title: "Protein nomenclature",
        definition: "A protein may be named after the gene encoding it by capitalizing the first letter and using non-italic text.",
        terms: [
          ["Gene-based protein names", "", "Examples include RegA, encoded by regA, and RegA(D212A), encoded by regA(D212A)."],
          ["Full names and synonyms", "", "Proteins can also be referred to by full names or protein synonyms, such as actin, ribonucleotide reductase small subunit, RNR, protein kinase C, or PKC."],
          ["Physical-property names", "", "Names based on physical properties are discouraged because many proteins can share the same attribute. Examples include p34, 34kDa protein, actin-binding protein, and calcium-binding protein."]
        ]
      },
      {
        title: "Mutant allele nomenclature",
        definition: "Allele names should be italicized and placed in parentheses directly after the gene name, without a space.",
        terms: [
          ["Insertion alleles", "", "Examples include yakA(AK235) and yakA(AK800), representing different insertion mutations in the yakA gene."],
          ["Unknown mutation", "", "When the nature of the mutation is not known, or only a single allele is relevant, a superscript minus sign can be used for brevity, for example regA-."],
          ["General allele superscripts", "", "Superscripts such as ts, cs, hc, or dn may describe temperature-sensitive, cold-sensitive, high-copy, or dominant-negative alleles, but should be limited to two or three letters."],
          ["Amino acid substitutions", "", "Amino acid substitutions should use the old residue in single-letter code, its codon location, and the new residue. For example, regA(D212A) has alanine in place of aspartate at position 212."],
          ["Reference sequence", "", "AX4 is the reference strain for the wild-type amino acid sequence within proteins because it was the first strain sequenced."]
        ]
      },
      {
        title: "Strain nomenclature",
        definition: "Strains are annotated with both a Systematic Strain Name and a Strain Descriptor.",
        terms: [
          ["Systematic strain name", "", "Strains must have an unambiguous name consisting of two or three capital letters plus a unique serial number, such as HM1 or HTY217."],
          ["Prefix assignment", "", "Labs or workers should consistently use the same capital prefix or small group of prefixes. Prefixes are assigned by a clearinghouse upon request."],
          ["dictyBase-assigned strain names", "", "When no systematic name is provided, dictyBase assigns a systematic strain name consisting of DBS followed by seven digits."],
          ["Strain descriptor", "", "The descriptor provides a quick overview of key genetic modifications, including gene name, promoter, mutations, tags, and reporter genes."],
          ["Descriptor format", "", "The format is gene-/[promoter]:gene(substitution or truncation):marker."],
          ["Descriptor symbols", "", "A minus sign marks an endogenous mutant allele, slash marks a compound mutant, brackets mark promoter gene, parentheses indicate substitutions or truncations, and colon marks a fusion between two genes."],
          ["Additional annotations", "", "Bracketed annotations include [unk], [OE], [KD], [AS], [RNAi], and [inviable]."],
          ["Strain ID", "", "All strains curated by dictyBase have a stable DBS strain ID that does not change."]
        ]
      },
      {
        title: "Phenotypes and genotypes",
        definition: "dictyBase uses controlled vocabularies for phenotype annotations and formal conventions for strain genotypes.",
        terms: [
          ["Phenotype vocabulary", "", "dictyBase uses a vocabulary based on PATO for phenotype annotations."],
          ["Phenotype term structure", "", "Phenotype terms combine an entity, such as a biological process or anatomical structure, with a quality describing the abnormality. For example, a mutant with delayed aggregation is annotated to delayed aggregation."],
          ["Publication usage", "", "Researchers are encouraged to use Dictyostelium phenotype and anatomy ontology vocabulary in publications so genes can be annotated accurately."],
          ["Genotypes", "", "Genotypes represent the genetic modifications present in a strain. Genes listed in a genotype are considered mutant in some way."],
          ["Wild type", "", "Wild-type strains have the simple genotype wt."],
          ["Mutant strains", "", "In mutant strains, every genetic element in a genotype should be separated by a comma."],
          ["Introduced DNA", "", "Genes or constructs introduced by transformation should be listed within brackets, whether carried on a plasmid, integrated as a fragment, or amplified inside cells."],
          ["Example genotype", "", "axeA2,axeB2,axeC2,gskA-,[bsRcas],gskA(K85R):GFP,bsR,neoR describes a gskA null mutant in AX2 expressing mutated gskA fused to GFP, blasticidin resistance, and neomycin resistance."]
        ]
      },
      {
        title: "Markers, plasmids, constructs, and chromosomes",
        definition: "Markers and constructs should use consistent names so strain records can be understood quickly.",
        terms: [
          ["Drug resistance markers", "", "Use bleR, bsR, bsS, foaR, hygR, neoR, and neoS for common drug resistance or sensitivity markers."],
          ["Auxotrophic markers", "", "Use thy-, thy+, ura+, and ura- for common nutrient auxotrophy or prototrophy markers."],
          ["Plasmids", "", "Naturally occurring plasmids are named with a prefix indicating genus and species, as in Ddp1. Derivatives and shuttle vectors use a lowercase p prefix, such as pDXA-3C."],
          ["Genes on plasmids", "", "Genes on plasmids or introduced experimentally should use the same naming system as chromosomal genes, but be placed in square brackets."],
          ["Plasmid example", "", "pDneo67[act6/regA] indicates that the regA coding sequence is fused to the actin6 promoter on plasmid pDneo67."],
          ["Molecular genetic constructs", "", "Reporter genes and gene fusions should separate promoters from coding sequence with a slash and coding sequences with dashes."],
          ["Construct examples", "", "Examples include cotB/talA-GFP, talA/talA-GFP, talA-GFP, and talA-GFP(S65T)."],
          ["Chromosomes", "", "Chromosomes are designated by non-italic Arabic numbers, for example Chromosome 1."]
        ]
      },
      {
        title: "Management and references",
        definition: "dictyBase acts as the centralized clearinghouse for gene and strain names.",
        terms: [
          ["Central clearinghouse", "", "Scientific curators at dictyBase verify proposed gene and strain names to encourage application of these guidelines and prevent duplicated names."],
          ["Contact", "", "Questions or naming suggestions can be addressed to matt.scaglione@duke.edu."],
          ["Nomenclature proposal", "", "This document is based on the November 2000 Nomenclature Proposal by the Dictyostelium Community Organizing Committee."],
          ["General reference", "", "Demerec, M. et al. (1966). A proposal for a uniform nomenclature in bacterial genetics. Genetics 54:61-76."],
          ["Additional reference", "", "Kay, Loomis, Devreotes (2001) TIG S.5-S.6."],
          ["Updated", "", "Updated June 30, 2020."]
        ]
      },
      {
        title: "Assigned strain prefixes",
        definition: "Current list of assigned strain prefixes included in the source document.",
        terms: [
          ["AD, HAD", "", "Adrian Harwood"],
          ["AK", "", "Adam Kuspa"],
          ["ARK", "", "Alan Kimmel"],
          ["AJW", "", "Alan Warren"],
          ["BS", "", "Bubba Singleton"],
          ["BW", "", "Bin Wang (Kuspa lab)"],
          ["CT", "", "Chris Thompson"],
          ["CW", "", "Tom Egelhoff"],
          ["DG", "", "Bill Loomis (Developmental Gene)"],
          ["DH", "", "Dale Herald (except DH100-199: Rich Kessin)"],
          ["DR", "", "Doug Robinson"],
          ["GS", "", "Gad Shaulsky"],
          ["HC, DCB", "", "Barrie Coukell"],
          ["HDK, DDK", "", "David Knecht"],
          ["HDT", "", "Meg Titus"],
          ["HG, DG", "", "Guenther Gerisch"],
          ["HGR", "", "Michel Sartre"],
          ["HH, DH100-199", "", "Rich Kessin (Haploid Harvard)"],
          ["HJW, JGW", "", "Jeff Williams"],
          ["HK, DK", "", "Gene Katz"],
          ["HKT", "", "Kei Inouye"],
          ["HL, DL", "", "Bill Loomis"],
          ["HM, DM", "", "Rob Kay"],
          ["HMW", "", "Randy Dimond (Haploid Madison Wisconsin)"],
          ["HO", "", "Terry O'Halloran"],
          ["HP, HPX", "", "Pasteur Institute"],
          ["HPF, DPF", "", "Paul Fisher"],
          ["HPS, DPS", "", "Reg Deering (Haploid Penn State)"],
          ["HR", "", "Herb Ennis and Rich Kessin"],
          ["HS, DS", "", "Jim Spudich"],
          ["HSB", "", "Salvo Bozzaro"],
          ["HT", "", "Adrian Tsang"],
          ["HTU", "", "Taro Uyeda"],
          ["HTY", "", "Kaichiro Yanagisawa"],
          ["HU, DUK", "", "Keith Williams"],
          ["HUD, DUD", "", "Dennis Welker"],
          ["HW", "", "Chris West"],
          ["IIB", "", "Instituto de Investigaciones Biomedicas"],
          ["IR, DIR, RI (old)", "", "Rob Insall"],
          ["JB", "", "Jane Borleis (Peter Devreotes' lab)"],
          ["JGW, HJW", "", "Jeff Williams"],
          ["JH", "", "Jeff Hadwiger"],
          ["JM", "", "Jacqueline Milne (Peter Devreotes' lab)"],
          ["JS", "", "Justin Stege (Bill Loomis' lab)"],
          ["KS", "", "Karl Saxe"],
          ["KY", "", "Kaichiro Yanagisawa (or T. Yamada?)"],
          ["LW", "", "Lijun Wu (Peter Devreotes' lab)"],
          ["NP, DP", "", "Peter Newell"],
          ["PD", "", "Peter Devreotes"],
          ["QS", "", "Queller-Strassmann lab"],
          ["RI", "", "Rob Insall (old prefix)"],
          ["SA, DSA", "", "Steve Alexander"],
          ["SB", "", "Simone Blagg"],
          ["TL", "", "Bill Loomis"],
          ["V, W", "", "Adam Kuspa"],
          ["WTC", "", "Wen-Tsan Chang"],
          ["X, XP", "", "Peter Newell"],
          ["XMC", "", "Hideko Urushihara (XP55-derived MaCrocyst defective)"]
        ]
      }
    ],
    note: "Nomenclature text provided for v2. The strain-prefix list is included as a browsable reference section."
  },
  {
    id: "anatomy-ontology",
    label: "Anatomy ontology",
    dek: "dictyBase curators, in collaboration with Jeff Williams from the University of Dundee, developed an ontology to describe Dictyostelium anatomy throughout its life cycle.",
    paragraphs: [
      "The Dictyostelium anatomy ontology defines the structural makeup of Dictyostelium and its composing parts, including different cell types throughout the life cycle.",
      "The ontology promotes consistent annotation of Dictyostelium-specific events, such as phenotypes, and future gene expression information. It also encourages researchers to use the same terms with the same intended meaning.",
      "The paper Gaudet, Williams, Fey and Chisholm, 2008 gives a description of the ontology and definitions of the terms in the context of the Dictyostelium life cycle.",
      "The ontology is dynamic, and modifications will be made as knowledge evolves."
    ],
    sections: [
      {
        title: "Anatomical structure",
        id: "DDANAT:0010001",
        definition: "Material anatomical entity that has inherent 3D shape and is generated by coordinated expression of the Dictyostelium discoideum genome.",
        terms: [
          ["Multicellular organism", "DDANAT:0010082", "Anatomical structure that is an individual member of the Dictyostelium discoideum species and consists of more than one cell."],
          ["aggregation territory", "DDANAT:0000003", "Area covered by a group of chemotactic cells converging toward the same aggregation center. Can reach a diameter of up to 1 cm."],
          ["loose aggregate", "DDANAT:0000004", "First adherent mass of cells observed during development, relatively flat with indistinct borders."],
          ["mound", "DDANAT:0000005", "Hemispherical structure composed of post-aggregative cells that are undergoing differentiation."],
          ["tipped mound", "DDANAT:0000006", "Hemispherical structure composed of post-aggregative cells that are undergoing differentiation and that have formed a tip."],
          ["standing slug", "DDANAT:0000007", "Cylindrical structure formed by elongation of the mound under the control of the tip. The elongating tip is called the first finger."],
          ["migratory slug", "DDANAT:0000008", "When conditions are not optimal for completion of development, the standing slug bends from a vertical position to a horizontal position and migrates toward more favorable conditions."],
          ["early culminant", "DDANAT:0000009", "Structure formed after arrest of slug migration when cells of the posterior region move under the tip. Stalk tube formation is initiated at this stage."],
          ["mid culminant", "DDANAT:0000010", "Structure in which stalk tube formation has progressed down the prespore zone. Basal disc formation begins at this stage."],
          ["late culminant", "DDANAT:0000011", "Structure in which stalk tube formation has progressed down to the basal disc. Terminal differentiation occurs at this stage."],
          ["fruiting body", "DDANAT:0000012", "Terminally differentiated asexual organism consisting of a long stalk topped by a sorus that contains spores."]
        ]
      },
      {
        title: "Cell",
        id: "DDANAT:0000401",
        definition: "Anatomical structure that has as its parts a maximally connected cell compartment surrounded by a plasma membrane.",
        terms: [
          ["single cell organism", "DDANAT:0000083", "Cell that is an individual member of the species Dictyostelium discoideum."],
          ["aggregate cell", "DDANAT:0000403", "Differentiating cell composing the aggregate that has acquired adhesive properties."],
          ["anterior like cell", "DDANAT:0000404", "Cell that has properties of anterior cells but is scattered throughout the rear of the slug."],
          ["apical disc cell", "DDANAT:0000119", "Cell forming the apical disc formed of upper cup cells that remain at the top of the fruiting body once stalk formation is complete."],
          ["peripheral layer cell", "DDANAT:0000095", "Electron-dense cell connected to neighboring peripheral layer cells, forming a coherent tissue around the multicellular organism."],
          ["prespore cell", "DDANAT:0000405", "Cell that is undergoing differentiation to become a spore and is characterized by prespore vesicles."],
          ["prestalk cell", "DDANAT:0000406", "Cell that is undergoing differentiation to become a stalk cell and is located in the anterior portion of the organism during development."],
          ["pstA cell", "", "Cell undergoing differentiation to become a stalk cell. PstA cells express the ecmA marker from the proximal promoter region and are located at the anterior-most region of the slug."],
          ["pstAB cell", "", "Cell undergoing differentiation to become a stalk cell. PstAB cells express both ecmA and ecmB either simultaneously or sequentially."],
          ["pstB cell", "", "Cell undergoing differentiation to become a stalk cell. PstB cells express ecmB and form the outer basal disc in the fruiting body."],
          ["pstO cell", "", "Cell undergoing differentiation to become a stalk cell. PstO cells express ecmA at a very low level and are located at the posterior half of the prestalk zone."],
          ["tip-organiser cell", "", "Type of pstA cell that composes the very tip of the organism."],
          ["sentinel cell", "DDANAT:0000418", "Cell present in the multicellular organism with high ability to engulf bacteria and toxin, presumed to have a detoxification and immune-like role."],
          ["stalk cell", "DDANAT:0000413", "Polyhedric cell filling the stalk tube. Stalk cells are highly vacuolated, surrounded by cellulose-containing cell wall, and die upon terminal differentiation."]
        ]
      },
      {
        title: "Subdivision",
        id: "DDANAT:0010085",
        definition: "Anatomical structure which is a primary subdivision of whole Dictyostelium organism. The mereological sum of these is the whole organism.",
        terms: [
          ["prespore region", "DDANAT:0000086", "Region mostly composed of prespore cells. It also contains anterior-like cells and occupies about three quarters of the organism."],
          ["prestalk region", "DDANAT:0000087", "Region located at the most apical part of the organism and consisting of about one quarter of the cells."],
          ["prestalk A region", "DDANAT:0000088", "Anterior-most region of the prestalk zone characterized by high expression of ecmA from the proximal promoter."],
          ["prestalk AB core region", "DDANAT:0000091", "Cone-shaped area of the prestalk zone that occupies a core among the pstA region. Cells express both ecmA and ecmB."],
          ["prestalk O region", "DDANAT:0000092", "Area of the prestalk zone posterior to the pstA region and characterized by low expression of ecmA from the distal promoter."],
          ["sorus", "DDANAT:0000094", "Ovoid structure supported by the stalk that contains spores."],
          ["stalk", "DDANAT:0000093", "Tubular structure of cellulose-covered cells stacked on top of each other and surrounded by an acellular stalk tube."],
          ["stream", "DDANAT:0000013", "Macroscopic appearance of chemotactic cells orienting head-to-tail as they migrate toward a chemotactic stimulus to form aggregates."],
          ["tip-organizer", "DDANAT:0000103", "Part of the prestalk region that acts as a signalling center directing morphological characteristics of the organism."]
        ]
      }
    ],
    note: "This page summarizes 37 of the most general terms from the Dictyostelium anatomy ontology text provided for v2."
  },
  {
    id: "teaching-labs",
    label: "Teaching labs",
    dek: "Teaching tools and classroom laboratory resources using Dictyostelium discoideum.",
    sourceUrl: "https://dictybase.dev/explore/teach/show",
    htmlContent: window.teachingLabsContent?.contentHtml || ""
  }
];

const organisms = [
  {
    id: "d-discoideum-ax4",
    name: "Dictyostelium discoideum AX4",
    shortName: "D. discoideum AX4",
    group: "Group 4",
    description: "The primary model organism for Dictyostelia and the reference genome for dictyBase. AX4 is an axenic strain derived from the wild-type NC4.",
    genomeSize: "34 Mb",
    chromosomes: "6",
    genes: "~12,500",
    assembly: "GCA_000004695.1",
    assemblyName: "dicty_2.7",
    gcfAccession: "GCF_000004695.1",
    genomeFile: "/assets/genomes/D_discoideum_AX4_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCF_000004695.1/",
    amoebaDbUrl: "https://amoebadb.org/amoeba/app/record/organism/Dictyostelium_discoideum_AX4",
    papers: [
      { pmid: "15875012", title: "The genome of the social amoeba Dictyostelium discoideum", journal: "Nature · 2005", url: "https://pubmed.ncbi.nlm.nih.gov/15875012/" }
    ]
  },
  {
    id: "d-purpureum",
    name: "Dictyostelium purpureum",
    shortName: "D. purpureum",
    group: "Group 4",
    description: "A group 4 species used for comparative genomics with D. discoideum. Shared a common ancestor approximately 400 million years ago with D. discoideum.",
    genomeSize: "33 Mb",
    chromosomes: "6 (scaffolds)",
    genes: "~11,300",
    assembly: "GCA_000190715.1",
    assemblyName: "v1.0",
    genomeFile: "/assets/genomes/D_purpureum_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_000190715.1/",
    amoebaDbUrl: "https://amoebadb.org/amoeba/app/record/organism/Dictyostelium_purpureum",
    papers: [
      { pmid: "21356102", title: "Comparative genomics of the social amoebae Dictyostelium discoideum and Dictyostelium purpureum", journal: "Genome Biology · 2011", url: "https://pubmed.ncbi.nlm.nih.gov/21356102/" }
    ]
  },
  {
    id: "c-fasciculata-sh3",
    name: "Cavenderia fasciculata SH3",
    shortName: "C. fasciculata SH3",
    group: "Group 2",
    description: "Formerly known as Dictyostelium fasciculatum. A group 2 species used in comparative genomics studies of dictyostelid evolution.",
    genomeSize: "36 Mb",
    chromosomes: "Super-contigs",
    genes: "~11,900",
    assembly: "GCA_000203815.1",
    assemblyName: "DfasII1",
    genomeFile: "/assets/genomes/C_fasciculata_SH3_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_000203815.1/",
    amoebaDbUrl: "https://amoebadb.org/amoeba/app/record/organism/Dictyostelium_fasciculatum_SH3",
    papers: [
      { pmid: "23494301", title: "Comparative genomics of the dictyostelids", journal: "Methods Mol Biol · 2013", url: "https://pubmed.ncbi.nlm.nih.gov/23494301/" }
    ]
  },
  {
    id: "h-pallidum-pn500",
    name: "Heterostelium pallidum PN500",
    shortName: "H. pallidum PN500",
    group: "Group 1",
    description: "Formerly known as Polysphondylium pallidum. A group 1 species representing the earliest-diverging lineage of dictyostelids with sequenced genomes.",
    genomeSize: "34 Mb",
    chromosomes: "Super-contigs",
    genes: "~10,800",
    assembly: "GCA_000004825.1",
    assemblyName: "PolPal_Dec2009",
    genomeFile: "/assets/genomes/H_pallidum_PN500_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_000004825.1/",
    amoebaDbUrl: "https://amoebadb.org/amoeba/app/record/organism/Polysphondylium_pallidum_PN500",
    papers: [
      { pmid: "23494301", title: "Comparative genomics of the dictyostelids", journal: "Methods Mol Biol · 2013", url: "https://pubmed.ncbi.nlm.nih.gov/23494301/" }
    ]
  },
  {
    id: "c-polycephalum",
    name: "Coremiostelium polycephalum",
    shortName: "C. polycephalum",
    group: "Group 2",
    description: "Formerly known as Dictyostelium polycephalum. A group 2 species sequenced as part of comparative dictyostelid genomics studies.",
    genomeSize: "~52 Mb",
    chromosomes: "Scaffolds",
    genes: "~13,700",
    assembly: "GCA_900092265.1",
    assemblyName: "ASM90009226v1",
    genomeFile: "/assets/genomes/C_polycephalum_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_900092265.1/",
    amoebaDbUrl: "",
    papers: [
      { pmid: "23494301", title: "Comparative genomics of the dictyostelids", journal: "Methods Mol Biol · 2013", url: "https://pubmed.ncbi.nlm.nih.gov/23494301/" }
    ]
  },
  {
    id: "s-polycarpum",
    name: "Synstelium polycarpum",
    shortName: "S. polycarpum",
    group: "Group 2",
    description: "Formerly known as Dictyostelium polycarpum. A group 2 species sequenced as part of comparative dictyostelid genomics studies.",
    genomeSize: "~65 Mb",
    chromosomes: "Scaffolds",
    genes: "~14,200",
    assembly: "GCA_900092255.1",
    assemblyName: "ASM90009225v1",
    genomeFile: "/assets/genomes/S_polycarpum_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_900092255.1/",
    amoebaDbUrl: "",
    papers: [
      { pmid: "23494301", title: "Comparative genomics of the dictyostelids", journal: "Methods Mol Biol · 2013", url: "https://pubmed.ncbi.nlm.nih.gov/23494301/" }
    ]
  },
  {
    id: "p-violaceum",
    name: "Polysphondylium violaceum",
    shortName: "P. violaceum",
    group: "Group 1",
    description: "A group 1 dictyostelid species with a sequenced genome used in comparative studies of dictyostelid evolution and multicellularity.",
    genomeSize: "~28 Mb",
    chromosomes: "Scaffolds",
    genes: "~10,500",
    assembly: "GCA_000277445.1",
    assemblyName: "ASM27744v1",
    genomeFile: "/assets/genomes/P_violaceum_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_000277445.1/",
    amoebaDbUrl: "",
    papers: [
      { pmid: "23494301", title: "Comparative genomics of the dictyostelids", journal: "Methods Mol Biol · 2013", url: "https://pubmed.ncbi.nlm.nih.gov/23494301/" }
    ]
  },
  {
    id: "h-pallidum-new",
    name: "Heterostelium pallidum",
    shortName: "H. pallidum (2026)",
    group: "Group 1",
    description: "A newly released chromosome-level genome assembly of Heterostelium pallidum, published in 2026. Distinct from the older PN500 assembly.",
    genomeSize: "~34 Mb",
    chromosomes: "Chromosome-level",
    genes: "~10,800",
    assembly: "GCA_054501735.1",
    assemblyName: "ASM5450173v1",
    genomeFile: "/assets/genomes/H_pallidum_new_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_054501735.1/",
    amoebaDbUrl: "",
    papers: [
      { pmid: "", title: "Chromosome-level genome assembly of the social amoeba Heterostelium pallidum", journal: "Scientific Data · 2026", url: "https://www.nature.com/articles/s41597-026-06820-4" }
    ]
  },
  {
    id: "d-firmibasis",
    name: "Dictyostelium firmibasis",
    shortName: "D. firmibasis",
    group: "Group 4",
    description: "A recently sequenced group 4 species with a high-quality chromosome-level assembly generated using Oxford Nanopore and Illumina sequencing.",
    genomeSize: "31.5 Mb",
    chromosomes: "6",
    genes: "~11,044",
    assembly: "GCA_036169595.1",
    assemblyName: "ASM3616959v1",
    genomeFile: "/assets/genomes/D_firmibasis_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_036169595.1/",
    amoebaDbUrl: "",
    papers: [
      { pmid: "38898145", title: "Chromosome-level genome assembly and annotation of the social amoeba Dictyostelium firmibasis", journal: "Scientific Data · 2024", url: "https://pubmed.ncbi.nlm.nih.gov/38898145/" }
    ]
  },
  {
    id: "d-citrinum",
    name: "Dictyostelium citrinum GS8b",
    shortName: "D. citrinum GS8b",
    group: "Group 4",
    description: "A group 4 Dictyostelium species. This GS8b assembly was sequenced and annotated as part of a 2025 PNAS study of the rapid evolution of self/non-self recognition genes across the dictyostelids.",
    genomeSize: "31 Mb",
    chromosomes: "89 contigs",
    genes: "~11,300",
    assembly: "GCA_054859325.1",
    assemblyName: "ASM5485932v1",
    genomeFile: "/assets/genomes/D_citrinum_GS8b_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_054859325.1/",
    amoebaDbUrl: "",
    papers: [
      { pmid: "41400994", title: "Hypermutable hotspot enables the rapid evolution of self/non-self recognition genes in Dictyostelium", journal: "PNAS · 2025", url: "https://pubmed.ncbi.nlm.nih.gov/41400994/" }
    ]
  },
  {
    id: "d-dimigraforme",
    name: "Dictyostelium dimigraforme Ar5b",
    shortName: "D. dimigraforme Ar5b",
    group: "Group 4",
    description: "A group 4 Dictyostelium species. This Ar5b assembly was sequenced and annotated as part of a 2025 PNAS study of the rapid evolution of self/non-self recognition genes across the dictyostelids.",
    genomeSize: "35 Mb",
    chromosomes: "76 contigs",
    genes: "~12,700",
    assembly: "GCA_054859025.1",
    assemblyName: "ASM5485902v1",
    genomeFile: "/assets/genomes/D_dimigraforme_Ar5b_genome.fna.gz",
    ncbiUrl: "https://www.ncbi.nlm.nih.gov/datasets/genome/GCA_054859025.1/",
    amoebaDbUrl: "",
    papers: [
      { pmid: "41400994", title: "Hypermutable hotspot enables the rapid evolution of self/non-self recognition genes in Dictyostelium", journal: "PNAS · 2025", url: "https://pubmed.ncbi.nlm.nih.gov/41400994/" }
    ]
  }
];

// `let` so it can be rebuilt once the lazily-loaded technique bodies arrive.
// Before then, records still carry correct slug/label/category (from
// researchResources) — only `contentHtml` is empty.
let techniqueRecords = buildTechniqueRecords();

const toolsShell = document.querySelector("#tools");
const organismShell = document.querySelector("#organism");

const form = document.querySelector("#search-form");
const input = document.querySelector("#search-input");
const suggestions = document.querySelector("#suggestions");
const recordShell = document.querySelector("#record");
const communityShell = document.querySelector("#community");
const researchShell = document.querySelector("#research");
const mobileMenu = document.querySelector("#mobile-menu");
const mobileMenuToggle = document.querySelector(".mobile-menu-toggle");

// Section scrolling. In-app navigation animates (smooth); the very first
// deep-link landing jumps instantly. Programmatic smooth scrolls are
// unreliable while the page is still loading and are skipped entirely under
// "reduce motion" — both left deep links to /gene, /go, /strain and /data
// stranded up at the hero. `appReady` flips true once the initial route is
// hydrated (see the bottom of this file).
let appReady = false;
function scrollToY(top) {
  window.scrollTo({ top: Math.max(0, top), behavior: appReady ? "smooth" : "instant" });
}
function scrollToEl(el) {
  if (!el) return;
  if (appReady) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  scrollToY(el.getBoundingClientRect().top + window.scrollY - 60);
}

// Briefly flash an element so the user sees where a search result landed.
function highlightElement(el) {
  if (!el) return;
  el.classList.add("search-target");
  setTimeout(() => el.classList.remove("search-target"), 2400);
}

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeQuery(q) {
  // Remove common noise, lowercase, collapse whitespace
  return q.trim().toLowerCase().replace(/[_\-\s]+/g, " ");
}

// True if `q` (already normalized) starts a word in `text`. A plain substring
// test lets a short gene query match inside a longer word — "racE" matches
// "extRACEllular", so searching racE surfaced ecmA (extracellular matrix protein)
// above the real gene. Requiring a word-start keeps prefix search ("mat" ->
// "matrix") while rejecting mid-word hits.
function tokenStartMatch(text, q) {
  if (!q) return true;
  const s = normalizeQuery(String(text || ""));
  if (!s) return false;
  return new RegExp("(?:^|[^a-z0-9])" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(s);
}

function matchesGene(gene, query) {
  const q = normalizeQuery(query);
  if (!q) return true;
  const fields = [
    gene.id,
    gene.symbol,
    gene.name,
    gene.ncbiGene,
    gene.uniprot,
    gene.veupath,
    gene.summary,
    ...(gene.aliases || []),
    ...(gene.tags || [])
  ];
  return fields.some((value) => tokenStartMatch(value, q));
}

function rankedGenes(query) {
  const q = normalizeQuery(query);
  if (!q) return [];
  return genes
    .filter((gene) => matchesGene(gene, query))
    .sort((a, b) => {
      // Exact symbol/id match ranks first
      const aExact = normalizeQuery(a.symbol) === q || normalizeQuery(a.id) === q ? 0 : 1;
      const bExact = normalizeQuery(b.symbol) === q || normalizeQuery(b.id) === q ? 0 : 1;
      // Starts-with symbol ranks second
      const aStarts = normalizeQuery(a.symbol).startsWith(q) ? 0 : 1;
      const bStarts = normalizeQuery(b.symbol).startsWith(q) ? 0 : 1;
      return (aExact - bExact) || (aStarts - bStarts) || a.symbol.localeCompare(b.symbol);
    });
}

// Full D. discoideum gene catalog (symbol/id/name) loaded lazily for typeahead.
// Each entry: { id, symbol, name, location, ncbiGene }.
let geneIndex = [];

// Site version shown by the logo/Beta badge — single source of truth is
// assets/version.json (bumped each release). Falls back to the HTML default.
(async function loadSiteVersion() {
  try {
    const { version } = await fetch("/assets/version.json").then((r) => r.json());
    if (version) document.querySelectorAll("[data-site-version]").forEach((el) => { el.textContent = `v${version}`; });
  } catch { /* keep the HTML default */ }
})();

// The gene index is ~1.5 MB and only powers search typeahead, so we keep it off
// the critical render path: load it once when the browser is first idle, or the
// moment the user touches a search box, whichever comes first. Until it is ready
// typeahead falls back to live NCBI search, so deferring it is safe.
let geneIndexPromise = null;
function ensureGeneIndex() {
  if (geneIndexPromise) return geneIndexPromise;
  geneIndexPromise = (async () => {
    try {
      const res = await fetch("/assets/gene_index.json");
      if (!res.ok) return;
      const rows = await res.json();
      geneIndex = rows.map(([id, symbol, name, location, ncbiGene, synonyms = []]) => ({
        id, symbol, name, location, ncbiGene, synonyms,
        organism: "Dictyostelium discoideum AX4"
      }));
      // If the user is mid-search, refresh suggestions now that the index is ready.
      if (input && input.value.trim()) renderSuggestions(input.value);
    } catch { /* typeahead falls back to NCBI search */ }
  })();
  return geneIndexPromise;
}
(window.requestIdleCallback || ((fn) => setTimeout(fn, 1200)))(ensureGeneIndex);
if (input) {
  input.addEventListener("focus", ensureGeneIndex, { once: true });
  input.addEventListener("input", ensureGeneIndex, { once: true });
}

function searchIndex(query, limit = 8) {
  const q = normalizeQuery(query);
  if (q.length < 2 || !geneIndex.length) return [];
  // The name is prose ("extracellular matrix protein A"); match the query only at
  // a word start so "racE" doesn't pull ecmA in via "extRACEllular". Symbols, ids,
  // and synonyms stay substring (they're short identifiers). Built once per query.
  const reName = new RegExp("(?:^|[^a-z0-9])" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const matches = [];
  for (const g of geneIndex) {
    const sym = normalizeQuery(g.symbol);
    const idn = normalizeQuery(g.id);
    const nm = normalizeQuery(g.name);
    const syns = (g.synonyms || []).map(normalizeQuery);
    const synExact = syns.includes(q);
    if (!(sym.includes(q) || idn.includes(q) || reName.test(nm) || syns.some((s) => s.includes(q)))) continue;
    let rank = 3;
    if (sym === q || idn === q) rank = 0;
    else if (sym.startsWith(q)) rank = 1;
    else if (idn.startsWith(q)) rank = 2;
    else if (synExact) rank = 2;   // an old/alternate symbol typed in full ranks like an id hit
    matches.push({ g, rank });
  }
  matches.sort((a, b) => (a.rank - b.rank) || a.g.symbol.localeCompare(b.g.symbol));
  return matches.slice(0, limit).map((m) => m.g);
}

// Featured-gene seed records (the `genes` array) carry early hand-written
// placeholder content — summary, GO, phenotypes, literature, structures, tags —
// that predates the live data pipeline. When one becomes the base for a record
// page, strip that placeholder content so the real curated corpus and live
// annotations fill those fields, exactly like every other gene (otherwise famous
// genes such as cln5 and regA showed the stale seed blurb and placeholder GO
// counts instead of their real dictyBase curation). Identity fields — name, IDs,
// location, aliases — are kept so lookup, display, and external links still work.
function seedIdentityOnly(gene) {
  if (!gene) return gene;
  // Blank the placeholder content to its natural empty type (not delete, so
  // renderers that map over these fields don't hit `undefined`). Enrichment then
  // fills summary/phenotypes from the curated corpus and GO/literature from the
  // live annotations, exactly as for a non-featured gene.
  return { ...gene, summary: "", go: [], phenotypes: [], literature: [], structures: [], tags: [] };
}

// Resolve a token to a featured gene by EXACT identifier only (id, symbol,
// NCBI, UniProt, DDB_G, alias). It must never fall back to a fuzzy search:
// this decides which record a /gene/<token> address shows, and a near match
// (catA -> pkaC, via "catalytic") would display another gene's record under
// the requested gene's address. Free-text search uses rankedGenes instead.
function findGeneByToken(token) {
  let raw = token || "";
  try { raw = decodeURIComponent(raw); } catch { /* keep the literal token */ }
  const q = normalize(raw);
  if (!q) return null;
  const hit = genes.find((gene) => [
    gene.id,
    gene.symbol,
    gene.ncbiGene,
    gene.uniprot,
    gene.veupath,
    ...(gene.aliases || [])
  ].some((value) => normalize(value) === q)) || null;
  return seedIdentityOnly(hit);
}

function genePath(gene) {
  return `/gene/${encodeURIComponent(gene.symbol)}`;
}

// AX4 RefSeq contig accession -> chromosome, for display. The six assembled
// chromosomes are NC_007087..NC_007092 (1..6); NC_000895 is the mitochondrion.
const CHROM_BY_CONTIG = {
  NC_007087: "1", NC_007088: "2", NC_007089: "3",
  NC_007090: "4", NC_007091: "5", NC_007092: "6",
  NC_000895: "M",
};

// Show "Chromosome N: start-end" instead of the raw contig accession. Unplaced
// scaffolds (NW_*) and any unmapped accession are left exactly as they are.
function formatLocation(loc) {
  if (!loc) return loc || "";
  const m = String(loc).match(/^([A-Za-z]+_?\d+)(?:\.\d+)?\s*:\s*(.*)$/);
  if (!m) return loc;
  const chr = CHROM_BY_CONTIG[m[1]];
  if (!chr) return loc;
  const rest = m[2].trim();
  const label = chr === "M" ? "Mitochondrion" : `Chromosome ${chr}`;
  return rest ? `${label}: ${rest}` : label;
}

// Old/alternate symbols to show under the gene name. Prefer the curated set
// carried on the gene (openRemoteGene attaches it from the catalog); fall back to
// the catalog by DDB_G/symbol for featured genes. Drops the current symbol itself.
function geneSynonyms(gene) {
  if (!gene) return [];
  let syns = gene.synonyms;
  if (!syns || !syns.length) {
    const ddb = normalize(gene.veupath || "");
    const sym = normalize(gene.symbol || "");
    const entry = geneIndex.find((g) =>
      (ddb && normalize(g.id) === ddb) || (sym && normalize(g.symbol) === sym));
    syns = (entry && entry.synonyms) || [];
  }
  const cur = normalize(gene.symbol || "");
  const seen = new Set();
  return syns.filter((s) => {
    const n = normalize(s);
    if (!n || n === cur || seen.has(n)) return false;
    seen.add(n);
    return true;
  });
}

function alphaFoldUrl(gene) {
  if (gene.uniprot) return `https://alphafold.ebi.ac.uk/entry/${gene.uniprot}`;
  return `https://alphafold.ebi.ac.uk/search/text/${encodeURIComponent(gene.symbol)}`;
}

// dictyExpress (Baylor / Univ. of Ljubljana): every bulk RNA-seq time course
// plus single-cell expression, opened with this gene selected. Its old
// dictyexpress.research.bcm.edu host no longer resolves; app.dictyexpress.org
// is current, and its ?genes= parameter takes DDB_G ids.
function dictyExpressUrl(gene) {
  const ddb = geneDdb(gene);
  return ddb ? `https://app.dictyexpress.org/bcm/?genes=${encodeURIComponent(ddb)}` : "";
}

function sourceLinks(gene) {
  return [
    ["PubMed", `Search ${gene.symbol} papers`, pubMedSearchUrl(gene)],
    ["AlphaFold", gene.uniprot || `Search ${gene.symbol}`, alphaFoldUrl(gene)],
    ["NCBI Gene", gene.ncbiGene, `https://www.ncbi.nlm.nih.gov/gene/${gene.ncbiGene}`],
    ["UniProt", gene.uniprot, `https://www.uniprot.org/uniprotkb/${gene.uniprot}/entry`],
    ["InterPro", gene.uniprot ? "Domains & families" : "", `https://www.ebi.ac.uk/interpro/protein/UniProt/${gene.uniprot}/`],
    ["PDB (RCSB)", gene.uniprot ? "Experimental structures" : "", `https://www.rcsb.org/uniprot/${gene.uniprot}`],
    ["VEuPathDB", `AmoebaDB:${gene.veupath}`, `https://www.veupathdb.org/gene/AmoebaDB:${gene.veupath}`],
    ["STRING", `${gene.symbol} interactions`, `https://string-db.org/cgi/network?species_text=Dictyostelium+discoideum&identifiers=${encodeURIComponent(gene.symbol)}`],
    ["dictyExpress", dictyExpressUrl(gene) ? "Expression incl. single-cell" : "", dictyExpressUrl(gene)]
  ].filter(([, detail]) => detail);
}

function pubMedQuery(gene) {
  // Search by the gene name only. NCBI labels un-named genes with their DDB_G
  // locus tag, so a symbol that is itself a DDB_G id doesn't count as a name —
  // in that case fall back to the DDB number. The UniProt accession is never
  // searched (it turns up unrelated hits and rarely appears in the literature).
  const named = gene.symbol && !/^DDB_G\d+$/i.test(gene.symbol) ? gene.symbol : "";
  const ddb = gene.veupath || (/^DDB_G\d+$/i.test(gene.symbol || "") ? gene.symbol : "");
  const term = named || ddb || gene.name || gene.id || "";
  return `"${term}" AND Dictyostelium`;
}

function pubMedSearchUrl(gene) {
  return `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(pubMedQuery(gene))}`;
}

// --- Recently searched genes (per-browser, stored in localStorage) ---
const RECENT_GENES_KEY = "dictybase:recentGenes";
const RECENT_GENES_MAX = 6;
const recentGenesEl = document.querySelector("#recent-genes");
// Well-known genes shown as starter chips before a visitor has any search history.
const EXAMPLE_GENES = ["mhcA", "rasG", "carA", "acaA", "gbpC"];

function loadRecentGenes() {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_GENES_KEY) || "[]");
    return Array.isArray(v) ? v.filter((s) => typeof s === "string" && s) : [];
  } catch {
    return [];
  }
}

function recordRecentGene(symbol) {
  if (!symbol) return;
  const sym = String(symbol);
  const list = [sym, ...loadRecentGenes().filter((s) => s.toLowerCase() !== sym.toLowerCase())].slice(0, RECENT_GENES_MAX);
  try {
    localStorage.setItem(RECENT_GENES_KEY, JSON.stringify(list));
  } catch {
    /* storage full or unavailable (private mode) — just skip persistence */
  }
  renderRecentGenes();
}

function renderRecentGenes() {
  if (!recentGenesEl) return;
  const list = loadRecentGenes();
  const isExamples = !list.length;
  const chips = isExamples ? EXAMPLE_GENES : list;
  const label = isExamples ? "Try a gene" : "Recent";
  recentGenesEl.setAttribute("aria-label", isExamples ? "Example genes" : "Recently searched genes");
  recentGenesEl.innerHTML = `<span class="quick-links-label">${label}</span>` + chips
    .map((s) => `<button type="button" data-query="${escapeHtml(s)}">${escapeHtml(s)}</button>`)
    .join("");
  recentGenesEl.removeAttribute("hidden");
}

function setRoute(gene, tab = state.activeTab) {
  const query = new URLSearchParams();
  if (tab !== "Summary") query.set("tab", tab);
  history.pushState(null, "", `${genePath(gene)}${query.toString() ? `?${query.toString()}` : ""}`);
}

function openGene(gene, tab = "Summary", updateRoute = true) {
  // Strip any featured-gene seed placeholder content (summary/GO/phenotypes/etc.)
  // so the real curated corpus and live annotations fill the record — for EVERY
  // entry path. Direct-URL loads already come through findGeneByToken (stripped),
  // but clicking a search suggestion passes the raw seed object straight here, so
  // without this those famous genes (cln5, regA, …) showed the seed blurb.
  gene = seedIdentityOnly(gene);
  showHomeChrome(false);
  [toolsShell, organismShell, communityShell, researchShell].forEach((s) => {
    if (s) { s.innerHTML = ""; s.setAttribute("hidden", ""); }
  });
  state.activeGene = gene;
  state.activeTab = tab;
  recordRecentGene(gene?.symbol);
  renderRecord();
  if (updateRoute) setRoute(gene, tab);
  scrollToEl(document.querySelector("#record"));
  // Enrich from dictyBase corpus asynchronously
  enrichGeneFromCorpus(gene).then((enriched) => {
    if (state.activeGene?.symbol === enriched.symbol && JSON.stringify(enriched) !== JSON.stringify(gene)) {
      state.activeGene = enriched;
      renderRecord();
    }
  });
}

let suggestionDebounceTimer = null;

// Site-wide matches for the hero search: the SAME full index the command palette
// uses (SITE_PAGES — pages, tools, labs/people, meetings, protocols, awards and
// anything else indexed), not just the static nav list, so the front-page box
// finds more than genes. The index is built lazily on idle, so build it on demand
// if someone searches before that runs.
function matchSitePages(query, limit = 6) {
  const q = query.trim();
  if (q.length < 2) return [];
  if (!SITE_PAGES.length) { try { buildSiteIndex(); } catch { /* ignore */ } }
  return searchSitePages(q).slice(0, limit).map((p) => ({
    kind: p.group || "Page", label: p.title, sub: p.description || "", href: p.href,
  }));
}

function renderSuggestions(query) {
  if (!query.trim()) {
    suggestions.innerHTML = "";
    return;
  }
  const local = rankedGenes(query).slice(0, 5);
  const localKeys = new Set(local.map((g) => g.ncbiGene));
  // Full-catalog matches (e.g. "dsca" -> dscA-1, dscA-2), minus anything already curated.
  const indexed = searchIndex(query, 8).filter((g) => !localKeys.has(g.ncbiGene));
  // Matching site content: tools, pages, labs/people, meetings, protocols, etc.
  const pages = matchSitePages(query, 6);

  const localHtml = local.map((gene) => `
    <button class="suggestion" type="button" data-gene="${gene.id}">
      <span>
        <strong>${gene.symbol} · ${gene.name}</strong>
        <small>${gene.organism} · ${escapeHtml(formatLocation(gene.location))}</small>
      </span>
      <span class="tag">Local</span>
    </button>
  `).join("");
  const indexHtml = indexed.map((gene) => `
    <button class="suggestion" type="button" data-ncbi-gene="${escapeHtml(gene.ncbiGene)}">
      <span>
        <strong>${escapeHtml(gene.symbol)}${gene.name ? ` · ${escapeHtml(gene.name)}` : ""}</strong>
        <small>D. discoideum · ${escapeHtml(formatLocation(gene.location))}</small>
      </span>
      <span class="tag">Gene</span>
    </button>
  `).join("");
  const pageHtml = pages.map((t) => `
    <button class="suggestion" type="button" data-href="${escapeHtml(t.href)}">
      <span>
        <strong>${escapeHtml(t.label)}</strong>
        ${t.sub ? `<small>${escapeHtml(t.sub)}</small>` : ""}
      </span>
      <span class="tag">${escapeHtml(t.kind)}</span>
    </button>
  `).join("");

  suggestions.innerHTML = (localHtml + indexHtml + pageHtml)
    || `<div class="notice muted">Searching NCBI for <em>${escapeHtml(query)}</em>…</div>`;

  // Only reach out to NCBI when we have nothing locally (aliases, other taxa, UniProt IDs).
  clearTimeout(suggestionDebounceTimer);
  if (!local.length && !indexed.length && !pages.length) {
    if (looksLikeAltGeneId(query)) { fetchAX2Suggestions(query); return; }
    suggestionDebounceTimer = setTimeout(() => fetchNCBISuggestions(query, local), 400);
  }
}

function looksLikeUniProt(q) {
  return /^[A-Z][0-9][A-Z0-9]{3}[0-9]$/i.test(q.trim());
}

async function fetchUniProtGene(uniprotId) {
  const res = await fetch(`https://rest.uniprot.org/uniprotkb/${uniprotId.toUpperCase()}.json`);
  if (!res.ok) throw new Error("UniProt entry not found");
  const data = await res.json();

  const symbol = data.genes?.[0]?.geneName?.value || uniprotId;
  const name = data.proteinDescription?.recommendedName?.fullName?.value
    || data.proteinDescription?.submissionNames?.[0]?.fullName?.value
    || symbol;
  const ncbiGeneRef = data.uniProtKBCrossReferences?.find((r) => r.database === "GeneID");
  const ncbiGene = ncbiGeneRef?.id || "";
  const veupathRef = data.uniProtKBCrossReferences?.find((r) => r.database === "VEuPathDB");
  const veupath = veupathRef?.id || "";
  const allAliases = data.genes?.flatMap((g) => [
    g.geneName?.value,
    ...(g.synonyms || []).map((s) => s.value)
  ]).filter(Boolean) || [];
  const organism = data.organism?.scientificName || "Dictyostelium discoideum AX4";
  const location = data.genes?.[0]?.orderedLocusNames?.[0]?.value || "";

  return {
    id: uniprotId.toUpperCase(),
    symbol,
    name,
    organism,
    location: location || "See UniProt record",
    summary: name,
    aliases: [...new Set([uniprotId.toUpperCase(), ncbiGene, veupath, ...allAliases].filter(Boolean))],
    tags: [],
    ncbiGene,
    uniprot: uniprotId.toUpperCase(),
    veupath,
    go: [],
    phenotypes: [],
    literature: [],
    structures: [["AlphaFold", uniprotId.toUpperCase(), "Predicted protein structure"]]
  };
}

function looksLikeDDB(q) {
  return /^DDB(_G)?\d+$/i.test(q.trim());
}

// Canonical AX2-214 gene id for any spelling a user might paste (with or without
// underscores, hyphens or spaces, any case, unpadded). Mirrors norm_ax2 server-side.
function normalizeAX2(q) {
  const m = /^DD[\s_-]*AX2[\s_-]*(\d{1,8})$/i.exec(String(q || "").trim());
  return m ? `DD_AX2_${m[1].padStart(8, "0")}` : null;
}

function looksLikeAX2(q) {
  return normalizeAX2(q) !== null;
}

// A dictyBase feature id (DDB0185015), bare or in STRING's 44689.DDB0185015
// form. Mirrors norm_ddb0 server-side. Each one belongs to exactly one gene.
function normalizeDDB0(q) {
  const m = /^(?:44689\.)?(DDB0\d{6})$/i.exec(String(q || "").trim());
  return m ? m[1].toUpperCase() : null;
}

// An id with no local record that the server resolves to an AX4 gene: an
// AX2-214 gene id or a dictyBase feature id. Returns its canonical form.
function normalizeAltGeneId(q) {
  return normalizeAX2(q) || normalizeDDB0(q);
}
function looksLikeAltGeneId(q) {
  return normalizeAltGeneId(q) !== null;
}
// How to name an id's source in a result line or tag.
const viaLabel = (via) => (via && via.source === "AX2-214" ? "AX2-214" : "feature ID");

// An AX2-214 gene id (e.g. from reads mapped to the AX2 genome) has no local
// record, so resolve it to its AX4 ortholog(s) through /api/search and offer
// those as suggestions. Orthogroup-level link (Holland*, Ahmed* et al. 2025).
async function fetchAX2Suggestions(query) {
  try {
    const data = await (await fetch(`/api/search?q=${encodeURIComponent(query.trim())}&limit=10`)).json();
    const rows = (data.results || []).filter((r) => r.via && /^DDB_G\d+$/.test(r.ddb || ""));
    if (!rows.length) {
      suggestions.innerHTML = `<div class="notice muted">No ${looksLikeAX2(query) ? "AX4 ortholog" : "gene"} found for <em>${escapeHtml(query.trim())}</em>.</div>`;
      return;
    }
    const note = rows.length > 1
      ? `<div class="notice muted" style="font-size:.75rem">${escapeHtml(query.trim())} maps to ${rows.length} AX4 genes (same orthogroup).</div>`
      : "";
    // Open the local curated gene record (/gene/<symbol>), the same page the
    // search form lands on — richer than the remote view and works offline.
    suggestions.innerHTML = note + rows.map((r) => `
      <button class="suggestion" type="button" data-href="/gene/${encodeURIComponent(r.symbol || r.ddb)}">
        <span>
          <strong>${escapeHtml(r.symbol)}${r.name ? ` · ${escapeHtml(r.name)}` : ""}</strong>
          <small>D. discoideum · ${r.via.source === "AX2-214" ? "AX2-214" : "dictyBase feature ID"} ${escapeHtml(r.via.id)}</small>
        </span>
        <span class="tag">${viaLabel(r.via)}</span>
      </button>`).join("");
  } catch {
    suggestions.innerHTML = `<div class="notice muted">Could not look up <em>${escapeHtml(query.trim())}</em> right now.</div>`;
  }
}

function buildNCBITerm(query) {
  const q = query.trim();
  // DDB gene ID — search by locus tag
  if (looksLikeDDB(q)) return `${q}[gene] AND 352472[taxid]`;
  // Symbol OR alias — strict enough to avoid noise, broad enough to catch synonyms
  return `(${q}[gene] OR ${q}[gene alias]) AND 352472[taxid]`;
}

async function fetchNCBISuggestions(query, localRows) {
  try {
    const localHtml = localRows.map((gene) => `
      <button class="suggestion" type="button" data-gene="${gene.id}">
        <span><strong>${gene.symbol} · ${gene.name}</strong><small>${gene.organism} · ${escapeHtml(formatLocation(gene.location))}</small></span>
        <span class="tag">Local</span>
      </button>`).join("");

    // UniProt ID shortcut
    if (looksLikeUniProt(query)) {
      const upId = query.toUpperCase();
      suggestions.innerHTML = localHtml + `
        <button class="suggestion" type="button" data-uniprot-gene="${escapeHtml(upId)}">
          <span><strong>${escapeHtml(upId)}</strong><small>UniProt accession</small></span>
          <span class="tag">UniProt</span>
        </button>`;
      return;
    }

    const searchParams = new URLSearchParams({
      db: "gene", retmax: "10", retmode: "json",
      term: buildNCBITerm(query)
    });
    const res = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${searchParams}`);
    if (!res.ok) return;
    const data = await res.json();
    let ids = (data.esearchresult?.idlist || []).filter((id) => !localRows.some((g) => g.ncbiGene === id));


    if (!ids.length) {
      suggestions.innerHTML = localHtml || `<div class="notice">No results found for "${escapeHtml(query)}".</div>`;
      return;
    }
    const summaryParams = new URLSearchParams({ db: "gene", id: ids.join(","), retmode: "json" });
    const sumRes = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?${summaryParams}`);
    if (!sumRes.ok) return;
    const sumData = await sumRes.json();
    const liveRows = (sumData.result?.uids || ids).map((id) => sumData.result?.[id]).filter(Boolean);
    const liveHtml = liveRows.map((item) => `
      <button class="suggestion" type="button" data-ncbi-gene="${escapeHtml(item.uid)}">
        <span><strong>${escapeHtml(item.name)} · ${escapeHtml(item.description)}</strong><small>D. discoideum · NCBI Gene ${escapeHtml(item.uid)}</small></span>
        <span class="tag">NCBI</span>
      </button>`).join("");
    suggestions.innerHTML = (localHtml + liveHtml) || `<div class="notice">No results found for "${escapeHtml(query)}".</div>`;
  } catch {
    // silently fail — local results still shown
  }
}

async function openUniProtGene(uniprotId) {
  recordShell.removeAttribute("hidden");
  recordShell.innerHTML = `<div class="empty-state">${loadingHTML(`Loading ${uniprotId}…`)}</div>`;
  scrollToEl(recordShell);
  // Anchor the UniProt accession to its DDB_G through the local id map, then open
  // it exactly the way a DDB_G search does. UniProt's own record often lacks the
  // VEuPathDB cross-reference that carries the DDB_G, so a bare UniProt gene had
  // an empty veupath/ddb and its DDB-keyed data (RNA-seq, sequences, curation)
  // silently didn't load.
  try {
    const m = await fetch("/api/idmap", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: [uniprotId] }),
    }).then((r) => r.json());
    const hit = (m.results || []).find((r) => r.found && /^DDB_G\d+$/.test(r.ddb || ""));
    if (hit) {
      input.value = (hit.symbol && !/^DDB_G\d+$/.test(hit.symbol)) ? hit.symbol : hit.ddb;
      navigateToGene({ id: hit.ddb, symbol: hit.symbol, ncbiGene: hit.ncbiGene });
      return;
    }
  } catch { /* fall through to a direct UniProt fetch */ }
  try {
    const gene = await fetchUniProtGene(uniprotId);
    input.value = gene.symbol;
    openGene(gene, "Summary", true);
  } catch (err) {
    recordShell.innerHTML = `<div class="empty-state"><p class="notice">Couldn't load UniProt entry ${escapeHtml(uniprotId)} right now — the source may be temporarily unavailable. Try again in a moment or search another gene.</p></div>`;
  }
}

async function openRemoteGene(ncbiId) {
  recordShell.removeAttribute("hidden");
  recordShell.innerHTML = `<div class="empty-state">${loadingHTML(`Loading gene ${ncbiId}…`)}</div>`;
  scrollToEl(recordShell);
  try {
    // 1. NCBI Gene summary
    const summaryParams = new URLSearchParams({ db: "gene", id: ncbiId, retmode: "json" });
    const res = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?${summaryParams}`);
    const data = await res.json();
    const item = data.result?.[ncbiId];
    if (!item) throw new Error("Gene not found");

    // Prefer our local catalog's symbol/name (dictyBase nomenclature, the naming
    // authority) over NCBI's: NCBI labels genes it hasn't named with the DDB_G
    // locus tag, so without this the header shows "DDB_G0272192" instead of the
    // real symbol for the ~700 genes we name from dictyBase but NCBI doesn't.
    const local = geneIndex.find((g) => normalize(g.ncbiGene) === normalize(ncbiId));
    const localSymbol = local && local.symbol && !/^DDB_G\d+$/i.test(local.symbol) ? local.symbol : "";
    const symbol = localSymbol || item.name || ncbiId;
    const name = item.description || (local && local.name) || "";
    // Prefer our catalog's location: it is 1-based, like the gene model and the
    // genome browser. NCBI's esummary chrstart/chrstop count from 0, so taken
    // as they come they read one base short at both ends; add 1 when we fall back.
    const chrInfo = item.genomicinfo?.[0];
    const location = (local && local.location)
      || (chrInfo
        ? `${chrInfo.chraccver}: ${(Number(chrInfo.chrstart) + 1).toLocaleString()}–${(Number(chrInfo.chrstop) + 1).toLocaleString()}`
        : "See NCBI Gene record");
    const aliasList = [
      ...(item.otheraliases ? item.otheraliases.split(",").map((s) => s.trim()).filter(Boolean) : []),
      ...(item.otherdesignations ? item.otherdesignations.split("|").map((s) => s.trim()).filter(Boolean) : [])
    ];
    // Extract DDB_G ID directly from NCBI aliases — no UniProt needed
    const ddbFromAliases = aliasList.find((a) => /^DDB_G\d+$/.test(a)) || "";
    const aliases = [ncbiId, ...aliasList].filter(Boolean);

    // 2. Use DDB_G from NCBI aliases immediately — fast path for most D. discoideum genes
    let veupath = ddbFromAliases;

    // 3. UniProt lookup — try symbol as-is, then lowercase, then the DDB_G id.
    // dictyBase symbols often differ from UniProt gene names (e.g. ppk1 -> ppkA),
    // so fall back to the DDB_G id, which UniProt indexes as an ORF name.
    let uniprot = "";
    let uniprotFullRecord = null;
    try {
      const symsToTry = [...new Set([symbol, symbol.toLowerCase(), ddbFromAliases].filter(Boolean))];
      for (const sym of symsToTry) {
        const upRes = await fetch(`https://rest.uniprot.org/uniprotkb/search?query=gene:${encodeURIComponent(sym)}+AND+organism_id:44689&format=json&size=1`);
        const upData = await upRes.json();
        if (upData.results?.[0]) {
          uniprotFullRecord = upData.results[0];
          uniprot = uniprotFullRecord.primaryAccession || "";
          break;
        }
      }
      if (uniprotFullRecord) {
        // Fill veupath from UniProt if not already found
        if (!veupath) {
          const veupathRef = uniprotFullRecord.uniProtKBCrossReferences?.find((r) => r.database === "VEuPathDB");
          veupath = veupathRef?.id || "";
        }
        const uniAliases = uniprotFullRecord.genes?.flatMap((g) => [
          g.geneName?.value,
          ...(g.synonyms || []).map((s) => s.value)
        ]).filter(Boolean) || [];
        aliases.push(...uniAliases);
      }
    } catch { /* proceed without UniProt */ }

    const structures = uniprot
      ? [["AlphaFold", uniprot, "Predicted protein structure"]]
      : [["AlphaFold", symbol, "No UniProt entry — search AlphaFold manually"]];

    const gene = {
      id: ncbiId,
      symbol,
      name,
      organism: "Dictyostelium discoideum AX4",
      location,
      summary: name,
      aliases: [...new Set(aliases)],
      synonyms: (local && local.synonyms) || [],
      tags: [],
      ncbiGene: ncbiId,
      uniprot,
      veupath,
      go: [],
      phenotypes: [],
      literature: [],
      structures
    };

    input.value = symbol;
    openGene(gene, "Summary", true);
  } catch (err) {
    // Say which gene failed, by name. Nothing else is shown in its place.
    const wanted = geneIndex.find((g) => normalize(g.ncbiGene) === normalize(ncbiId));
    const label = wanted ? `${wanted.symbol} (${wanted.id}, NCBI Gene ${ncbiId})` : `NCBI Gene ${ncbiId}`;
    recordShell.innerHTML = `<div class="empty-state" data-gene-load-error><p class="notice">Couldn't load gene ${escapeHtml(label)} right now — the source may be temporarily unavailable. Try again in a moment or search another gene.</p></div>`;
  }
}

let currentViewer = null;

function initStructureViewer(uniprot) {
  const el = document.getElementById("af-viewer");
  if (!el) return;
  if (currentViewer) { try { currentViewer.clear(); } catch {} }
  el.innerHTML = `<p style="font-size:0.75rem;color:#9ca3af;padding:8px;text-align:center">Loading structure…</p>`;

  // A clean click (not a drag-rotate) on the preview opens the Structures tab.
  el.style.cursor = "pointer";
  let downX = 0, downY = 0;
  el.addEventListener("mousedown", (e) => { downX = e.clientX; downY = e.clientY; });
  el.addEventListener("click", (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return; // dragged → rotating, don't navigate
    if (!state.activeGene) return;
    switchTab("Structures");
    setRoute(state.activeGene, state.activeTab);
  });

  const renderIntoEl = () => {
    const viewer = $3Dmol.createViewer(el, { backgroundColor: "white", antialias: true });
    currentViewer = viewer;
    const url = `/api/alphafold/${uniprot}`;
    fetch(url)
      .then((r) => { if (!r.ok) throw new Error("not found"); return r.text(); })
      .then((pdbData) => {
        viewer.addModel(pdbData, "pdb");
        viewer.setStyle({}, { cartoon: { colorscheme: "ssJmol" } });
        viewer.zoomTo();
        viewer.spin(true);
        viewer.render();
      })
      .catch(() => { el.innerHTML = `<p style="font-size:0.75rem;color:#9ca3af;padding:8px;text-align:center">Structure unavailable</p>`; });
  };

  if (window.$3Dmol) {
    renderIntoEl();
  } else {
    const script = document.createElement("script");
    script.src = "https://3Dmol.csb.pitt.edu/build/3Dmol-min.js";
    script.onload = renderIntoEl;
    script.onerror = () => { el.innerHTML = `<p style="font-size:0.75rem;color:#9ca3af;padding:8px;text-align:center">Viewer unavailable</p>`; };
    document.head.appendChild(script);
  }
}

// Large interactive structure on the Structures tab, colored by AlphaFold
// per-residue confidence (pLDDT, stored in the PDB B-factor column).
let currentViewerLarge = null;

function initStructureViewerLarge(uniprot) {
  const el = document.getElementById("af-viewer-large");
  if (!el || !uniprot) return;
  if (currentViewerLarge) { try { currentViewerLarge.clear(); } catch {} currentViewerLarge = null; }
  el.innerHTML = `<p class="viewer-msg">Loading structure…</p>`;

  const renderIntoEl = () => {
    if (!document.getElementById("af-viewer-large")) return; // tab switched away before the lib loaded
    const viewer = $3Dmol.createViewer(el, { backgroundColor: "white", antialias: true });
    currentViewerLarge = viewer;
    fetch(`/api/alphafold/${uniprot}`)
      .then((r) => { if (!r.ok) throw new Error("not found"); return r.text(); })
      .then((pdbData) => {
        if (!document.getElementById("af-viewer-large")) return; // tab switched away during fetch
        viewer.addModel(pdbData, "pdb");
        viewer.setStyle({}, { cartoon: { colorscheme: { prop: "b", gradient: "roygb", min: 50, max: 90 } } });
        viewer.zoomTo();
        viewer.spin(true);
        viewer.render();
      })
      .catch(() => { el.innerHTML = `<p class="viewer-msg">Structure unavailable</p>`; });
  };

  if (window.$3Dmol) {
    renderIntoEl();
  } else {
    const script = document.createElement("script");
    script.src = "https://3Dmol.csb.pitt.edu/build/3Dmol-min.js";
    script.onload = renderIntoEl;
    script.onerror = () => { el.innerHTML = `<p class="viewer-msg">Viewer unavailable</p>`; };
    document.head.appendChild(script);
  }
}

function renderRecord() {
  const gene = state.activeGene;
  if (!gene) return;
  recordShell.removeAttribute("hidden");
  const tabs = ["Summary", "GO", "Phenotypes", "Literature", "Structures", "Interactions", "Genome", "Orthologs", "PTMs"];
  recordShell.innerHTML = `
    <article class="record-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Gene record</p>
          <h2>${gene.symbol}</h2>
          ${(() => { const s = geneSynonyms(gene); return s.length ? `<p class="gene-synonyms"><span class="gene-synonyms-label">Synonyms</span> ${s.map(escapeHtml).join(", ")}</p>` : ""; })()}
          <p><strong>${escapeHtml(gene.name)}</strong></p>
          <div class="tag-row">
            ${gene.tags.map((tag) => `<span class="tag">${tag}</span>`).join("")}
            ${gene._curator && !gene._legacySummary ? `<span class="tag" style="background:var(--soft,#e7eef7);color:var(--teal-dark)" title="Curated by ${escapeHtml(gene._curator)}">✓ dictyBase curated</span>` : ""}
          </div>
          <div class="record-actions">${basketToggleButtonHTML(gene)}</div>
          <div data-chr2-dup style="margin-top:10px"></div>
          <div data-insitu style="margin-top:10px"></div>
          <div data-spatial style="margin-top:10px"></div>
        </div>
        ${gene.uniprot ? `
        <div class="structure-preview">
          <div class="structure-viewer" id="af-viewer" data-uniprot="${escapeHtml(gene.uniprot)}" title="Open the full 3D structure"></div>
          <button type="button" class="structure-preview-link" data-tab="Structures">View 3D structure →</button>
        </div>` : ""}
      </header>

      <div class="annotation-stack" aria-label="Curation and annotations">
        <div class="data-block anno-official" data-official-curation hidden></div>
        <details class="data-block anno-tile" data-anno-tile="author" hidden>
          <summary><span class="anno-tile-title">Author-submitted curation</span> <span class="src-badge src-curated">author</span><span class="anno-count" data-anno-count></span></summary>
          <div class="anno-tile-body" data-author-curation></div>
        </details>
        <details class="data-block anno-tile" data-anno-tile="community" hidden>
          <summary><span class="anno-tile-title">Community curation</span> <span class="src-badge src-curated">curated here</span><span class="anno-count" data-anno-count></span></summary>
          <div class="anno-tile-body" data-community-curation></div>
        </details>
        <details class="data-block anno-tile" data-anno-tile="gomer" hidden>
          <summary><span class="anno-tile-title">Gomer Lab annotations</span> <span class="src-badge src-curated">community · unreviewed</span><span class="anno-count" data-anno-count></span></summary>
          <div class="anno-tile-body" data-gomer></div>
        </details>
        <details class="data-block anno-tile" data-anno-tile="ai" hidden>
          <summary><span class="anno-tile-title">AI annotation</span> <span class="src-badge src-ai">AI</span><span class="anno-count" data-anno-count></span></summary>
          <div class="anno-tile-body" data-ai-summary></div>
        </details>
      </div>

      <div class="source-links two-row" aria-label="External links">
        ${sourceLinks(gene).map(([label, detail, href]) => `
          <a class="source-link" href="${href}" target="_blank" rel="noopener">
            <strong>${label}</strong>
            <span>${detail}</span>
          </a>
        `).join("")}
      </div>

      <div class="tabs" role="tablist" aria-label="Record sections">
        ${tabs.map((tab) => {
          const active = tab === state.activeTab;
          return `<button class="tab ${active ? "active" : ""}" type="button" role="tab" id="record-tab-${tab}" data-tab="${tab}" aria-controls="record-panel" aria-selected="${active}" tabindex="${active ? "0" : "-1"}">${tab}</button>`;
        }).join("")}
      </div>

      <div class="record-body" id="record-panel" role="tabpanel" tabindex="0" aria-labelledby="record-tab-${state.activeTab}">${renderTab(gene, state.activeTab)}</div>
      ${gene._curator ? `<p style="font-size:0.75rem;color:var(--muted,#6b7280);padding:0 24px 4px">Gene summary curated by ${escapeHtml(gene._curator)} · <a class="text-link" href="https://doi.org/10.1002/dvg.22867" target="_blank" rel="noopener">dictyBase (Basu et al. 2015)</a> · <a class="text-link" href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a></p>` : ""}
      <p style="font-size:0.75rem;color:var(--muted,#6b7280);padding:0 24px 16px">
        <button type="button" class="text-link cite-toggle" data-cite-symbol="${escapeHtml(gene.symbol)}" style="background:none;border:none;cursor:pointer;color:var(--teal-dark);padding:0">Cite this page</button>
        · <a class="text-link" href="/community/corrections?gene=${encodeURIComponent(gene.symbol)}">Report an error</a>
      </p>
    </article>
  `;
  if (gene.uniprot) {
    requestAnimationFrame(() => initStructureViewer(gene.uniprot));
  }
  loadAnnotationStack(gene);
  loadTabData(gene, state.activeTab);
}

// The annotation stack sits above the tabs, so it is populated once when the
// record is built (and again after corpus enrichment) rather than per-tab.
// Order matches the curation hierarchy: dictyBase official (expanded) first,
// then author / community / Gomer / AI as collapsed tiles that only appear if
// that layer has content for this gene.
function loadAnnotationStack(gene) {
  loadChr2DupFlag(gene);
  loadInsitu(gene);
  loadSpatial(gene);
  loadOfficialCuration(gene);
  loadAuthorCuration(gene);
  loadCommunityCuration(gene);
  loadGomerAnnotations(gene);
  loadAISummary(gene);
}

// Show/hide the collapsible tile that wraps a body mount, and set its count.
function annoTileSet(bodyEl, hasContent, count) {
  const tile = bodyEl && bodyEl.closest("[data-anno-tile]");
  if (!tile) return;
  if (!hasContent) { tile.setAttribute("hidden", ""); tile.removeAttribute("open"); return; }
  tile.removeAttribute("hidden");
  const c = tile.querySelector("[data-anno-count]");
  if (c) c.textContent = (count != null && count !== "") ? String(count) : "";
}

// dictyBase official curation: the authoritative GO + phenotype annotations and
// curation status. Shown expanded (not a collapsed tile) as the primary layer.
async function loadOfficialCuration(gene) {
  const el = document.querySelector("[data-official-curation]");
  if (!el) return;
  const go = Array.isArray(gene.go) ? gene.go : [];
  const phen = Array.isArray(gene.phenotypes) ? gene.phenotypes : [];
  let status = "";
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  let fn = null;
  if (/^DDB_G\d+$/.test(ddb)) {
    try { const x = await fetchGeneExtras(ddb); if (state.activeGene !== gene) return; status = (x && x.curation) || ""; }
    catch { /* status optional */ }
    // An inferred-function entry exists ONLY for genes with no real curated prose.
    try { fn = (await ensureFunctionSummaries())[ddb] || null; if (state.activeGene !== gene) return; }
    catch { /* inferred layer optional */ }
  }
  // Shared GO / phenotype tab links.
  const linkParts = [];
  if (go.length) linkParts.push(`<button type="button" class="text-link" data-tab="GO" style="background:none;border:none;padding:0;cursor:pointer;color:var(--teal-dark);font:inherit">${go.length} GO term${go.length === 1 ? "" : "s"}</button>`);
  if (phen.length) linkParts.push(`<button type="button" class="text-link" data-tab="Phenotypes" style="background:none;border:none;padding:0;cursor:pointer;color:var(--teal-dark);font:inherit">${phen.length} phenotype${phen.length === 1 ? "" : "s"}</button>`);
  const linkHtml = linkParts.length ? `<p style="font-size:0.8125rem;margin:8px 0 0">→ View ${linkParts.join(" &amp; ")}</p>` : "";
  const statusMeta = status ? `<div style="font-size:0.72rem;color:var(--muted,#6b7280);margin:6px 0 0"><strong>Curation status</strong> · ${escapeHtml(status)}</div>` : "";

  // Prefer real curated prose (or an imported legacy dictyBase description) over
  // the inferred line. `fn` is present only when the corpus had no real prose, so
  // a legacy summary still wins because it is genuine dictyBase content.
  const showCorpus = gene.summary && (!fn || gene._legacySummary);
  if (showCorpus) {
    const curated = gene._curator && !gene._legacySummary;
    const summaryHtml = `<p style="margin:0 0 2px">${renderCuratedText(gene.summary)}${gene._legacySummary ? ` <span class="legacy-badge" title="Gene-product description imported from dictyBase; not re-curated here.">dictyBase legacy</span>` : ""}</p>`;
    const meta = [];
    if (status) meta.push(`<strong>Curation status</strong> · ${escapeHtml(status)}`);
    if (curated) meta.push(`Curated by ${escapeHtml(gene._curator)}`);
    const metaHtml = meta.length ? `<div style="font-size:0.72rem;color:var(--muted,#6b7280);margin:6px 0 0">${meta.join("<br>")}</div>` : "";
    el.removeAttribute("hidden");
    el.innerHTML = `<h3>dictyBase official curation <span class="src-badge src-dicty">dictyBase</span></h3>
    ${summaryHtml}${metaHtml}${linkHtml}`;
    return;
  }

  // No curated description: show a short inferred "what does this protein do?"
  // line, clearly labelled so it is never mistaken for curation.
  if (fn && fn.text) {
    const isUnchar = fn.source === "none";
    const badge = fn.source === "go"
      ? ` <span class="src-badge" style="background:#eef2f7;color:#5b6472" title="Synthesized from this gene's Gene Ontology annotations; not manually curated.">inferred</span>`
      : fn.source === "product"
      ? ` <span class="src-badge" style="background:#eef2f7;color:#5b6472" title="From the gene product name.">gene product</span>` : "";
    const note = fn.source === "go"
      ? "Inferred from this gene's Gene Ontology annotations (largely InterPro / electronic). Not a manually curated description."
      : fn.source === "product"
      ? "Based on the gene product name. Not a manually curated description."
      : "No functional characterization is available for this protein yet.";
    el.removeAttribute("hidden");
    el.innerHTML = `<h3>${isUnchar ? "Function" : "Predicted function"} ${isUnchar ? "" : `<span class="src-badge" style="background:#eef2f7;color:#5b6472">predicted</span>`}</h3>
    <p style="margin:0 0 2px">${escapeHtml(fn.text)}${badge}</p>
    <div style="font-size:0.72rem;color:var(--muted,#6b7280);margin:6px 0 0">${note}</div>${statusMeta}${linkHtml}`;
    return;
  }

  if (!(linkHtml || status)) { el.setAttribute("hidden", ""); el.innerHTML = ""; return; }
  el.removeAttribute("hidden");
  el.innerHTML = `<h3>dictyBase official curation <span class="src-badge src-dicty">dictyBase</span></h3>${statusMeta}${linkHtml}`;
}

// Community curation: annotations added here through the curation portal, tagged
// "curated-here" in the GAF. Usually empty; the tile only appears when present.
async function loadCommunityCuration(gene) {
  const el = document.querySelector("[data-community-curation]");
  if (!el) return;
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  if (!/^DDB_G\d+$/.test(ddb)) { annoTileSet(el, false); return; }
  let rows = [];
  try {
    const annot = await fetchGeneAnnot(ddb);
    if (state.activeGene !== gene) return;
    rows = goRowsFromAnnot(annot).filter((r) => r[4] === "curated-here");
  } catch { annoTileSet(el, false); return; }
  if (!rows.length) { annoTileSet(el, false); el.innerHTML = ""; return; }
  let names = {};
  try { names = await resolveGONames([...new Set(rows.map((r) => r[0]))]); if (state.activeGene !== gene) return; } catch { /* fall back to ids */ }
  const ASP = { F: "Molecular function", P: "Biological process", C: "Cellular component" };
  el.innerHTML = `
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">Annotations contributed through the dictyBase curation portal.</p>
    <ul class="list" style="font-size:0.8125rem">${rows.map((r) => `<li><strong>${escapeHtml(names[r[0]] || r[0])}</strong><span>${escapeHtml(ASP[r[1]] || r[1])}${r[3] ? ` · PMID ${escapeHtml(r[3])}` : ""}</span></li>`).join("")}</ul>`;
  annoTileSet(el, true, rows.length);
}

// Fire the async data loader(s) for a single record tab.
function loadTabData(gene, tab) {
  switch (tab) {
    case "Summary":
      requestAnimationFrame(() => loadRNAseqInline(gene));
      loadGeneModel(gene);
      loadCoexpression(gene);
      loadKeggPathways(gene);
      loadStrains(gene);
      initRecordLabTools(gene);
      loadGeneExtras(gene);
      break;
    case "GO":
      loadGOResults(gene);
      loadGeneExtras(gene);
      break;
    case "Phenotypes":
      loadPhenotypes(gene);
      break;
    case "Interactions":
      loadCuratedInteractions(gene);
      loadStringResults(gene);
      break;
    case "Genome":
      loadNeighborhood(gene);
      loadPromoter(gene);
      loadGeneRestriction(gene);
      break;
    case "Orthologs":
      loadHumanDisease(gene);
      loadCuratedOrthologs(gene);
      loadParalogs(gene);
      loadComparative(gene);
      loadVariation(gene);
      loadOMAResults(gene);
      loadGeneExtras(gene);
      break;
    case "PTMs":
      loadPTMs(gene);
      loadGeneExtras(gene);
      break;
    case "Literature":
      initLiteratureSearch();
      loadGeneResearchers(gene);
      loadCuratedReferences(gene);
      loadPubMedResults(gene);
      loadGeneExtras(gene);
      break;
    case "Structures":
      requestAnimationFrame(() => initStructureViewerLarge(gene.uniprot));
      loadProteinProps(gene);
      loadDomains(gene);
      loadConservation(gene);
      loadPDBResults(gene);
      break;
  }
}

// Swap only the active tab's body — leaves the header (and its structure
// viewer) untouched so it doesn't flicker or re-fetch on every tab click.
function switchTab(tab) {
  const gene = state.activeGene;
  if (!gene) return;
  state.activeTab = tab;
  recordShell.querySelectorAll(".tab").forEach((b) => {
    const isActive = b.dataset.tab === tab;
    b.classList.toggle("active", isActive);
    b.setAttribute("aria-selected", String(isActive));
    b.tabIndex = isActive ? 0 : -1;
  });
  const body = recordShell.querySelector(".record-body");
  if (!body) {
    renderRecord();
    return;
  }
  body.setAttribute("aria-labelledby", `record-tab-${tab}`);
  body.innerHTML = renderTab(gene, tab);
  loadTabData(gene, tab);
}

function findResearchByToken(token) {
  const q = normalize(decodeURIComponent(token || ""));
  return researchResources.find((item) => normalize(item.id) === q || normalize(item.label) === q) || researchResources[0];
}

function setResearchRoute(resource) {
  history.pushState(null, "", `/research/${encodeURIComponent(resource.id)}`);
}

function setTechniqueRoute(technique) {
  history.pushState(null, "", `/research/techniques/${encodeURIComponent(technique.slug)}`);
}

function openResearch(resource, updateRoute = true) {
  hideContentSections();
  state.activeResearch = resource.id;
  renderResearch();
  if (updateRoute) setResearchRoute(resource);
  scrollToEl(document.querySelector("#research"));
}

async function openTechnique(technique, updateRoute = true) {
  if (!technique) {
    openResearch(findResearchByToken("techniques"), updateRoute);
    return;
  }
  hideContentSections();
  state.activeResearch = "techniques";
  renderTechnique(technique);
  if (updateRoute) setTechniqueRoute(technique);
  scrollToEl(document.querySelector("#research"));
  // If the protocol body hasn't been lazy-loaded yet, fetch it and re-render
  // in place once it arrives (the header/links above are already on screen).
  if (!technique.contentHtml && !window.techniqueContent) {
    await ensureTechniqueContent();
    if (state.activeResearch !== "techniques") return; // user navigated away
    const full = findTechniqueByToken(technique.slug);
    if (full && full.contentHtml) renderTechnique(full);
  }
}

function openTool(tool, updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", `/tools/${encodeURIComponent(tool)}`);
  if (!toolsShell) return;
  if (tool === "genome-browser") {
    toolsShell.innerHTML = renderGenomeBrowser();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    requestAnimationFrame(initGenomeBrowser);
  } else if (tool === "blast") {
    toolsShell.innerHTML = renderBlastPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
  } else if (tool === "heatstress") {
    toolsShell.innerHTML = renderHeatStressPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initHeatStressViewer();
  } else if (tool === "spatial") {
    toolsShell.innerHTML = loadingHTML("Loading spatial proteomics…");
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    openSpatialTool();
  } else if (tool === "proteomics") {
    toolsShell.innerHTML = renderProteomicsPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initProteomicsViewer();
  } else if (tool === "downloads") {
    toolsShell.innerHTML = renderDownloadsShell();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    loadDownloads();
  } else if (tool === "enrichment") {
    toolsShell.innerHTML = renderEnrichmentPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initEnrichment();
  } else if (tool === "api") {
    toolsShell.innerHTML = renderAPIPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
  } else if (tool === "lab") {
    toolsShell.innerHTML = renderLabPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initLab();
  } else if (tool === "expression") {
    toolsShell.innerHTML = renderExpressionPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initExpressionCompare();
  } else if (tool === "basket") {
    toolsShell.innerHTML = renderBasketPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initBasket();
  } else if (tool === "convert") {
    toolsShell.innerHTML = renderConvertPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initConvert();
  } else if (tool === "sequence") {
    toolsShell.innerHTML = renderSequenceToolsPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initSequenceTools();
  } else if (tool === "geneset") {
    toolsShell.innerHTML = renderGeneSetPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initGeneSet();
  } else if (tool === "batch") {
    toolsShell.innerHTML = renderBatchPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initBatch();
  } else if (tool === "stats") {
    toolsShell.innerHTML = renderStatsPage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initStats();
  } else if (tool === "ai") {
    toolsShell.innerHTML = renderAnalyzePage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initAnalyze();
  } else if (tool === "curate") {
    toolsShell.innerHTML = renderCuratePage();
    toolsShell.removeAttribute("hidden");
    scrollToY(toolsShell.offsetTop - 60);
    initCurate();
  }
}

// AI analysis assistant — a heavily-gated Claude prompt (see /api/analyze in
// serve.py). The tool prefills a data context from ?gene=<sym> / ?context=<text>
// so gene pages and other tools can hand off. It degrades to a clear "not
// enabled" notice when the server has no ANTHROPIC_API_KEY.
function renderAnalyzePage() {
  const params = new URLSearchParams(location.search);
  const gene = (params.get("gene") || "").trim().slice(0, 40);
  const prefillCtx = (params.get("context") || "").trim().slice(0, 4000);
  const q = escapeHtml((params.get("q") || "").slice(0, 400));
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Analyze</p>
          <h2>Ask AI about Dictyostelium</h2>
          <p>Ask a question about a gene, protein, phenotype, or a result you're
          interpreting. Answers are generated by Google Gemini and grounded in
          <em>Dictyostelium</em> biology.</p>
        </div>
      </header>
      <div class="record-body">
        <p class="notice" style="background:var(--soft,#f1f5f4);border-radius:8px;padding:10px 12px;font-size:0.8125rem;color:var(--ink,#374151)">
          <strong>AI-generated — not curated.</strong> These notes come from a
          language model and may be incomplete or wrong. Verify against the linked
          records and primary literature before relying on them; don't cite them as fact.
          Your question is sent to Google for processing — don't include sensitive
          or unpublished data.
        </p>
        ${gene ? `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:8px 0 0">Context: <strong>${escapeHtml(gene)}</strong></p>` : ""}
        <label for="ai-q" style="display:block;font-weight:600;margin:14px 0 6px;font-size:0.9375rem">Your question</label>
        <textarea id="ai-q" rows="4" maxlength="2000" placeholder="e.g. What is known about the role of this gene in aggregation?"
          style="width:100%;${FIELD};resize:vertical;font-size:0.9375rem">${q}</textarea>
        <input type="hidden" id="ai-ctx" value="${escapeHtml(prefillCtx)}">
        <input type="hidden" id="ai-gene" value="${escapeHtml(gene)}">
        <div style="display:flex;gap:10px;align-items:center;margin-top:10px">
          <button type="button" id="ai-ask">Ask</button>
          <span id="ai-msg" class="muted" style="font-size:0.8125rem"></span>
        </div>
        <div id="ai-out" style="margin-top:16px"></div>
      </div>
    </article>`;
}

function initAnalyze() {
  const btn = document.getElementById("ai-ask");
  const qEl = document.getElementById("ai-q");
  const msg = document.getElementById("ai-msg");
  const out = document.getElementById("ai-out");
  if (!btn || !qEl) return;

  // If the server reports the assistant is off, disable the form up front.
  if (state.aiAssistant === false) {
    // Re-check live in case boot fetch hadn't finished; otherwise show notice.
    fetch("/api/version").then((r) => r.json()).then((m) => {
      state.aiAssistant = !!m.ai_assistant;
      if (!state.aiAssistant) {
        btn.disabled = true;
        qEl.disabled = true;
        msg.textContent = "The AI assistant is not enabled on this server yet.";
      }
    }).catch(() => {});
  }

  const ask = async () => {
    const question = (qEl.value || "").trim();
    if (question.length < 3) { msg.textContent = "Please enter a question."; return; }
    const context = (document.getElementById("ai-ctx").value || "");
    btn.disabled = true;
    msg.textContent = "";
    out.innerHTML = `<p class="notice muted"><span class="spinner" aria-hidden="true"></span>Thinking…</p>`;
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, context })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        out.innerHTML = "";
        msg.textContent = data.error || "The AI assistant is temporarily unavailable.";
        if (data.disabled) { qEl.disabled = true; }
      } else {
        out.innerHTML = `<div class="data-block" style="white-space:pre-wrap;font-size:0.9375rem;line-height:1.6">${escapeHtml(data.answer || "")}</div>
          <p style="font-size:0.72rem;color:var(--muted,#9ca3af);margin-top:8px">Generated by ${escapeHtml(data.model || "Claude")} · AI output, verify before use.</p>`;
      }
    } catch {
      out.innerHTML = "";
      msg.textContent = "Network error — please try again.";
    } finally {
      btn.disabled = false;
    }
  };
  btn.addEventListener("click", ask);
  qEl.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") ask();
  });
}

// Curator-only site stats (unlisted — reachable at /tools/stats). Reads the
// privacy-respecting pageview counter (/api/stats) after a curator sign-in.
function renderStatsPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Curator</p>
          <h2>Site visit stats</h2>
          <p>Privacy-respecting pageview counts — no cookies, IP addresses, or personal data; page/section buckets only. Curator sign-in required.</p>
        </div>
      </header>
      <div class="record-body">
        <div id="stats-auth" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <input id="stats-user" type="text" autocomplete="username" aria-label="Username" placeholder="Username" style="${FIELD};min-width:150px">
          <input id="stats-pw" type="password" autocomplete="current-password" aria-label="Password" placeholder="Password" style="${FIELD};min-width:180px">
          <input id="stats-code" type="text" inputmode="numeric" autocomplete="one-time-code" aria-label="Two-factor code" placeholder="6-digit code" hidden style="${FIELD};min-width:140px">
          <button type="button" id="stats-login">Sign in</button>
          <span id="stats-msg" class="muted" style="font-size:13px"></span>
        </div>
        <p class="muted" style="font-size:12px;margin:-6px 0 12px">Sign in with your curator account. Leave the username blank to use the bootstrap admin password.</p>
        <div id="stats-out"></div>
      </div>
    </article>`;
}

function initStats() {
  const userEl = document.getElementById("stats-user");
  const pw = document.getElementById("stats-pw");
  const codeEl = document.getElementById("stats-code");
  const btn = document.getElementById("stats-login");
  const msg = document.getElementById("stats-msg");
  if (!btn) return;
  const go = async () => {
    const username = (userEl.value || "").trim();
    const password = (pw.value || "").trim();
    const code = ((codeEl && codeEl.value) || "").trim();
    if (!password) { pw.focus(); return; }
    msg.textContent = "Signing in…";
    try {
      const r = await fetch("/api/curator/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, code }),
      });
      if (!r.ok) {
        let e = {};
        try { e = await r.json(); } catch { /* non-JSON error */ }
        if (e.totp_required && codeEl) {
          codeEl.hidden = false;
          codeEl.value = "";
          codeEl.focus();
          msg.textContent = code ? "That code didn't match — try the current one."
                                 : "Enter the 6-digit code from your authenticator app (or a backup code).";
          return;
        }
        msg.textContent = r.status === 429 ? "Too many attempts — wait a few minutes." : "Wrong username or password.";
        return;
      }
      const { token } = await r.json();
      msg.textContent = "";
      document.getElementById("stats-auth").style.display = "none";
      loadStats(token);
    } catch { msg.textContent = "Sign-in failed — try again."; }
  };
  btn.addEventListener("click", go);
  [userEl, pw, codeEl].filter(Boolean).forEach((el) => el.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }));
}

async function loadStats(token) {
  const out = document.getElementById("stats-out");
  if (!out) return;
  out.innerHTML = loadingHTML("Loading stats…");
  try {
    const r = await fetch("/api/stats", { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) { out.innerHTML = `<div class="empty-state">Could not load stats — your session may have expired. Reload and sign in again.</div>`; return; }
    const d = await r.json();
    const rows = Object.entries(d.counts || {});
    const total = d.total || 0;
    const max = rows.length ? rows[0][1] : 1;
    const since = d.since ? new Date(d.since).toLocaleDateString() : "—";
    const today = d.today || 0;
    // Last 14 calendar days (fill gaps with 0 so quiet days show as quiet).
    const days = d.days || {};
    const recent = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(now.getTime() - i * 86400000);
      const key = dt.toISOString().slice(0, 10);
      recent.push([key, days[key] || 0]);
    }
    const dMax = Math.max(1, ...recent.map(([, n]) => n));
    const refs = Object.entries(d.referrers || {});
    const rMax = refs.length ? Math.max(...refs.map(([, n]) => n)) : 1;
    // Reusable label/value/bar table.
    const barTable = (hdr, entries, mx, empty, mono) => `
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:14px">
        <thead><tr>
          <th style="text-align:left;padding:6px 8px">${hdr}</th>
          <th style="text-align:right;padding:6px 8px">Views</th>
          <th style="width:40%"></th>
        </tr></thead>
        <tbody>
        ${entries.length ? entries.map(([k, n]) => `
          <tr style="border-top:1px solid var(--line)">
            <td style="padding:6px 8px${mono ? ";font-family:ui-monospace,monospace" : ""}">${escapeHtml(k)}</td>
            <td style="padding:6px 8px;text-align:right">${n.toLocaleString()}</td>
            <td style="padding:6px 8px"><div style="height:8px;border-radius:4px;background:var(--teal);width:${Math.max(n ? 2 : 0, Math.round((n / mx) * 100))}%"></div></td>
          </tr>`).join("") : `<tr><td colspan="3" style="padding:12px">${empty}</td></tr>`}
        </tbody>
      </table></div>`;
    out.innerHTML = `
      <div style="display:flex;gap:18px;flex-wrap:wrap;margin:0 0 14px">
        <div><div style="font-size:26px;font-weight:700;line-height:1">${today.toLocaleString()}</div><div class="muted" style="font-size:12px">views today</div></div>
        <div><div style="font-size:26px;font-weight:700;line-height:1">${total.toLocaleString()}</div><div class="muted" style="font-size:12px">total since ${escapeHtml(since)}</div></div>
      </div>
      <p class="muted" style="font-size:12px;margin:0 0 14px">Updated ${d.updated ? escapeHtml(new Date(d.updated).toLocaleString()) : "—"} · times are UTC-based day buckets</p>
      <h3 style="margin:14px 0 6px;font-size:15px">Last 14 days</h3>
      ${barTable("Day", recent, dMax, "No views yet.", true)}
      <h3 style="margin:18px 0 6px;font-size:15px">Where views come from</h3>
      <p class="muted" style="font-size:12px;margin:0 0 6px">Traffic source per visit, from the referring site — no cookies or IPs. “Direct / email” = opened straight from a bookmark, typed URL, or an email/app that sends no referrer.</p>
      ${barTable("Source", refs, rMax, "No referrer data yet.", false)}
      <h3 style="margin:18px 0 6px;font-size:15px">By page</h3>
      ${barTable("Page", rows, max, "No views recorded yet.", true)}`;
  } catch { out.innerHTML = `<div class="empty-state">Could not load stats.</div>`; }
}

// --- Curator dashboard (unlisted, /tools/curate) ---------------------------
// The canonical curation path for the single-curator workflow: sign in, edit a
// gene's summary/note/PMIDs directly (source of truth is the corpus file), and
// review community submissions. Edits save to THIS instance's corpus and are
// read live; publishing to production is a commit + deploy (see docs/CURATION.md).
let curatorToken = null;
let curatorAdmin = false;
let curatorName = "";
let paperDraftFilter = "all";   // paper-curation bucket filter: all | new | out_for_curation

// Called by the fetch shim on any 401 from /api/curator/. The token the page is
// holding is dead (server restart or the 8-hour TTL), so drop back to the
// sign-in bar and say so, instead of leaving a dashboard where nothing works.
function curatorSessionExpired() {
  if (!curatorToken) return;            // already signed out; don't re-announce
  curatorToken = null; curatorAdmin = false; curatorName = "";
  const auth = document.getElementById("cur-auth");
  const work = document.getElementById("cur-work");
  if (!auth || !work) return;           // not on the curator page right now
  work.setAttribute("hidden", "");
  auth.style.display = "flex";
  const msg = document.getElementById("cur-msg");
  if (msg) msg.textContent = "Your session ended (the server restarted, or it " +
    "timed out after 8 hours). Sign in again to pick up where you left off.";
  const pw = document.getElementById("cur-pw");
  if (pw) { pw.value = ""; pw.focus(); }
}

function renderCuratePage() {
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Curator</p>
        <h2>Curate gene summaries</h2>
        <p>Edit a gene's curated summary, note, and reference PMIDs directly, and
        review community submissions. Curator sign-in required. <strong>Edits go
        live on the site immediately</strong> — no deploy or terminal needed. Every
        change is backed up and logged; grab a snapshot anytime with Download backup.</p>
      </div></header>
      <div class="record-body">
        <div id="cur-auth" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:12px">
          <input id="cur-user" type="text" autocomplete="username" aria-label="Username" placeholder="Username" style="${FIELD};min-width:180px">
          <input id="cur-pw" type="password" autocomplete="current-password" aria-label="Password" placeholder="Password" style="${FIELD};min-width:180px">
          <input id="cur-code" type="text" inputmode="numeric" autocomplete="one-time-code" aria-label="Two-factor code" placeholder="6-digit code" hidden style="${FIELD};min-width:140px">
          <button type="button" id="cur-login">Sign in</button>
          <span id="cur-msg" class="muted" style="font-size:13px"></span>
        </div>
        <div id="cur-work" hidden>
          <p style="margin:0 0 12px;display:flex;gap:14px;flex-wrap:wrap;align-items:baseline">
            <span class="muted" style="font-size:13px">Signed in as <strong id="cur-whoami" style="color:var(--ink)"></strong></span>
            <a id="cur-backup" class="text-link" href="#" style="font-size:13px">⬇ Download backup</a>
            <a id="cur-logout" class="text-link" href="#" style="font-size:13px">Sign out</a></p>
          <details class="lit-section" open>
            <summary>Edit a gene <span class="lit-sub">— summary, GO, phenotypes, names</span></summary>
            <div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
            <input id="cur-gene" type="text" placeholder="Gene symbol or DDB_G… (e.g. mhcA)" style="${FIELD};min-width:260px">
            <button type="button" id="cur-load">Load</button>
            <span id="cur-load-msg" class="muted" style="font-size:13px"></span>
          </div>
          <div id="cur-editor" hidden>
            <div class="kv" style="font-size:13px;margin-bottom:8px">
              <span>Gene</span><strong id="cur-e-gene"></strong>
              <span>Last curated</span><strong id="cur-e-date"></strong>
            </div>
            <label style="font-weight:600;font-size:14px;display:block;margin:8px 0 4px">Summary
              <span class="muted" style="font-weight:400">— dictyBase markup ok: <code>[/gene/DDB_G… sym]</code>, <code>''italics''</code>, PubMed links</span></label>
            <textarea id="cur-summary" rows="8" style="width:100%;${FIELD};resize:vertical;font-size:14px;line-height:1.55"></textarea>
            <label style="font-weight:600;font-size:14px;display:block;margin:10px 0 4px">Curator note <span class="muted" style="font-weight:400">(optional)</span></label>
            <input id="cur-note" type="text" style="width:100%;${FIELD}">
            <label style="font-weight:600;font-size:14px;display:block;margin:10px 0 4px">Reference PMIDs <span class="muted" style="font-weight:400">(optional, comma-separated)</span></label>
            <input id="cur-pmids" type="text" placeholder="12345678, 23456789" style="width:100%;${FIELD}">
            <div style="display:flex;gap:10px;align-items:center;margin-top:12px">
              <button type="button" id="cur-save">Save curation</button>
              <span id="cur-save-msg" class="muted" style="font-size:13px"></span>
            </div>

            <div style="margin-top:18px;border-top:1px solid var(--line,#e5e9ee);padding-top:14px">
              <datalist id="go-ev-list"><option value="IDA"><option value="IMP"><option value="IPI"><option value="IGI"><option value="IEP"><option value="EXP"><option value="IC"><option value="TAS"><option value="NAS"><option value="ISS"><option value="ISO"><option value="IBA"></datalist>
              <datalist id="go-qual-list"><option value="enables"><option value="involved_in"><option value="located_in"><option value="part_of"><option value="acts_upstream_of_or_within"><option value="contributes_to"><option value="NOT|enables"></datalist>

              <h4 style="margin:0 0 4px">GO annotations <span class="muted" style="font-weight:400">— evidence code + PMID required; shows on the record as expert-curated</span></h4>
              <div id="cur-go-list" style="font-size:13px;margin-bottom:6px"></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                <select id="cur-go-aspect" style="${FIELD}" aria-label="GO aspect">
                  <option value="F">Function (F)</option><option value="P">Process (P)</option><option value="C">Component (C)</option>
                </select>
                <input id="cur-go-id" placeholder="GO:0006936" style="${FIELD};width:120px" aria-label="GO id">
                <input id="cur-go-ev" list="go-ev-list" placeholder="IMP" style="${FIELD};width:80px" aria-label="Evidence code">
                <input id="cur-go-qual" list="go-qual-list" placeholder="qualifier (optional)" style="${FIELD};width:150px" aria-label="Qualifier">
                <input id="cur-go-pmid" placeholder="PMID" style="${FIELD};width:110px" aria-label="PMID">
                <button type="button" id="cur-go-add">Add GO</button>
                <span id="cur-go-msg" class="muted" style="font-size:13px"></span>
              </div>

              <h4 style="margin:16px 0 4px">Phenotypes <span class="muted" style="font-weight:400">— term + PMID required</span></h4>
              <div id="cur-pheno-list" style="font-size:13px;margin-bottom:6px"></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                <input id="cur-pheno-term" placeholder="phenotype term" style="${FIELD};min-width:220px" aria-label="Phenotype term">
                <input id="cur-pheno-cond" placeholder="conditions (optional)" style="${FIELD};min-width:160px" aria-label="Conditions">
                <input id="cur-pheno-pmid" placeholder="PMID" style="${FIELD};width:110px" aria-label="PMID">
                <label style="display:flex;gap:5px;align-items:center;font-size:13px;white-space:nowrap" title="Tested and found unchanged. Listed under Negative findings on the gene page, not as a phenotype."><input type="checkbox" id="cur-pheno-neg"> negative (no change)</label>
                <button type="button" id="cur-pheno-add">Add phenotype</button>
                <span id="cur-pheno-msg" class="muted" style="font-size:13px"></span>
              </div>

              <h4 style="margin:16px 0 4px">Nomenclature <span class="muted" style="font-weight:400">— dictyBase is the naming authority</span></h4>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                <input id="cur-symbol" placeholder="symbol (e.g. mhcA)" style="${FIELD};width:150px" aria-label="Gene symbol">
                <input id="cur-synonyms" placeholder="synonyms, comma-separated" style="${FIELD};min-width:260px" aria-label="Synonyms">
                <button type="button" id="cur-nom-save">Save names</button>
                <span id="cur-nom-msg" class="muted" style="font-size:13px"></span>
              </div>
            </div>
          </div>


            </div>
          </details>
          <details class="lit-section">
            <summary>Paper curation drafts <span class="lit-sub">— AI-seeded from recent papers; review before any email is sent</span></summary>
            <div>
          <div id="cur-papers-section">            <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap">
              <button type="button" id="cur-papers-refresh">Fetch new papers</button>
              <span class="muted" style="font-size:12px">or draft a specific paper:</span>
              <input type="text" id="cur-papers-pmid" inputmode="numeric" placeholder="PMID" aria-label="PubMed ID" style="${FIELD};width:130px">
              <button type="button" id="cur-papers-draft">Draft PMID</button>
              <span id="cur-papers-msg" class="muted" style="font-size:13px"></span>
            </div>
            <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap">
              <span class="muted" style="font-size:12px">Whole-paper curation in Claude Code:</span>
              <button type="button" id="cur-papers-export">⬇ Export batch</button>
              <button type="button" id="cur-papers-import">⬆ Import results</button>
              <input type="file" id="cur-papers-import-file" accept=".json,application/json" hidden>
              <span id="cur-papers-io-msg" class="muted" style="font-size:12px"></span>
            </div>
            <div id="cur-papers-list"><p class="notice muted" style="font-size:13px">Sign in to load recent papers.</p></div>
            <p class="muted" style="font-size:11px;margin:2px 0 0">No email is ever sent automatically. Each draft includes a ready-to-send invitation you copy and send yourself, then mark as sent.</p>
          </div>

            </div>
          </details>
          <details class="lit-section">
            <summary>Community submissions</summary>
            <div>
          <div id="cur-queue"><p class="notice muted"><span class="spinner" aria-hidden="true"></span>Loading…</p></div>
            </div>
          </details>
          <details class="lit-section">
            <summary>Curation reports <span class="lit-sub">— GAF download, to-do list</span></summary>
            <div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
            <button type="button" id="cur-gaf">Download GAF (curated GO)</button>
            <button type="button" id="cur-todo-btn">Curation to-do</button>
            <span id="cur-report-msg" class="muted" style="font-size:13px"></span>
          </div>
          <div id="cur-todo" style="font-size:13px"></div>


            </div>
          </details>
          <details class="lit-section">
            <summary>Strains &amp; plasmids <span class="lit-sub">— Dicty Stock Center catalog</span></summary>
            <div>
          <p class="muted" style="font-size:13px;margin:-4px 0 8px">Add or update a Dicty Stock Center catalog entry. Edits go live immediately — no deploy needed.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
            <select id="stk-type" style="${FIELD}" aria-label="Type">
              <option value="strain">Strain</option>
              <option value="plasmid">Plasmid</option>
            </select>
            <input id="stk-q" type="text" placeholder="Search by name, or paste a DBS…/DBP… id" style="${FIELD};min-width:280px">
            <button type="button" id="stk-find">Find</button>
            <button type="button" id="stk-new">+ Add new</button>
            <span id="stk-msg" class="muted" style="font-size:13px"></span>
          </div>
          <div id="stk-matches" style="margin-bottom:8px"></div>
          <div id="stk-form" hidden>
            <div class="kv" style="font-size:13px;margin-bottom:8px"><span>Editing</span><strong id="stk-editing"></strong></div>
            <label style="font-weight:600;font-size:14px;display:block;margin:6px 0 4px">ID <span class="muted" style="font-weight:400">(DBS… strain / DBP… plasmid — required)</span></label>
            <input id="stk-id" type="text" style="width:100%;${FIELD}">
            <label style="font-weight:600;font-size:14px;display:block;margin:10px 0 4px">Name / label</label>
            <input id="stk-name" type="text" style="width:100%;${FIELD}">
            <label style="display:flex;gap:8px;align-items:center;margin:12px 0;font-size:14px;font-weight:600"><input type="checkbox" id="stk-instock"> In stock</label>
            <div class="stk-strain-only">
              <label style="font-weight:600;font-size:14px;display:block;margin:6px 0 4px">Summary</label>
              <textarea id="stk-summary" rows="3" style="width:100%;${FIELD};resize:vertical"></textarea>
              <label style="font-weight:600;font-size:14px;display:block;margin:10px 0 4px">Genotype</label>
              <input id="stk-genotype" type="text" style="width:100%;${FIELD}">
              <label style="font-weight:600;font-size:14px;display:block;margin:10px 0 4px">Phenotype</label>
              <input id="stk-phenotype" type="text" style="width:100%;${FIELD}">
              <label style="font-weight:600;font-size:14px;display:block;margin:10px 0 4px">Also known as <span class="muted" style="font-weight:400">(comma-separated)</span></label>
              <input id="stk-names" type="text" style="width:100%;${FIELD}">
            </div>
            <div class="stk-plasmid-only">
              <label style="font-weight:600;font-size:14px;display:block;margin:6px 0 4px">Description</label>
              <textarea id="stk-description" rows="3" style="width:100%;${FIELD};resize:vertical"></textarea>
              <label style="font-weight:600;font-size:14px;display:block;margin:10px 0 4px">Depositor</label>
              <input id="stk-depositor" type="text" style="width:100%;${FIELD}">
              <label style="font-weight:600;font-size:14px;display:block;margin:10px 0 4px">GenBank accession</label>
              <input id="stk-genbank" type="text" style="width:100%;${FIELD}">
            </div>
            <div style="display:flex;gap:10px;align-items:center;margin-top:12px">
              <button type="button" id="stk-save">Save</button>
              <button type="button" id="stk-delete" style="background:#fff;color:#b91c1c;border:1px solid #e5b4b4">Delete</button>
              <span id="stk-save-msg" class="muted" style="font-size:13px"></span>
            </div>
          </div>


            </div>
          </details>
          <details class="lit-section">
            <summary>Account &amp; security <span class="lit-sub">— two-factor, curator accounts</span></summary>
            <div>
          <h4 style="margin:10px 0 4px">Two-factor authentication</h4>
          <div id="cur-2fa" style="margin-bottom:6px"><p class="notice muted" style="font-size:13px">Loading…</p></div>
          <div id="cur-accounts-section" hidden>
            <h4 style="margin:10px 0 4px">Curators <span class="muted" style="font-weight:400;font-size:12px">(admin)</span></h4>
            <div id="cur-accounts-list" style="margin-bottom:8px"><p class="notice muted" style="font-size:13px">Loading…</p></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <input id="acct-user" type="text" placeholder="username" style="${FIELD};min-width:130px">
              <input id="acct-name" type="text" placeholder="Full name" style="${FIELD};min-width:150px">
              <input id="acct-pw" type="password" placeholder="password" style="${FIELD};min-width:130px">
              <label style="display:flex;gap:5px;align-items:center;font-size:13px"><input type="checkbox" id="acct-admin"> admin</label>
              <button type="button" id="acct-add">Add / update</button>
              <span id="acct-msg" class="muted" style="font-size:13px"></span>
            </div>
          </div>

            </div>
          </details>

        </div>
      </div>
    </article>`;
}

function initCurate() {
  const loginBtn = document.getElementById("cur-login");
  if (!loginBtn) return;
  const userEl = document.getElementById("cur-user");
  const pw = document.getElementById("cur-pw");
  const msg = document.getElementById("cur-msg");
  const showWork = () => {
    document.getElementById("cur-auth").style.display = "none";
    document.getElementById("cur-work").removeAttribute("hidden");
    const who = document.getElementById("cur-whoami");
    if (who) who.textContent = curatorName + (curatorAdmin ? " · admin" : "");
    const acctSec = document.getElementById("cur-accounts-section");
    if (acctSec) { acctSec.hidden = !curatorAdmin; if (curatorAdmin) loadAccounts(); }
    load2FA();
    loadCurQueue();
    loadPaperDrafts();
  };
  const refreshBtn = document.getElementById("cur-papers-refresh");
  if (refreshBtn) refreshBtn.addEventListener("click", () => refreshPaperDrafts());
  const draftBtn = document.getElementById("cur-papers-draft");
  const pmidEl = document.getElementById("cur-papers-pmid");
  if (draftBtn) draftBtn.addEventListener("click", () => draftPaperByPmid());
  if (pmidEl) pmidEl.addEventListener("keydown", (e) => { if (e.key === "Enter") draftPaperByPmid(); });
  const exportBtn = document.getElementById("cur-papers-export");
  if (exportBtn) exportBtn.addEventListener("click", () => exportPaperBatch());
  const importBtn = document.getElementById("cur-papers-import");
  const importFile = document.getElementById("cur-papers-import-file");
  if (importBtn && importFile) {
    importBtn.addEventListener("click", () => importFile.click());
    importFile.addEventListener("change", () => importPaperResults(importFile));
  }
  const codeEl = document.getElementById("cur-code");
  const login = async () => {
    const username = (userEl.value || "").trim();
    const password = (pw.value || "").trim();
    const code = ((codeEl && codeEl.value) || "").trim();
    if (!password) { pw.focus(); return; }
    msg.textContent = "Signing in…";
    try {
      const r = await fetch("/api/curator/login", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password, code }) });
      if (!r.ok) {
        let e = {};
        try { e = await r.json(); } catch { /* non-JSON error */ }
        if (e.totp_required && codeEl) {
          // Password was right — this account has two-factor enrolled.
          codeEl.hidden = false;
          codeEl.value = "";
          codeEl.focus();
          msg.textContent = code ? "That code didn't match — try the current one."
                                 : "Enter the 6-digit code from your authenticator app (or a backup code).";
          return;
        }
        msg.textContent = r.status === 429 ? "Too many attempts — wait a few minutes." : "Wrong username or password.";
        return;
      }
      const d = await r.json();
      curatorToken = d.token; curatorName = d.name || username || "Curator"; curatorAdmin = !!d.admin;
      msg.textContent = "";
      showWork();
    } catch { msg.textContent = "Sign-in failed — try again."; }
  };
  loginBtn.addEventListener("click", login);
  [userEl, pw, codeEl].filter(Boolean).forEach((el) => el.addEventListener("keydown", (e) => { if (e.key === "Enter") login(); }));
  if (curatorToken) showWork();   // already signed in this session

  const logout = document.getElementById("cur-logout");
  if (logout) logout.addEventListener("click", (e) => {
    e.preventDefault();
    fetch("/api/curator/logout", { method: "POST", headers: { Authorization: `Bearer ${curatorToken}` } }).catch(() => {});
    curatorToken = null; curatorAdmin = false; curatorName = "";
    openTool("curate", false);   // re-render back to the login screen
  });

  // Download a backup snapshot (auth'd fetch → blob → save).
  const backupLink = document.getElementById("cur-backup");
  if (backupLink) backupLink.addEventListener("click", async (e) => {
    e.preventDefault();
    try {
      const r = await fetch("/api/curator/backup", { headers: { Authorization: `Bearer ${curatorToken}` } });
      if (!r.ok) { alert("Backup failed — your session may have expired."); return; }
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url; a.download = "dicty-curation-backup.json";
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch { alert("Backup failed."); }
  });

  // --- Curator accounts (admin only) ---
  const acctAdd = document.getElementById("acct-add");
  if (acctAdd) acctAdd.addEventListener("click", async () => {
    const am = document.getElementById("acct-msg");
    const username = document.getElementById("acct-user").value.trim().toLowerCase();
    const name = document.getElementById("acct-name").value.trim();
    const password = document.getElementById("acct-pw").value;
    const admin = document.getElementById("acct-admin").checked;
    if (!username || !name) { am.textContent = "Username and name required."; return; }
    am.textContent = "Saving…";
    try {
      const r = await fetch("/api/curator/accounts", { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
        body: JSON.stringify({ username, name, password, admin }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { am.textContent = d.error || "Save failed."; return; }
      am.textContent = `Saved ✓`;
      document.getElementById("acct-user").value = ""; document.getElementById("acct-name").value = "";
      document.getElementById("acct-pw").value = ""; document.getElementById("acct-admin").checked = false;
      loadAccounts();
    } catch { am.textContent = "Save failed."; }
  });
  const acctList = document.getElementById("cur-accounts-list");
  if (acctList) acctList.addEventListener("click", async (e) => {
    const b = e.target.closest(".acct-del");
    if (!b) return;
    if (!confirm(`Remove curator "${b.dataset.user}"?`)) return;
    try {
      const r = await fetch("/api/curator/accounts/delete", { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
        body: JSON.stringify({ username: b.dataset.user }) });
      if (r.ok) loadAccounts();
      else { const d = await r.json().catch(() => ({})); alert(d.error || "Delete failed"); }
    } catch { /* ignore */ }
  });

  // --- Edit a gene ---
  const geneEl = document.getElementById("cur-gene");
  const loadMsg = document.getElementById("cur-load-msg");
  const editor = document.getElementById("cur-editor");
  const resolveDdb = (tok) => {
    tok = (tok || "").trim();
    if (/^DDB_G/i.test(tok)) return tok.replace(/^ddb_g/i, "DDB_G");
    const n = normalize(tok);
    const g = geneIndex.find((x) => normalize(x.symbol) === n || normalize(x.id) === n);
    return g ? g.id : "";
  };
  const load = async () => {
    const ddb = resolveDdb(geneEl.value);
    if (!ddb) { loadMsg.textContent = "Gene not found — enter a symbol or DDB_G id."; editor.setAttribute("hidden", ""); return; }
    loadMsg.textContent = "Loading…";
    try {
      const r = await fetch(`/api/curator/entry?ddb=${encodeURIComponent(ddb)}`, { headers: { Authorization: `Bearer ${curatorToken}` } });
      if (!r.ok) { loadMsg.textContent = r.status === 401 ? "Session expired — reload and sign in again." : "Load failed."; return; }
      const d = await r.json();
      loadMsg.textContent = "";
      const typed = geneEl.value.trim();
      document.getElementById("cur-e-gene").textContent = ddb + (typed && !/^DDB_G/i.test(typed) ? ` (${typed})` : "");
      document.getElementById("cur-e-date").textContent = d.curator_date || "never";
      document.getElementById("cur-summary").value = d.summary || "";
      document.getElementById("cur-note").value = d.note || "";
      document.getElementById("cur-pmids").value = d.pmids || "";
      editor.dataset.ddb = ddb;
      editor.removeAttribute("hidden");
      loadGeneCuration(ddb);
    } catch { loadMsg.textContent = "Load failed."; }
  };
  document.getElementById("cur-load").addEventListener("click", load);
  geneEl.addEventListener("keydown", (e) => { if (e.key === "Enter") load(); });

  document.getElementById("cur-save").addEventListener("click", async () => {
    const saveMsg = document.getElementById("cur-save-msg");
    const ddb = editor.dataset.ddb;
    const summary = document.getElementById("cur-summary").value.trim();
    if (summary.length < 2) { saveMsg.textContent = "Summary is empty."; return; }
    saveMsg.textContent = "Saving…";
    try {
      const r = await fetch("/api/curator/edit", { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
        body: JSON.stringify({ ddb, summary,
          note: document.getElementById("cur-note").value.trim(),
          pmids: document.getElementById("cur-pmids").value.trim() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { saveMsg.textContent = d.error || "Save failed."; return; }
      saveMsg.textContent = `Saved ✓ (${d.curator_date}) — live on the site now.`;
      document.getElementById("cur-e-date").textContent = d.curator_date;
    } catch { saveMsg.textContent = "Save failed — the previous version is intact."; }
  });

  // --- Structured curation: GO, phenotypes, nomenclature ---
  const goList = document.getElementById("cur-go-list");
  const phenoList = document.getElementById("cur-pheno-list");
  const delBtn = 'style="border:0;background:none;color:var(--red,#c0392b);cursor:pointer;font-size:12px;padding:0 4px"';
  async function curatorPost(path, body) {
    try {
      const r = await fetch(path, { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
        body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      return { ok: r.ok, d };
    } catch { return { ok: false, d: { error: "Network error." } }; }
  }
  function renderGoList(go) {
    const rows = [];
    for (const a of ["F", "P", "C"]) for (const e of (go[a] || [])) {
      rows.push(`<div style="display:flex;gap:8px;align-items:center;padding:2px 0">
        <code>${escapeHtml(e[0])}</code>
        <span class="muted">${a} · ${escapeHtml(e[1] || "")} · ${escapeHtml(e[2] || "")} · ${escapeHtml(e[3] || "")}</span>
        <button type="button" class="cur-go-del" data-aspect="${a}" data-go="${escapeHtml(e[0])}" ${delBtn}>delete</button></div>`);
    }
    goList.innerHTML = rows.length ? rows.join("") : `<span class="muted">No curated GO annotations yet.</span>`;
  }
  function renderPhenoList(rows) {
    phenoList.innerHTML = (rows && rows.length) ? rows.map((r) =>
      `<div style="display:flex;gap:8px;align-items:center;padding:2px 0">
        <span>${escapeHtml(r[0] || "")}${r[4] ? ` <span style="font-size:11px;color:#6b7280;border:1px solid #d7dee0;border-radius:3px;padding:0 4px">no change</span>` : ""}</span>
        <span class="muted">${escapeHtml(r[1] || "")}${r[2] ? ` · PMID ${escapeHtml(String(r[2]))}` : ""}</span>
        <button type="button" class="cur-pheno-del" data-term="${escapeHtml(r[0] || "")}" data-pmid="${escapeHtml(String(r[2] || ""))}" ${delBtn}>delete</button></div>`).join("")
      : `<span class="muted">No curated phenotypes yet.</span>`;
  }
  async function loadGeneCuration(ddb) {
    try {
      const d = await (await fetch(`/api/gene-curation?ddb=${encodeURIComponent(ddb)}`)).json();
      renderGoList(d.curated_go || { F: [], P: [], C: [] });
      renderPhenoList(d.curated_phenotypes || []);
      document.getElementById("cur-symbol").value = d.symbol || "";
      document.getElementById("cur-synonyms").value = (d.synonyms || []).join(", ");
    } catch { /* leave panels as-is */ }
  }

  document.getElementById("cur-go-add").addEventListener("click", async () => {
    const msg = document.getElementById("cur-go-msg");
    const ddb = editor.dataset.ddb;
    msg.textContent = "Saving…";
    const { ok, d } = await curatorPost("/api/curator/go", {
      ddb, action: "add", aspect: document.getElementById("cur-go-aspect").value,
      go_id: document.getElementById("cur-go-id").value.trim(),
      evidence: document.getElementById("cur-go-ev").value.trim(),
      qualifier: document.getElementById("cur-go-qual").value.trim(),
      pmid: document.getElementById("cur-go-pmid").value.trim() });
    if (!ok) { msg.textContent = d.error || "Failed."; return; }
    msg.textContent = "Added ✓";
    renderGoList(d.curated_go);
    ["cur-go-id", "cur-go-pmid"].forEach((id) => document.getElementById(id).value = "");
  });
  goList.addEventListener("click", async (e) => {
    const b = e.target.closest(".cur-go-del"); if (!b) return;
    const { ok, d } = await curatorPost("/api/curator/go", {
      ddb: editor.dataset.ddb, action: "delete", aspect: b.dataset.aspect, go_id: b.dataset.go });
    if (ok) renderGoList(d.curated_go);
  });

  document.getElementById("cur-pheno-add").addEventListener("click", async () => {
    const msg = document.getElementById("cur-pheno-msg");
    msg.textContent = "Saving…";
    const { ok, d } = await curatorPost("/api/curator/phenotype", {
      ddb: editor.dataset.ddb, action: "add",
      term: document.getElementById("cur-pheno-term").value.trim(),
      conditions: document.getElementById("cur-pheno-cond").value.trim(),
      pmid: document.getElementById("cur-pheno-pmid").value.trim(),
      negative: document.getElementById("cur-pheno-neg").checked });
    if (!ok) { msg.textContent = d.error || "Failed."; return; }
    msg.textContent = "Added ✓";
    renderPhenoList(d.curated_phenotypes);
    ["cur-pheno-term", "cur-pheno-cond", "cur-pheno-pmid"].forEach((id) => document.getElementById(id).value = "");
    document.getElementById("cur-pheno-neg").checked = false;
  });
  phenoList.addEventListener("click", async (e) => {
    const b = e.target.closest(".cur-pheno-del"); if (!b) return;
    const { ok, d } = await curatorPost("/api/curator/phenotype", {
      ddb: editor.dataset.ddb, action: "delete", term: b.dataset.term, pmid: b.dataset.pmid });
    if (ok) renderPhenoList(d.curated_phenotypes);
  });

  document.getElementById("cur-nom-save").addEventListener("click", async () => {
    const msg = document.getElementById("cur-nom-msg");
    msg.textContent = "Saving…";
    const { ok, d } = await curatorPost("/api/curator/nomenclature", {
      ddb: editor.dataset.ddb,
      symbol: document.getElementById("cur-symbol").value.trim(),
      synonyms: document.getElementById("cur-synonyms").value });
    msg.textContent = ok ? "Saved ✓ — live on the record." : (d.error || "Failed.");
  });

  // --- Curation reports: GAF export + to-do queue ---
  document.getElementById("cur-gaf").addEventListener("click", async () => {
    const msg = document.getElementById("cur-report-msg");
    msg.textContent = "Building GAF…";
    try {
      const r = await fetch("/api/curator/gaf", { headers: { Authorization: `Bearer ${curatorToken}` } });
      if (!r.ok) { msg.textContent = "Failed."; return; }
      const n = r.headers.get("X-Annotation-Count") || "?";
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "dictybase_curated.gaf"; a.click();
      URL.revokeObjectURL(url);
      msg.textContent = `Downloaded ${n} curated GO annotation${n === "1" ? "" : "s"}.`;
    } catch { msg.textContent = "Failed."; }
  });
  let curTodoByDdb = {};
  document.getElementById("cur-todo-btn").addEventListener("click", async () => {
    const box = document.getElementById("cur-todo");
    box.innerHTML = `<span class="muted">Loading…</span>`;
    try {
      const d = await (await fetch("/api/curator/todo", { headers: { Authorization: `Bearer ${curatorToken}` } })).json();
      curTodoByDdb = {};
      (d.top || []).forEach((r) => { curTodoByDdb[r.ddb] = r; });
      const rows = (d.top || []).map((r) =>
        `<tr><td style="padding:2px 10px 2px 0"><button type="button" class="cur-todo-pick" data-sym="${escapeHtml(r.symbol)}" data-ddb="${escapeHtml(r.ddb)}" title="Open its ${r.papers} papers in PubMed and load it for curation" style="border:0;background:none;color:var(--teal-dark,#1f6f5c);cursor:pointer;padding:0">${escapeHtml(r.symbol)}</button></td><td class="muted" style="padding:2px 0">${r.papers} paper${r.papers === 1 ? "" : "s"}</td></tr>`).join("");
      box.innerHTML = `<p class="muted" style="margin:6px 0">${d.counts.uncurated_with_papers.toLocaleString()} genes have papers but no curated summary (${d.counts.uncurated_total.toLocaleString()} uncurated total). Highest-cited first — click a gene to open its papers in PubMed and load it for curation:</p>
        <table style="border-collapse:collapse"><tbody>${rows}</tbody></table>`;
    } catch { box.innerHTML = `<span class="muted">Failed to load.</span>`; }
  });
  document.getElementById("cur-todo").addEventListener("click", (e) => {
    const b = e.target.closest(".cur-todo-pick"); if (!b) return;
    // Open the gene's papers in PubMed (the exact set counted in the to-do).
    const r = curTodoByDdb[b.dataset.ddb];
    const pmids = (r && r.pmids) || [];
    if (pmids.length) {
      const term = pmids.slice(0, 100).join(" ");
      window.open(`https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(term)}`, "_blank", "noopener");
    }
    // ...and load it into the editor so it's ready to curate.
    geneEl.value = b.dataset.sym; load();
    editor.scrollIntoView({ behavior: "smooth" });
  });

  // --- Community submission review (approve/reject) ---
  document.getElementById("cur-queue").addEventListener("click", async (e) => {
    const btn = e.target.closest(".cur-approve, .cur-reject");
    if (!btn) return;
    const approve = btn.classList.contains("cur-approve");
    if (!approve && !confirm("Reject this submission?")) return;
    btn.disabled = true;
    try {
      const r = await fetch(approve ? "/api/curator/approve" : "/api/curator/reject", { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
        body: JSON.stringify({ id: btn.dataset.cid }) });
      if (r.ok) loadCurQueue();
      else { const d = await r.json().catch(() => ({})); alert(d.error || "Action failed"); btn.disabled = false; }
    } catch { btn.disabled = false; }
  });

  initStockCurate();
}

// Stock Center curation (strains + plasmids) — the section inside /tools/curate.
function initStockCurate() {
  const typeSel = document.getElementById("stk-type");
  if (!typeSel) return;
  const q = document.getElementById("stk-q");
  const msg = document.getElementById("stk-msg");
  const matchesEl = document.getElementById("stk-matches");
  const form = document.getElementById("stk-form");
  const saveMsg = document.getElementById("stk-save-msg");
  const $ = (id) => document.getElementById(id);
  const isStrain = () => typeSel.value === "strain";

  // Show only the fields for the current type.
  const applyType = () => {
    const strain = isStrain();
    form.querySelectorAll(".stk-strain-only").forEach((el) => el.style.display = strain ? "" : "none");
    form.querySelectorAll(".stk-plasmid-only").forEach((el) => el.style.display = strain ? "none" : "");
    q.placeholder = strain ? "Search by name, or paste a DBS… id" : "Search by name, or paste a DBP… id";
  };
  typeSel.addEventListener("change", () => { applyType(); form.setAttribute("hidden", ""); matchesEl.innerHTML = ""; });
  applyType();

  const fill = (e) => {
    $("stk-id").value = e.id || "";
    $("stk-name").value = e.label || e.name || "";
    $("stk-instock").checked = !!e.in_stock;
    $("stk-summary").value = e.summary || "";
    $("stk-genotype").value = e.genotype || "";
    $("stk-phenotype").value = e.phenotype || "";
    $("stk-names").value = Array.isArray(e.names) ? e.names.join(", ") : "";
    $("stk-description").value = e.description || "";
    $("stk-depositor").value = e.depositor || "";
    $("stk-genbank").value = e.genbank || "";
  };
  const openForm = (e, label) => {
    fill(e || {});
    $("stk-editing").textContent = label;
    saveMsg.textContent = "";
    matchesEl.innerHTML = "";
    form.removeAttribute("hidden");
  };
  const loadById = async (id) => {
    msg.textContent = "Loading…";
    try {
      const r = await fetch(`/api/curator/stock-entry?type=${typeSel.value}&id=${encodeURIComponent(id)}`,
        { headers: { Authorization: `Bearer ${curatorToken}` } });
      if (!r.ok) { msg.textContent = r.status === 401 ? "Session expired — reload." : "Load failed."; return; }
      const d = await r.json();
      msg.textContent = "";
      if (d.found) openForm(d.entry, `${id} (existing — editing)`);
      else openForm({ id }, `${id} (not found — will be added)`);
    } catch { msg.textContent = "Load failed."; }
  };
  const find = async () => {
    const term = (q.value || "").trim();
    matchesEl.innerHTML = "";
    if (!term) { q.focus(); return; }
    if (/^DB[SP]\d/i.test(term)) { loadById(term.toUpperCase()); return; }
    msg.textContent = "Searching…";
    try {
      const r = await fetch(`/api/curator/stock-entry?type=${typeSel.value}&q=${encodeURIComponent(term)}`,
        { headers: { Authorization: `Bearer ${curatorToken}` } });
      if (!r.ok) { msg.textContent = "Search failed."; return; }
      const d = await r.json();
      msg.textContent = "";
      const m = d.matches || [];
      if (!m.length) { matchesEl.innerHTML = `<p class="notice muted" style="font-size:13px">No matches. Use “+ Add new” to create one.</p>`; return; }
      matchesEl.innerHTML = m.map((x) =>
        `<button type="button" class="stk-pick text-link" data-id="${escapeHtml(x.id)}" style="display:block;background:none;border:0;padding:3px 0;cursor:pointer;font-size:13px;text-align:left">${escapeHtml(x.label)} <span class="muted">${escapeHtml(x.id)}</span></button>`).join("");
    } catch { msg.textContent = "Search failed."; }
  };
  $("stk-find").addEventListener("click", find);
  q.addEventListener("keydown", (e) => { if (e.key === "Enter") find(); });
  matchesEl.addEventListener("click", (e) => {
    const b = e.target.closest(".stk-pick");
    if (b) loadById(b.dataset.id);
  });
  $("stk-new").addEventListener("click", () => openForm({}, `New ${typeSel.value}`));

  $("stk-save").addEventListener("click", async () => {
    const id = $("stk-id").value.trim();
    const name = $("stk-name").value.trim();
    const prefix = isStrain() ? "DBS" : "DBP";
    if (!id.toUpperCase().startsWith(prefix)) { saveMsg.textContent = `ID must start with ${prefix}.`; return; }
    if (!name) { saveMsg.textContent = "Name/label is required."; return; }
    const payload = { type: typeSel.value, id: id.toUpperCase(), name, in_stock: $("stk-instock").checked };
    if (isStrain()) Object.assign(payload, { summary: $("stk-summary").value.trim(),
      genotype: $("stk-genotype").value.trim(), phenotype: $("stk-phenotype").value.trim(), names: $("stk-names").value.trim() });
    else Object.assign(payload, { description: $("stk-description").value.trim(),
      depositor: $("stk-depositor").value.trim(), genbank: $("stk-genbank").value.trim() });
    saveMsg.textContent = "Saving…";
    try {
      const r = await fetch("/api/curator/stock-edit", { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` }, body: JSON.stringify(payload) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { saveMsg.textContent = d.error || "Save failed."; return; }
      saveMsg.textContent = `${d.created ? "Added" : "Updated"} ✓ (${d.edited_date}) — live on the site now.`;
      $("stk-editing").textContent = `${d.id} (existing — editing)`;
    } catch { saveMsg.textContent = "Save failed — the previous catalog is intact."; }
  });

  $("stk-delete").addEventListener("click", async () => {
    const id = $("stk-id").value.trim();
    if (!id) return;
    if (!confirm(`Remove ${id} from the catalog?`)) return;
    saveMsg.textContent = "Deleting…";
    try {
      const r = await fetch("/api/curator/stock-delete", { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
        body: JSON.stringify({ type: typeSel.value, id: id.toUpperCase() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { saveMsg.textContent = d.error || "Delete failed."; return; }
      saveMsg.textContent = `Deleted ✓ — removed from the live catalog.`;
      form.setAttribute("hidden", "");
    } catch { saveMsg.textContent = "Delete failed — the previous catalog is intact."; }
  });
}

// --- Curator two-factor (TOTP) enrollment ---------------------------------
// Status → enable (show setup key, verify a code, hand back one-time backup
// codes) → or turn off (requires the account password again).
async function load2FA() {
  const el = document.getElementById("cur-2fa");
  if (!el) return;
  const fail = () => { el.innerHTML = `<p class="notice muted" style="font-size:13px">Could not load two-factor status.</p>`; };
  let s;
  try {
    const r = await fetch("/api/curator/2fa", { headers: { Authorization: `Bearer ${curatorToken}` } });
    if (!r.ok) return fail();
    s = await r.json();
  } catch { return fail(); }

  if (!s.account) {
    el.innerHTML = `<p class="notice muted" style="font-size:13px">You are signed in with the bootstrap admin password, which has no two-factor. Create a named curator account below, then sign in as that account to enable it.</p>`;
    return;
  }
  if (s.enabled) {
    el.innerHTML = `
      <p style="font-size:13px;margin:0 0 8px"><strong style="color:#065f46">✓ Enabled</strong> for <strong>${escapeHtml(s.username)}</strong>
        <span class="muted">· ${s.backup_remaining} backup code${s.backup_remaining === 1 ? "" : "s"} left</span></p>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <input id="tfa-off-pw" type="password" placeholder="Your password" style="${FIELD};min-width:160px">
        <button type="button" id="tfa-off" style="background:#fff;color:#b91c1c;border:1px solid #e5b4b4">Turn off</button>
        <span id="tfa-msg" class="muted" style="font-size:13px"></span>
      </div>`;
    document.getElementById("tfa-off").addEventListener("click", disable2FA);
    return;
  }
  el.innerHTML = `
    <p style="font-size:13px;margin:0 0 8px">Not enabled. Require a code from your phone at sign-in, so a stolen password alone can't reach curation.</p>
    <button type="button" id="tfa-start">Enable two-factor</button>
    <span id="tfa-msg" class="muted" style="font-size:13px;margin-left:8px"></span>`;
  document.getElementById("tfa-start").addEventListener("click", start2FA);
}

async function start2FA() {
  const el = document.getElementById("cur-2fa");
  const msg = document.getElementById("tfa-msg");
  if (msg) msg.textContent = "Generating…";
  let d;
  try {
    const r = await fetch("/api/curator/2fa/setup", { method: "POST", headers: { Authorization: `Bearer ${curatorToken}` } });
    d = await r.json();
    if (!r.ok) { if (msg) msg.textContent = d.error || "Could not start setup."; return; }
  } catch { if (msg) msg.textContent = "Could not start setup."; return; }
  el.innerHTML = `
    <ol style="font-size:13px;padding-left:18px;margin:0 0 10px">
      <li>In your authenticator app (Google Authenticator, 1Password, Authy…), add an account using <strong>“enter a setup key”</strong>.</li>
      <li>Key: <code style="display:inline-block;background:var(--soft);padding:2px 6px;border-radius:4px;font-size:12px;letter-spacing:.06em">${escapeHtml(d.secret)}</code></li>
      <li>Type the 6-digit code it shows:</li>
    </ol>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <input id="tfa-code" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="6-digit code" style="${FIELD};min-width:140px">
      <button type="button" id="tfa-verify">Verify &amp; enable</button>
      <button type="button" id="tfa-cancel" style="background:#fff">Cancel</button>
      <span id="tfa-msg" class="muted" style="font-size:13px"></span>
    </div>`;
  document.getElementById("tfa-verify").addEventListener("click", () => enable2FA(d.secret));
  document.getElementById("tfa-cancel").addEventListener("click", load2FA);
  const codeEl = document.getElementById("tfa-code");
  codeEl.focus();
  codeEl.addEventListener("keydown", (e) => { if (e.key === "Enter") enable2FA(d.secret); });
}

async function enable2FA(secret) {
  const msg = document.getElementById("tfa-msg");
  const code = ((document.getElementById("tfa-code") || {}).value || "").trim();
  if (!code) return;
  if (msg) msg.textContent = "Verifying…";
  try {
    const r = await fetch("/api/curator/2fa/enable", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
      body: JSON.stringify({ secret, code }),
    });
    const d = await r.json();
    if (!r.ok) { if (msg) msg.textContent = d.error || "That code didn't match."; return; }
    document.getElementById("cur-2fa").innerHTML = `
      <p style="font-size:13px;margin:0 0 8px"><strong style="color:#065f46">✓ Two-factor is on.</strong> Save these backup codes somewhere safe — each works once if you lose your phone, and they are shown only now.</p>
      <pre style="background:var(--soft);padding:10px 12px;border-radius:8px;font-size:13px;margin:0 0 8px;white-space:pre-wrap">${escapeHtml((d.backup_codes || []).join("\n"))}</pre>
      <button type="button" id="tfa-done">Done</button>`;
    document.getElementById("tfa-done").addEventListener("click", load2FA);
  } catch { if (msg) msg.textContent = "Could not enable two-factor."; }
}

async function disable2FA() {
  const msg = document.getElementById("tfa-msg");
  const pwEl = document.getElementById("tfa-off-pw");
  const password = ((pwEl || {}).value || "").trim();
  if (!password) { if (pwEl) pwEl.focus(); return; }
  if (!confirm("Turn off two-factor authentication for your account?")) return;
  if (msg) msg.textContent = "Working…";
  try {
    const r = await fetch("/api/curator/2fa/disable", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
      body: JSON.stringify({ password }),
    });
    const d = await r.json();
    if (!r.ok) { if (msg) msg.textContent = d.error || "Could not turn it off."; return; }
    load2FA();
  } catch { if (msg) msg.textContent = "Could not turn it off."; }
}

async function loadAccounts() {
  const el = document.getElementById("cur-accounts-list");
  if (!el) return;
  try {
    const r = await fetch("/api/curator/accounts", { headers: { Authorization: `Bearer ${curatorToken}` } });
    if (!r.ok) { el.innerHTML = `<p class="notice muted" style="font-size:13px">Could not load accounts.</p>`; return; }
    const accts = (await r.json()).accounts || [];
    el.innerHTML = accts.length ? `<table style="font-size:13px;border-collapse:collapse">
      ${accts.map((a) => `<tr style="border-top:1px solid var(--line)">
        <td style="padding:4px 12px 4px 0"><strong>${escapeHtml(a.name)}</strong> <span class="muted">${escapeHtml(a.username)}</span>${a.admin ? ` <span class="news-tag" style="background:var(--teal-dark);font-size:10px;padding:1px 6px">admin</span>` : ""}</td>
        <td style="padding:4px 0"><button type="button" class="acct-del" data-user="${escapeHtml(a.username)}" style="background:#fff;color:#b91c1c;border:1px solid #e5b4b4;font-size:12px;padding:2px 8px">Remove</button></td>
      </tr>`).join("")}</table>`
      : `<p class="notice muted" style="font-size:13px">No named accounts yet — add one below. (You're signed in with the bootstrap admin password.)</p>`;
  } catch { el.innerHTML = `<p class="notice muted" style="font-size:13px">Could not load accounts.</p>`; }
}

// --- AI-seeded paper curation drafts (Phase 1: no auto-send) ---------------
async function refreshPaperDrafts() {
  const msg = document.getElementById("cur-papers-msg");
  const btn = document.getElementById("cur-papers-refresh");
  if (btn) { btn.disabled = true; }
  if (msg) msg.textContent = "Fetching recent papers and their full text, then drafting. This can take a few minutes…";
  try {
    const r = await fetch("/api/curator/papers/refresh", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
      body: JSON.stringify({ limit: 8 }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "failed");
    if (msg) msg.textContent = `Added ${d.added} new draft${d.added === 1 ? "" : "s"} (scanned ${d.scanned}).`;
    loadPaperDrafts();
  } catch (e) {
    if (msg) msg.textContent = "Could not fetch papers. " + (e.message || "");
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function draftPaperByPmid() {
  const inp = document.getElementById("cur-papers-pmid");
  const msg = document.getElementById("cur-papers-msg");
  const btn = document.getElementById("cur-papers-draft");
  const pmid = ((inp && inp.value) || "").replace(/\D/g, "");
  if (!pmid) { if (inp) inp.focus(); return; }
  if (btn) btn.disabled = true;
  if (msg) msg.textContent = "Fetching the paper and its full text, then drafting…";
  try {
    const r = await fetch("/api/curator/papers/draft-one", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
      body: JSON.stringify({ pmid }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "failed");
    if (msg) msg.textContent = d.exists
      ? `PMID ${pmid} is already in the queue.`
      : `Drafted “${(d.title || "").slice(0, 55)}”.`;
    if (inp) inp.value = "";
    loadPaperDrafts();
  } catch (e) {
    if (msg) msg.textContent = (e && e.message) || "Could not draft that PMID.";
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function exportPaperBatch() {
  const msg = document.getElementById("cur-papers-io-msg");
  if (msg) msg.textContent = "Preparing batch…";
  try {
    const r = await fetch("/api/curator/papers/export", { headers: { Authorization: `Bearer ${curatorToken}` } });
    if (!r.ok) throw new Error();
    const text = await r.text();
    let n = 0, skipped = 0;
    try { const j = JSON.parse(text); n = (j.papers || []).length; skipped = (j.skipped_no_full_text || []).length; } catch { /* ignore */ }
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    basketDownload(text, `dictybase-curation-batch-${stamp}.json`, "application/json");
    if (msg) msg.textContent = `Exported ${n} paper${n === 1 ? "" : "s"} with full text${skipped ? `; left out ${skipped} without full text (upload a copy to include them)` : ""}. Open the file in Claude Code, curate per its instructions, then Import results.`;
  } catch { if (msg) msg.textContent = "Export failed."; }
}

async function importPaperResults(fileInput) {
  const msg = document.getElementById("cur-papers-io-msg");
  const file = fileInput.files && fileInput.files[0];
  fileInput.value = "";
  if (!file) return;
  if (msg) msg.textContent = "Importing…";
  try {
    const data = JSON.parse(await file.text());
    const r = await fetch("/api/curator/papers/import", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
      body: JSON.stringify(data),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "import failed");
    const sk = (d.skipped_no_full_text || []).length;
    if (msg) msg.textContent = `Imported curation for ${d.imported} paper${d.imported === 1 ? "" : "s"}.`
      + (sk ? ` Skipped ${sk} with no full text on file (PMID ${d.skipped_no_full_text.join(", ")}).` : "");
    loadPaperDrafts();
  } catch (e) { if (msg) msg.textContent = (e && e.message) || "Import failed — check the JSON file."; }
}

// A curator POST from outside the gene editor. (initCurate keeps its own
// copy inside its closure; the paper queue is top-level code and needs this.)
async function curatorApi(path, body) {
  try {
    const r = await fetch(path, { method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
      body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    return { ok: r.ok, d };
  } catch { return { ok: false, d: { error: "Network error." } }; }
}

// The DDPHENO term proposed for an AI or author phenotype. Three states: a
// proposed term, an explicit "no suitable term", or not mapped at all (drafts
// made before mapping existed, or wording the author rewrote).
function ddphenoChip(x) {
  const base = "font-size:10.5px;margin-left:5px;padding:0 5px;border-radius:3px;white-space:nowrap";
  if (x.ddpheno_id) {
    return ` <span title="DDPHENO term proposed for this observation" style="${base};border:1px solid #a7f3d0;background:#ecfdf5;color:#047857">${escapeHtml(x.ddpheno_id)} ${escapeHtml(x.ddpheno_term || "")}</span>`;
  }
  if (x.no_term) {
    return ` <span title="${escapeHtml(x.ddpheno_note || "No suitable DDPHENO term")}" style="${base};border:1px solid #fde68a;background:#fffbeb;color:#92400e">⚠ ${escapeHtml(x.ddpheno_note || "No suitable DDPHENO term")}</span>`;
  }
  return ` <span title="No DDPHENO term has been proposed for this wording" style="${base};border:1px solid #e2e8f0;color:#64748b">DDPHENO: not mapped</span>`;
}

// A term the AI suggested beside an author's phenotype, after the fact. Drawn
// dashed, because it is not part of what the author submitted.
function ddphenoSuggestion(x) {
  const g = x.suggestion || {};
  const base = "font-size:10.5px;margin-left:5px;padding:0 5px;border-radius:3px;white-space:nowrap;border:1px dashed";
  const tip = escapeHtml(`Suggested by AI${g.model ? ` (${g.model})` : ""}${g.at ? `, ${g.at.slice(0, 10)}` : ""}. Not part of the author's submission. ${g.ddpheno_note || ""}`.trim());
  if (g.ddpheno_id) return ` <span title="${tip}" style="${base} #93c5fd;background:#eff6ff;color:#1d4ed8">AI suggests: ${escapeHtml(g.ddpheno_id)} ${escapeHtml(g.ddpheno_term || "")}</span>`;
  if (g.no_term) return ` <span title="${tip}" style="${base} #fde68a;color:#92400e">AI suggests: ${/not usable/.test(g.ddpheno_note || "") ? "no usable answer" : "no suitable term"}</span>`;
  return "";
}

// Search DDPHENO by name, synonym or id, ranked like the GO search: exact,
// prefix, word start, substring, then synonyms.
async function searchDdpheno(q, limit = 12) {
  const onto = await ensurePhenotypeOntology();
  const s = String(q || "").trim().toLowerCase().split(/\s+/).join(" ");
  if (!s) return [];
  const idq = s.match(/^(?:ddpheno:?\s*)?(\d{1,7})$/);
  const hits = [];
  for (const [name, v] of Object.entries(onto || {})) {
    const id = (v || {}).id || "";
    if (!id) continue;
    if (idq) { if (id === "DDPHENO:" + idq[1].padStart(7, "0")) return [{ id, name, def: v.definition || "" }]; continue; }
    const low = name.toLowerCase();
    let rank = low === s ? 0 : low.startsWith(s) ? 1 : new RegExp("\\b" + s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(low) ? 2 : low.includes(s) ? 3 : -1;
    let syn = "";
    if (rank < 0) {
      syn = (v.synonyms || []).find((y) => String(y).toLowerCase().includes(s)) || "";
      if (syn) rank = 4;
    }
    if (rank >= 0) hits.push({ rank, id, name, def: v.definition || "", syn });
  }
  hits.sort((a, b) => a.rank - b.rank || a.name.length - b.name.length);
  return hits.slice(0, limit);
}

// Inline picker under a submitted entry: search the ontology, choose a term,
// set the evidence (GO) or the no-change flag (phenotype), then Save. The
// author's term is only the starting search, so a curator who prefers a
// different term picks it here; nothing reaches the record until Save.
function openCurationPicker(btn, kind, onSaved) {
  const row = btn.closest(".pd-subrow") || btn.parentElement;
  const open = row.querySelector(".pd-picker");
  if (open) { open.remove(); return; }
  const isGo = kind === "go";
  const FIELD_S = "padding:3px 6px;border:1px solid #d7dee0;border-radius:5px;font-size:12.5px";
  const EVIDENCE = [["IDA", "direct assay"], ["IMP", "mutant phenotype"], ["IGI", "genetic interaction"],
    ["IPI", "physical interaction"], ["IEP", "expression pattern"], ["IC", "curator inference"], ["TAS", "author statement"]];
  const ASPECT_WORD = { P: "biological process", F: "molecular function", C: "cellular component" };
  const box = document.createElement("div");
  box.className = "pd-picker";
  box.style.cssText = "margin:5px 0 6px 14px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:7px;background:#fff;font-size:12.5px";
  box.innerHTML = `
    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:5px">
      <strong>${isGo ? "Add a curated GO annotation" : "Add a curated phenotype"}</strong>
      <span class="muted">gene</span><input class="pk-gene" value="${escapeHtml(btn.dataset.gene || "")}" style="${FIELD_S};width:110px" aria-label="Gene">
      <span class="muted">PMID ${escapeHtml(btn.dataset.pmid || "")}</span></div>
    <input class="pk-q" type="search" value="${escapeHtml(btn.dataset.q || "")}" placeholder="${isGo ? "Search GO terms, or paste a GO id" : "Search DDPHENO terms, or paste a DDPHENO id"}" style="${FIELD_S};width:100%" aria-label="Search terms">
    <div class="pk-list" style="max-height:190px;overflow:auto;margin:4px 0;border:1px solid #eef2f7;border-radius:5px"></div>
    <div style="margin:4px 0">Chosen: <span class="pk-sel muted">none yet. Pick a term above.</span></div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      ${isGo
        ? `<label>Evidence <select class="pk-ev" style="${FIELD_S}"><option value="">choose…</option>${EVIDENCE.map(([c, w]) => `<option value="${c}">${c}  ${w}</option>`).join("")}</select></label>`
        : `<label style="display:flex;gap:4px;align-items:center"><input type="checkbox" class="pk-neg"${btn.dataset.negative === "1" ? " checked" : ""}> tested, no change</label>`}
      <button type="button" class="pk-save" disabled style="font-size:12px;padding:2px 10px">Save to curated record</button>
      <button type="button" class="pk-cancel" style="font-size:12px;padding:2px 10px">Cancel</button>
      <span class="pk-msg muted" style="font-size:12px"></span></div>`;
  row.appendChild(box);
  const q = box.querySelector(".pk-q"), list = box.querySelector(".pk-list"), selEl = box.querySelector(".pk-sel");
  const saveBtn = box.querySelector(".pk-save"), msg = box.querySelector(".pk-msg"), evSel = box.querySelector(".pk-ev");
  let chosen = null, seq = 0, timer = null;
  const ready = () => { saveBtn.disabled = !(chosen && (!isGo || evSel.value)); };
  const run = async () => {
    const s = q.value.trim();
    if (s.length < 2) { list.innerHTML = ""; return; }
    const mine = ++seq;
    let items = [], note = "";
    try {
      if (isGo) {
        const r = await (await fetch(`/api/go-search?q=${encodeURIComponent(s)}`)).json();
        items = (r.terms || []).map((t) => ({ id: t.id, name: t.name, sub: ASPECT_WORD[t.aspect] || t.aspect, aspect: t.aspect }));
        if (r.relaxed) note = `No term matches the whole phrase; showing matches for “${r.searched}”.`;
      } else {
        items = (await searchDdpheno(s)).map((t) => ({ id: t.id, name: t.name, sub: t.syn ? `synonym: ${t.syn}` : "", def: t.def }));
      }
    } catch { items = []; }
    if (mine !== seq) return;
    list.innerHTML = (note ? `<div style="padding:4px 8px;font-size:11.5px;color:#92400e;background:#fffbeb">${escapeHtml(note)}</div>` : "")
      + (items.length ? items.map((t, i) => `<div class="pk-item" data-i="${i}" title="${escapeHtml(t.def || "")}" style="padding:4px 8px;cursor:pointer;border-bottom:1px solid #f1f5f9">${escapeHtml(t.name)} <span class="muted" style="font-size:11px">${escapeHtml(t.id)}${t.sub ? " · " + escapeHtml(t.sub) : ""}</span></div>`).join("")
        : `<div style="padding:6px 8px;color:#6b7280">No ${isGo ? "GO" : "DDPHENO"} term matches. Try other words${isGo ? "" : ", or leave this one unmapped"}.</div>`);
    list.querySelectorAll(".pk-item").forEach((el) => el.addEventListener("click", () => {
      chosen = items[Number(el.dataset.i)];
      list.querySelectorAll(".pk-item").forEach((o) => { o.style.background = ""; });
      el.style.background = "#e7f0ee";
      selEl.className = "pk-sel";
      selEl.innerHTML = `<strong>${escapeHtml(chosen.name)}</strong> <span class="muted">${escapeHtml(chosen.id)}${chosen.sub ? " · " + escapeHtml(chosen.sub) : ""}</span>`;
      ready();
    }));
  };
  q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 180); });
  if (evSel) evSel.addEventListener("change", ready);
  box.querySelector(".pk-cancel").addEventListener("click", () => box.remove());
  saveBtn.addEventListener("click", async () => {
    if (!chosen) return;
    const gene = box.querySelector(".pk-gene").value.trim();
    saveBtn.disabled = true; msg.textContent = "Saving…";
    const common = { ddb: gene, action: "add", pmid: btn.dataset.pmid, submission_key: btn.dataset.key };
    const { ok, d } = isGo
      ? await curatorApi("/api/curator/go", { ...common, go_id: chosen.id, aspect: chosen.aspect, evidence: evSel.value })
      : await curatorApi("/api/curator/phenotype", { ...common, term: chosen.name, negative: box.querySelector(".pk-neg").checked });
    if (!ok) { msg.textContent = (d && d.error) || "Could not save."; msg.style.color = "#b91c1c"; ready(); return; }
    msg.textContent = "Saved ✓"; msg.style.color = "#047857";
    setTimeout(() => { if (onSaved) onSaved(); }, 500);
  });
  q.focus();
  run();
}

function paperDraftCard(d) {
  const esc = escapeHtml;
  const gsPlainLine = (x) => `<div style="font-size:12.5px;margin:2px 0"><strong>${esc(x.gene || "?")}:</strong> ${esc(x.sentence || "")}</div>`;
  // The "add to summary" button appears only on the AUTHOR-submitted recap, i.e.
  // once the author has reviewed and okayed the sentence — not on the raw AI draft.
  const geneChips = (d.genes || []).length
    ? d.genes.map((g) => `<a class="text-link" href="/gene/${encodeURIComponent(g.symbol || g.ddb)}" target="_blank" rel="noopener">${esc(g.symbol || g.ddb)}</a>`).join(", ")
    : `<span class="muted">none detected in the abstract</span>`;
  const ai = d.ai || {};
  const aiBlock = (ai) => {
  let aiHtml;
  if (!ai.ok) {
    aiHtml = ai.needs_fulltext
      ? `<p style="font-size:12px;margin:4px 0;color:#b45309"><strong>Needs full text.</strong> ${esc(ai.note || "")}</p>`
      : `<p class="muted" style="font-size:12px;margin:4px 0">AI suggestions: ${esc(ai.note || "unavailable")}</p>`;
  } else {
    // Each item carries a verbatim supporting quote (well-supported drafting);
    // show it on hover so the curator can verify the grounding at a glance.
    const item = (txt, support) => support
      ? `<span title="${esc(String(support))}" style="border-bottom:1px dotted #9aa1a8;cursor:help">${esc(txt)}</span>`
      : esc(txt);
    const list = (label, arr, fmt) => arr && arr.length
      ? `<div style="font-size:12.5px;margin:2px 0"><strong>${label}:</strong> ${arr.slice(0, 12).map((x) => item(fmt(x), x.support)).join("; ")}</div>` : "";
    const gsLines = (ai.gene_summaries || []).map(gsPlainLine).join("");
    aiHtml = `
      ${ai.summary ? `<p style="font-size:12.5px;margin:4px 0;font-style:italic">${esc(ai.summary)}</p>` : ""}
      ${gsLines}
      ${list("GO", ai.go, (x) => `${x.gene || "?"}: ${x.term || ""} (${x.aspect || "?"}${x.evidence ? ", " + x.evidence : ""})`)}
      ${(ai.phenotypes || []).length ? `<div style="font-size:12.5px;margin:2px 0"><strong>Phenotypes:</strong> ${ai.phenotypes.slice(0, 12).map((x) =>
          item(`${x.negative ? "[no change] " : ""}${x.gene || "?"}: ${x.phenotype || ""}`, x.support) + ddphenoChip(x)).join("; ")}</div>` : ""}
      ${list("Interactions", ai.interactions, (x) => `${x.gene_a || "?"} + ${x.gene_b || "?"} (${x.type || "?"})`)}
      ${ai.drafted_from ? `<p class="muted" style="font-size:11px;margin:3px 0 0">Well-supported draft from ${esc(String(ai.drafted_from).replace("_", " "))}${ai.model ? " · " + esc(ai.model) : ""}. Hover an item for its supporting quote.</p>` : ""}`;
  }
  return aiHtml;
  };
  // Earlier AI drafts that a redraft replaced, newest first, so a curator can
  // compare the new suggestions with what was there (and what the author saw).
  const history = (d.ai_history || []).slice().reverse();
  const aiHtml = aiBlock(ai) + (history.length ? history.map((h) => `
      <details style="margin-top:4px;border-left:3px solid #cbd5e1;padding-left:8px">
        <summary style="cursor:pointer;font-size:12px;color:#475569">Earlier AI draft, replaced ${esc(String(h.replaced_at || "").slice(0, 10))}</summary>
        <div style="opacity:.85">${aiBlock(h)}</div></details>`).join("") : "");
  const corr = d.corr_name
    ? `${esc(d.corr_name)}${d.corr_email ? ` &lt;${esc(d.corr_email)}&gt;` : ` <span class="muted">(no email found)</span>`}`
    : `<span class="muted">corresponding author not identified</span>`;
  const sub = d.submission;
  // Every submitted item gets its own accept / reject / ask decision. The state
  // is keyed to the item's content server-side, so it survives a resubmission.
  const DEC = {
    accepted: { label: "✓ accepted", colour: "#047857", bg: "#ecfdf5" },
    rejected: { label: "✕ rejected", colour: "#b91c1c", bg: "#fef2f2" },
    clarify: { label: "? clarification asked", colour: "#b45309", bg: "#fffbeb" },
  };
  const decideBtns = (it, extra = "") => {
    const st = (it.decision || {}).state || "";
    const style = "font-size:10.5px;padding:1px 6px;border:1px solid #d7dee0;border-radius:4px;background:#fff;cursor:pointer";
    const on = (s) => st === s ? ";border-color:currentColor;font-weight:700" : "";
    return `<span class="pd-dec" data-key="${esc(it.key || "")}" data-pmid="${esc(d.pmid)}" style="white-space:nowrap;margin-left:4px">
        <button type="button" class="pd-accept" style="${style}${on("accepted")};color:#047857" title="Accept this entry">✓</button>
        <button type="button" class="pd-reject" style="${style}${on("rejected")};color:#b91c1c" title="Reject this entry">✕</button>
        <button type="button" class="pd-clarify" style="${style}${on("clarify")};color:#b45309" title="Ask the author to clarify this entry">?</button>
        ${st ? `<button type="button" class="pd-undecide" style="${style};color:#6b7280" title="Clear this decision">undo</button>` : ""}
        ${extra}</span>`;
  };
  const decBadge = (it) => {
    const dec = it.decision || {}, meta = DEC[dec.state];
    if (!meta) return "";
    return `<div style="font-size:11px;color:${meta.colour};margin:1px 0 3px 14px">${meta.label}${dec.by ? ` by ${esc(dec.by)}` : ""}${dec.note ? `: “${esc(dec.note)}”` : ""}</div>`;
  };
  // What a curator has already added to the curated record from this entry.
  const addedBadge = (it) => (it.added || []).map((a) =>
    `<div style="font-size:11px;color:#1d4ed8;margin:1px 0 3px 14px">＋ added to the curated record: ${esc(a.what)}${a.by ? ` by ${esc(a.by)}` : ""}</div>`).join("");
  const subRows = (label, arr, fmt, extraFor, chipFor) => arr && arr.length
    ? `<div style="margin-top:3px"><em>${label}:</em>${arr.map((x) => {
        const meta = DEC[(x.decision || {}).state];
        const bg = meta ? meta.bg : (x.unsure ? "#fffbeb" : "");
        return `<div class="pd-subrow" style="margin:2px 0;padding:2px 4px;border-radius:4px${bg ? `;background:${bg}` : ""}">
          ${x.unsure ? `<strong style="color:#b45309;font-size:11px">⚑ author unsure</strong> ` : ""}${x.edited ? `<strong style="color:#1d4ed8;font-size:11px">✎ author changed this</strong> ` : ""}<span>${esc(fmt(x))}</span>${chipFor ? chipFor(x) : ""}${x.figure ? `<strong style="color:#047857;font-size:11px;margin-left:5px" title="Where the author says the paper shows this">📄 ${esc(x.figure)}</strong>` : ""}${decideBtns(x, extraFor ? extraFor(x) : "")}${decBadge(x)}${addedBadge(x)}</div>`;
      }).join("")}</div>`
    : "";
  // Adding to the curated record always goes through a picker: the curator
  // chooses the term (the author's is only the starting search) and the
  // evidence, and nothing is saved until they press Save. The GO record feeds
  // the GAF export, so a term nobody chose must never reach it.
  const pickBtn = (cls, label, title, x, q) => `<button type="button" class="${cls}" data-key="${esc(x.key || "")}" data-gene="${esc(x.gene || "")}" data-q="${esc(q || "")}" data-negative="${x.negative ? 1 : 0}" data-pmid="${esc(d.pmid)}" title="${esc(title)}" style="font-size:10.5px;margin-left:3px;padding:1px 6px;border:1px solid #d7dee0;border-radius:4px;background:#fff;cursor:pointer;white-space:nowrap">${label}</button>`;
  const addGoBtn = (x) => pickBtn("pd-addgo", "→ add to GO…",
    "Find the GO term and choose the evidence code. Nothing is saved until you press Save.", x, x.term || x.go_id);
  const addPhenoBtn = (x) => pickBtn("pd-addpheno", "→ add phenotype…",
    "Find the DDPHENO term for this observation. Nothing is saved until you press Save.", x, (x.suggestion || {}).ddpheno_term || x.ddpheno_term || x.phenotype);
  const addSumBtn = (x) => `<button type="button" class="pd-addsum" data-gene="${esc(x.gene || "")}" data-sentence="${esc(x.sentence || "")}" data-pmid="${esc(d.pmid)}" title="Append this sentence to the gene's curated summary" style="font-size:10.5px;margin-left:3px;padding:1px 6px;border:1px solid #d7dee0;border-radius:4px;background:#fff;cursor:pointer;white-space:nowrap">→ add to summary</button>`;
  const submitted = sub ? `<div style="margin-top:6px;border-left:3px solid #10b981;padding-left:8px;font-size:12.5px;background:#f0fdf4">
      <strong>Author submitted</strong>${sub.submitter ? ` by ${esc(sub.submitter)}` : ""}${(sub.orcid || {}).id
        ? ` <a class="text-link" href="https://orcid.org/${esc(sub.orcid.id)}" target="_blank" rel="noopener" style="font-size:11.5px">${esc(sub.orcid.id)}</a><span style="font-size:10.5px;color:${sub.orcid.verified ? "#047857" : "#b45309"}">${sub.orcid.verified ? " ✓ verified" : " (typed, unverified)"}</span>` : ""}
      ${sub.awaiting_author ? `<span style="font-size:11px;color:#b45309;font-weight:600"> · waiting on the author</span>` : ""}
      ${(() => { const K = ["gene_summaries","go","phenotypes","interactions"];
                 const n = K.reduce((a,k) => a + (sub[k]||[]).filter(e => e.unsure).length, 0);
                 const ed = K.reduce((a,k) => a + (sub[k]||[]).filter(e => e.edited).length, 0);
                 return (n ? `<span style="font-size:11px;color:#b45309;font-weight:600"> · ⚑ ${n} flagged for your review</span>` : "")
                      + (ed ? `<span style="font-size:11px;color:#1d4ed8;font-weight:600"> · ✎ ${ed} changed by the author</span>` : ""); })()}
      ${subRows("Gene summaries", sub.gene_summaries, (x) => `${x.gene || "?"}: ${x.sentence || ""}`, addSumBtn)}
      ${subRows("GO", sub.go, (x) => `${x.gene}: ${x.term} (${x.aspect})${x.go_id ? ` [${x.go_id}]` : " [no GO id]"}`, addGoBtn)}
      ${subRows("Phenotypes", sub.phenotypes, (x) => `${x.negative ? "[no change] " : ""}${x.gene}: ${x.phenotype}`, addPhenoBtn, (x) => ddphenoChip(x) + ddphenoSuggestion(x))}
      ${subRows("Interactions", sub.interactions, (x) => `${x.gene_a} + ${x.gene_b} (${x.type})`)}
      ${sub.note ? `<div style="margin-top:5px;background:#fff;border:1px dashed #cbd5e1;border-radius:5px;padding:5px 7px">
        <strong style="font-size:11px;color:#475569">🔒 Private note from the author</strong>
        <span class="muted" style="font-size:10.5px">(never shown on the gene page)</span>
        <div style="margin-top:2px">${esc(sub.note)}</div></div>` : ""}
      <div style="margin-top:5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        ${sub.handled
          ? `<span style="font-size:11px;color:#047857">✓ handled — hidden from the gene page</span>`
          : `<span style="font-size:11px;color:#b45309">shown on the gene page as awaiting approval</span>`}
        <button type="button" class="pd-handled" data-pmid="${esc(d.pmid)}" data-handled="${sub.handled ? 1 : 0}" style="font-size:11px;padding:1px 7px;border:1px solid #d7dee0;border-radius:4px;background:#fff;cursor:pointer">${sub.handled ? "↩ show again" : "✓ mark handled"}</button>
        ${(sub.phenotypes || []).length ? `<button type="button" class="pd-suggest" data-pmid="${esc(d.pmid)}" title="Ask the AI for a DDPHENO term for each phenotype here. The author's entries, flags, figures, note and your decisions are not changed. Entries held back from the gene page are not sent." style="font-size:11px;padding:1px 7px;border:1px solid #93c5fd;border-radius:4px;background:#fff;color:#1d4ed8;cursor:pointer">Suggest DDPHENO terms</button><span class="pd-suggest-msg" style="font-size:11px"></span>` : ""}
        <button type="button" class="pd-subdel" data-pmid="${esc(d.pmid)}" data-who="${esc(sub.submitter || "")}" title="Delete this submission entirely. The author's link keeps working, so they can curate again from the current draft." style="font-size:11px;padding:1px 7px;border:1px solid #fecaca;border-radius:4px;background:#fff;color:#b91c1c;cursor:pointer">🗑 delete submission</button>
      </div>
    </div>` : "";
  const border = d.status === "submitted" ? "#10b981" : "var(--line,#e5e9ee)";
  return `<div class="paper-draft" data-pmid="${esc(d.pmid)}" style="border:1px solid ${border};border-radius:8px;padding:10px 12px;margin-bottom:10px">
      ${submitted}
      <div><a href="${esc(d.url)}" target="_blank" rel="noopener" style="font-weight:600">${esc(d.title)}</a>
        <span class="muted" style="font-size:12px">${esc(d.journal)} · PMID ${esc(d.pmid)}${d.status && d.status !== "new" ? ` · <strong>${esc(d.status === "out_for_curation" ? "out for curation" : d.status === "submitted" ? "author returned" : d.status)}</strong>` : ""}</span></div>
      <div class="muted" style="font-size:12px;margin:3px 0">Corresponding: ${corr}</div>
      <div style="font-size:12.5px;margin:4px 0">Genes: ${geneChips}
        <button type="button" class="pd-refresh-email" data-pmid="${esc(d.pmid)}" title="Rebuild just the invitation email, leaving the curation alone" style="font-size:11px;margin-left:6px;padding:1px 7px;border:1px solid #d7dee0;border-radius:4px;background:#fff;cursor:pointer">✉ Refresh email</button>
        <button type="button" class="pd-redraft" data-pmid="${esc(d.pmid)}" data-imported="${(d.curated_source === "claude-code") ? 1 : 0}" title="Make a fresh AI draft from the paper's full text. If none is attached it fetches an openly available copy first; if there is none, upload one. Never drafts from the abstract. The current draft is kept below as an earlier draft, and the author's submission and link are not changed." style="font-size:11px;margin-left:4px;padding:1px 7px;border:1px solid #d7dee0;border-radius:4px;background:#fff;cursor:pointer">↻ Redraft curation</button>
        <button type="button" class="pd-fulltext" data-pmid="${esc(d.pmid)}" title="Fetch the paper's full text from an openly available copy (private; used to improve the draft)" style="font-size:11px;margin-left:4px;padding:1px 7px;border:1px solid #d7dee0;border-radius:4px;background:#fff;cursor:pointer">📄 Fetch full text</button>
        <button type="button" class="pd-upload" data-pmid="${esc(d.pmid)}" title="Attach a copy you already have (PDF, HTML or plain text). Stored privately on this server, never published." style="font-size:11px;margin-left:4px;padding:1px 7px;border:1px solid #d7dee0;border-radius:4px;background:#fff;cursor:pointer">⬆ Upload a copy</button>
        <input type="file" class="pd-upload-file" accept=".pdf,.html,.htm,.xml,.txt" hidden></div>
      ${d.fulltext ? `<div class="pd-ft-status" style="font-size:11.5px;margin:2px 0;color:${d.fulltext.chars ? "#047857" : "#b45309"}">Full text: ${d.fulltext.chars ? esc(d.fulltext.source) + " · " + Number(d.fulltext.chars).toLocaleString() + " chars" : "no openly available copy. Upload a copy if you have one through the library, or ask the author for theirs."}</div>` : ""}
      <div style="margin:5px 0;display:flex;gap:6px;flex-wrap:wrap">
        ${d.status === "out_for_curation"
          ? `<button type="button" class="pd-bucket" data-to="new" title="Return this paper to the New queue" style="font-size:12px;padding:3px 10px;border:1px solid #0a4f47;border-radius:6px;background:#e7f0ee;color:#0a4f47;cursor:pointer;font-weight:600">● Out for curation — return to queue</button>`
          : `<button type="button" class="pd-bucket" data-to="out_for_curation" title="Move this paper to your Out-for-curation bucket" style="font-size:12px;padding:3px 10px;border:1px solid #d7dee0;border-radius:6px;background:#fff;cursor:pointer">→ Out for curation</button>`}
        ${d.status === "uncuratable"
          ? `<button type="button" class="pd-bucket" data-to="new" title="It does need curation after all; return it to the queue" style="font-size:12px;padding:3px 10px;border:1px solid #b45309;border-radius:6px;background:#fdf1e3;color:#b45309;cursor:pointer;font-weight:600">⊘ Uncuratable — return to queue</button>`
          : `<button type="button" class="pd-bucket" data-to="uncuratable" title="Mark as not needing curation (e.g. no Dictyostelium genes)" style="font-size:12px;padding:3px 10px;border:1px solid #d7dee0;border-radius:6px;background:#fff;cursor:pointer">⊘ Uncuratable</button>`}
      </div>
      ${aiHtml}
      <details style="margin-top:6px">
        <summary style="cursor:pointer;font-size:13px">Invitation email (review, then send it yourself)</summary>
        <textarea class="pd-email" rows="9" style="width:100%;${FIELD};font-size:12.5px;line-height:1.5;margin-top:6px;resize:vertical">${esc(d.email_text || "")}</textarea>
        ${d.corr_email ? "" : `<p class="muted" style="font-size:11px;margin:3px 0">No author email was found. Add a recipient yourself before sending.</p>`}
        <div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;align-items:center">
          <button type="button" class="pd-copy">Copy email</button>
          ${d.corr_email ? `<a class="text-link pd-mailto" href="#" style="font-size:13px">Open in mail app</a>` : ""}
          <button type="button" class="pd-sent">Mark as sent</button>
          <button type="button" class="pd-dismiss">Dismiss</button>
          <span class="pd-msg muted" style="font-size:12px"></span>
        </div>
      </details>
    </div>`;
}

async function updatePaperDraft(pmid, status, emailText, handled) {
  const payload = { pmid };
  if (status) payload.status = status;
  if (typeof emailText === "string") payload.email_text = emailText;
  if (typeof handled === "boolean") payload.handled = handled;
  const r = await fetch("/api/curator/papers/update", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
    body: JSON.stringify(payload),
  });
  if (!r.ok) throw new Error("update failed");
  return r.json();
}

async function loadPaperDrafts() {
  const el = document.getElementById("cur-papers-list");
  if (!el) return;
  try {
    const r = await fetch("/api/curator/papers", { headers: { Authorization: `Bearer ${curatorToken}` } });
    if (!r.ok) { el.innerHTML = `<p class="notice muted" style="font-size:13px">Could not load drafts (session may have expired).</p>`; return; }
    const data = await r.json();
    const drafts = data.drafts || [];
    if (!drafts.length) {
      el.innerHTML = `<p class="notice muted" style="font-size:13px">No drafts yet. Click “Fetch new papers” to pull recent Dictyostelium papers and draft curation.${data.ai_on ? "" : " (AI suggestions are off on this server; gene detection still runs.)"}</p>`;
      return;
    }
    const needsCuration = (d) => !["out_for_curation", "uncuratable", "submitted", "dismissed"].includes(d.status || "");
    const buckets = {
      all: drafts,
      new: drafts.filter(needsCuration),
      out_for_curation: drafts.filter((d) => d.status === "out_for_curation"),
      returned: drafts.filter((d) => d.status === "submitted"),
      uncuratable: drafts.filter((d) => d.status === "uncuratable"),
    };
    const shown = buckets[paperDraftFilter] || drafts;
    const fbtn = (key, label) => `<button type="button" class="pd-filter" data-f="${key}" style="font-size:12px;padding:2px 10px;border:1px solid ${paperDraftFilter === key ? "#0a4f47" : "#d7dee0"};border-radius:999px;background:${paperDraftFilter === key ? "#e7f0ee" : "#fff"};color:${paperDraftFilter === key ? "#0a4f47" : "inherit"};font-weight:${paperDraftFilter === key ? 600 : 400};cursor:pointer">${label} (${(buckets[key] || []).length})</button>`;
    const filterBar = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${fbtn("all", "All")}${fbtn("new", "New")}${fbtn("out_for_curation", "Out for curation")}${fbtn("returned", "Returned author curations")}${fbtn("uncuratable", "Uncuratable")}</div>`;
    el.innerHTML = filterBar + (shown.length ? shown.map(paperDraftCard).join("") : `<p class="notice muted" style="font-size:13px">No papers in this bucket.</p>`);
    el.querySelectorAll(".pd-filter").forEach((b) => b.addEventListener("click", () => { paperDraftFilter = b.dataset.f; loadPaperDrafts(); }));
    el.querySelectorAll(".paper-draft").forEach((card) => {
      const pmid = card.dataset.pmid;
      const emailEl = card.querySelector(".pd-email");
      const cardMsg = card.querySelector(".pd-msg");
      const say = (t) => { if (cardMsg) cardMsg.textContent = t; };
      const copyBtn = card.querySelector(".pd-copy");
      if (copyBtn) copyBtn.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(emailEl.value); say("Copied."); }
        catch { emailEl.select(); say("Select-all + copy."); }
      });
      const mailto = card.querySelector(".pd-mailto");
      if (mailto) mailto.addEventListener("click", (e) => {
        e.preventDefault();
        const subj = encodeURIComponent("dictyBase curation for your recent paper");
        const to = (paperDraftEmail(card) || "");
        window.location.href = `mailto:${to}?subject=${subj}&body=${encodeURIComponent(emailEl.value)}`;
      });
      const sentBtn = card.querySelector(".pd-sent");
      if (sentBtn) sentBtn.addEventListener("click", async () => {
        try { await updatePaperDraft(pmid, "sent", emailEl.value); say("Marked as sent."); loadPaperDrafts(); }
        catch { say("Could not update."); }
      });
      const dismissBtn = card.querySelector(".pd-dismiss");
      if (dismissBtn) dismissBtn.addEventListener("click", async () => {
        try { await updatePaperDraft(pmid, "dismissed", emailEl.value); card.remove(); }
        catch { say("Could not dismiss."); }
      });
      card.querySelectorAll(".pd-bucket").forEach((bucketBtn) => {
        bucketBtn.addEventListener("click", async () => {
          bucketBtn.disabled = true;
          try { await updatePaperDraft(pmid, bucketBtn.dataset.to); loadPaperDrafts(); }
          catch { say("Could not update."); bucketBtn.disabled = false; }
        });
      });
      const handledBtn = card.querySelector(".pd-handled");
      if (handledBtn) handledBtn.addEventListener("click", async () => {
        const nowHandled = handledBtn.dataset.handled !== "1";
        handledBtn.disabled = true;
        try { await updatePaperDraft(pmid, undefined, undefined, nowHandled); loadPaperDrafts(); }
        catch { handledBtn.disabled = false; }
      });
      const ftBtn = card.querySelector(".pd-fulltext");
      if (ftBtn) ftBtn.addEventListener("click", async () => {
        const orig = ftBtn.textContent; ftBtn.disabled = true; ftBtn.textContent = "Fetching…";
        try {
          const r = await fetch("/api/curator/papers/fetch-fulltext", {
            method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
            body: JSON.stringify({ pmid }),
          });
          const d2 = await r.json();
          if (!r.ok) throw new Error(d2.error || "failed");
          loadPaperDrafts();
        } catch { ftBtn.textContent = "failed"; setTimeout(() => { ftBtn.textContent = orig; ftBtn.disabled = false; }, 1800); }
      });
      // Promote an author's GO entry or phenotype into the curated record, through
      // a picker where the curator chooses the term and (for GO) the evidence.
      card.querySelectorAll(".pd-addgo").forEach((btn) => btn.addEventListener("click", () =>
        openCurationPicker(btn, "go", () => loadPaperDrafts())));
      card.querySelectorAll(".pd-addpheno").forEach((btn) => btn.addEventListener("click", () =>
        openCurationPicker(btn, "pheno", () => loadPaperDrafts())));

      // Delete a submission outright, for when it should not exist rather than
      // just be hidden. Two-step confirm: this is not recoverable from the UI.
      const subDel = card.querySelector(".pd-subdel");
      if (subDel) subDel.addEventListener("click", async () => {
        const who = subDel.dataset.who || "this author";
        if (!confirm(`Delete the submission from ${who} for PMID ${pmid}?\n\n`
          + `It disappears from your queue and from the gene page, and cannot be undone here.\n\n`
          + `Their invitation link keeps working, so they can curate again from the current draft.`)) return;
        subDel.disabled = true; subDel.textContent = "deleting…";
        try {
          const r = await fetch("/api/curator/papers/submission-delete", {
            method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
            body: JSON.stringify({ pmid }),
          });
          const d2 = await r.json();
          if (!r.ok) throw new Error(d2.error || "failed");
          loadPaperDrafts();
        } catch (e) {
          subDel.disabled = false; subDel.textContent = "🗑 delete submission";
          alert(e.message || "Could not delete that submission.");
        }
      });

      // Accept / reject / ask-for-clarification on each submitted entry. Rejected
      // and queried items drop off the public gene page; a query is shown to the
      // author against that exact entry, so revising it answers the question.
      card.querySelectorAll(".pd-dec").forEach((box) => {
        const key = box.dataset.key;
        const decide = async (state, btn) => {
          let note = "";
          if (state === "clarify") {
            note = (prompt("What should the author clarify about this entry?\n\nThey will see this next to it.") || "").trim();
            if (!note) return;                       // cancelled: change nothing
          } else if (state === "rejected") {
            note = (prompt("Reason for rejecting (optional, the author sees it):") || "").trim();
          }
          const was = btn.textContent;
          btn.disabled = true; btn.textContent = "…";
          try {
            const r = await fetch("/api/curator/papers/decide", {
              method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
              body: JSON.stringify({ pmid, key, state, note }),
            });
            const d2 = await r.json();
            if (!r.ok) throw new Error(d2.error || "failed");
            loadPaperDrafts();
          } catch (e) {
            btn.textContent = was; btn.disabled = false;
            alert(e.message || "Could not save that decision.");
          }
        };
        const wire = (sel, state) => {
          const b = box.querySelector(sel);
          if (b) b.addEventListener("click", () => decide(state, b));
        };
        wire(".pd-accept", "accepted");
        wire(".pd-reject", "rejected");
        wire(".pd-clarify", "clarify");
        wire(".pd-undecide", "");
      });

      // Upload a copy the curator already has. fetch-fulltext only reaches open
      // copies, so this is the path for a paywalled paper from the library, or
      // a manuscript the author sent. Raw bytes; the server extracts the text.
      const upBtn = card.querySelector(".pd-upload");
      const upFile = card.querySelector(".pd-upload-file");
      if (upBtn && upFile) {
        upBtn.addEventListener("click", () => upFile.click());
        upFile.addEventListener("change", async () => {
          const file = upFile.files && upFile.files[0];
          if (!file) return;
          const orig = upBtn.textContent; upBtn.disabled = true; upBtn.textContent = "Uploading…";
          try {
            const r = await fetch("/api/curator/papers/upload-fulltext?pmid=" +
                encodeURIComponent(pmid) + "&name=" + encodeURIComponent(file.name), {
              method: "POST", body: file,
              headers: { "Content-Type": "application/octet-stream", Authorization: `Bearer ${curatorToken}` },
            });
            const d2 = await r.json();
            if (!r.ok) throw new Error(d2.error || "Upload failed.");
            loadPaperDrafts();
          } catch (e) {
            upBtn.textContent = "failed";
            alert(e.message || "Upload failed.");
            setTimeout(() => { upBtn.textContent = orig; upBtn.disabled = false; }, 1500);
          } finally { upFile.value = ""; }
        });
      }
      // Rebuild only the invitation email. Safe after an import, which is the
      // whole reason it is not the same button as a redraft.
      const emailBtn = card.querySelector(".pd-refresh-email");
      if (emailBtn) emailBtn.addEventListener("click", async () => {
        const orig = emailBtn.textContent; emailBtn.disabled = true; emailBtn.textContent = "…";
        try {
          const r = await fetch("/api/curator/papers/redraft", {
            method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
            body: JSON.stringify({ pmid, email_only: true }),
          });
          const d2 = await r.json();
          if (!r.ok) throw new Error(d2.error || "failed");
          loadPaperDrafts();
        } catch { emailBtn.textContent = "failed"; setTimeout(() => { emailBtn.textContent = orig; emailBtn.disabled = false; }, 1800); }
      });
      const sugBtn = card.querySelector(".pd-suggest");
      if (sugBtn) sugBtn.addEventListener("click", async () => {
        const m = card.querySelector(".pd-suggest-msg");
        sugBtn.disabled = true; m.style.color = "#475569"; m.textContent = "Looking up terms…";
        const { ok, d: res } = await curatorApi("/api/curator/papers/suggest-terms", { pmid: sugBtn.dataset.pmid });
        if (!ok) { sugBtn.disabled = false; m.style.color = "#b91c1c"; m.textContent = (res && res.error) || "Could not suggest terms."; return; }
        await loadPaperDrafts();
        const after = document.querySelector(`.paper-draft[data-pmid="${pmid}"] .pd-suggest-msg`);
        if (after) {
          after.style.color = "#047857";
          after.textContent = `${res.suggested} suggested, ${res.no_term} without a term`
            + (res.unanswered ? `, ${res.unanswered} not answered` : "") + (res.held_back ? `, ${res.held_back} held back and not sent` : "") + ".";
        }
      });
      const redraftBtn = card.querySelector(".pd-redraft");
      if (redraftBtn) redraftBtn.addEventListener("click", async () => {
        // The replaced draft is kept, but imported whole-paper curation is
        // usually the better one, so ask before superseding it.
        if (redraftBtn.dataset.imported === "1" &&
            !confirm("This paper holds imported whole-paper curation.\n\n"
              + "Redrafting makes a fresh AI draft in its place. The imported one is kept below it as an earlier draft.\n\nRedraft anyway?")) return;
        const orig = redraftBtn.textContent; redraftBtn.disabled = true; redraftBtn.textContent = "Getting full text and redrafting…";
        try {
          const r = await fetch("/api/curator/papers/redraft", {
            method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
            body: JSON.stringify({ pmid }),
          });
          const d2 = await r.json();
          if (!r.ok) {
            if (d2.needs_fulltext) loadPaperDrafts();   // show what the fetch found
            throw new Error(d2.error || "failed");
          }
          loadPaperDrafts();
        } catch (e) { redraftBtn.textContent = orig; redraftBtn.disabled = false; alert((e && e.message) || "Could not redraft. Nothing was changed."); }
      });
      card.querySelectorAll(".pd-addsum").forEach((b) => b.addEventListener("click", async () => {
        const gene = b.dataset.gene, sentence = b.dataset.sentence, refpmid = b.dataset.pmid;
        const orig = b.textContent; b.disabled = true; b.textContent = "Adding…";
        try {
          const gc = await fetch(`/api/gene-card?id=${encodeURIComponent(gene)}`).then((r) => r.json());
          if (!gc || !gc.ddb) throw new Error(`no gene ${gene}`);
          const r = await fetch("/api/curator/append-summary", {
            method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${curatorToken}` },
            body: JSON.stringify({ ddb: gc.ddb, sentence, pmid: refpmid }),
          });
          const d2 = await r.json();
          if (!r.ok) throw new Error(d2.error || "failed");
          b.textContent = `✓ added to ${gene}`; b.style.borderColor = "#10b981"; b.style.color = "#047857";
        } catch (e) {
          b.textContent = "failed"; setTimeout(() => { b.textContent = orig; b.disabled = false; }, 1800);
        }
      }));
    });
  } catch { el.innerHTML = `<p class="notice muted" style="font-size:13px">Could not load drafts.</p>`; }
}

// Pull the author email out of the rendered corresponding line (best-effort for mailto).
function paperDraftEmail(card) {
  const m = (card.querySelector(".muted") || {}).textContent || "";
  const e = m.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  return e ? e[0] : "";
}

async function loadCurQueue() {
  const el = document.getElementById("cur-queue");
  if (!el) return;
  try {
    const r = await fetch("/api/curator/queue", { headers: { Authorization: `Bearer ${curatorToken}` } });
    if (!r.ok) { el.innerHTML = `<p class="notice muted">Could not load submissions (session may have expired).</p>`; return; }
    const items = (await r.json()).filter((x) => x.status === "pending");
    if (!items.length) { el.innerHTML = `<p class="notice muted">No pending community submissions.</p>`; return; }
    el.innerHTML = items.map((it) => `
      <div class="data-block" style="margin-bottom:10px">
        <div class="kv" style="font-size:13px">
          <span>Gene</span><strong>${escapeHtml(it.gene || "")} ${it.ddb ? `(${escapeHtml(it.ddb)})` : `<span style="color:#b91c1c">— no DDB id, can't approve</span>`}</strong>
          <span>From</span><strong>${escapeHtml(it.submitter_name || "")}</strong>
        </div>
        <p style="font-size:13px;white-space:pre-wrap;margin:6px 0">${escapeHtml(it.summary || "")}</p>
        ${it.pmids ? `<p style="font-size:12px;color:var(--muted)">PMIDs: ${escapeHtml(it.pmids)}</p>` : ""}
        <div style="display:flex;gap:8px;margin-top:6px">
          <button type="button" class="cur-approve" data-cid="${escapeHtml(it.id)}"${it.ddb ? "" : " disabled"}>Approve → corpus</button>
          <button type="button" class="cur-reject" data-cid="${escapeHtml(it.id)}">Reject</button>
        </div>
      </div>`).join("");
  } catch { el.innerHTML = `<p class="notice muted">Could not load submissions.</p>`; }
}

function renderExpressionPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Analysis</p>
          <h2>Compare gene expression</h2>
          <p>Overlay the developmental RNA-seq profiles (Rosengarten et al. 2015 time course) of several genes to compare candidates at a glance.</p>
        </div>
      </header>
      <div class="record-body">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
          <input id="expr-genes" aria-label="Genes to compare" placeholder="genes — e.g. mhcA acaA carA rasG pkaC" style="${FIELD};min-width:min(340px,100%);flex:1">
          <button type="button" id="expr-run">Plot</button>
        </div>
        <div data-expr-results style="margin-top:12px"><canvas id="expr-chart" height="120" hidden></canvas></div>
      </div>
    </article>`;
}

function initExpressionCompare() {
  const b = document.getElementById("expr-run");
  if (b) b.addEventListener("click", runExpressionCompare);
}

let exprChart = null;
async function runExpressionCompare() {
  const out = document.querySelector("[data-expr-results]");
  const raw = (document.getElementById("expr-genes").value || "").trim();
  if (!raw) { out.innerHTML = `<p class="notice">Enter one or more genes.</p>`; return; }
  out.innerHTML = loadingHTML("Loading expression…");
  let data;
  try {
    data = await (await fetch(`/api/expression?genes=${encodeURIComponent(raw)}`)).json();
    if (data.error) throw new Error(data.error);
  } catch { out.innerHTML = `<p class="notice">Could not load expression data.</p>`; return; }
  if (!data.series || !data.series.length) {
    out.innerHTML = `<p class="notice">No expression data for those genes.${data.unmatched && data.unmatched.length ? " Unrecognized: " + escapeHtml(data.unmatched.join(", ")) : ""}</p>`;
    return;
  }
  const palette = ["#0b746a", "#be123c", "#047857", "#b45309", "#6b2fb3", "#0891b2", "#9d174d", "#1d4ed8"];
  out.innerHTML = `<canvas id="expr-chart" height="120"></canvas>${data.unmatched && data.unmatched.length ? `<p style="font-size:.75rem;color:var(--muted,#6b7280);margin-top:6px">Not recognized: ${escapeHtml(data.unmatched.join(", "))}</p>` : ""}`;
  const draw = () => {
    if (!window.Chart) return;
    if (exprChart) exprChart.destroy();
    exprChart = new Chart(document.getElementById("expr-chart"), {
      type: "line",
      data: {
        datasets: data.series.map((s, i) => ({
          label: s.symbol,
          // {x: hours, y: RPKM} on a linear axis so intervals match real time.
          data: s.values.map((v, j) => ({ x: data.timepoints[j], y: v })),
          borderColor: palette[i % palette.length],
          backgroundColor: palette[i % palette.length] + "22",
          tension: 0.3, pointRadius: 3, fill: false,
        })),
      },
      options: { responsive: true, maintainAspectRatio: true,
        scales: { y: { title: { display: true, text: "RPKM" } },
                  x: { type: "linear", title: { display: true, text: "Development (h)" }, ticks: { callback: (v) => `${v}h` } } } },
    });
  };
  if (window.Chart) { draw(); } else {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js";
    s.onload = draw;
    document.head.appendChild(s);
  }
}

const FIELD = "padding:8px 10px;border:1px solid var(--line,#d7dee0);border-radius:8px";
function renderLabPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Lab tools</p>
          <h2>Molecular biology tools</h2>
          <p>Design reagents for <em>Dictyostelium</em>: CRISPR guides and qPCR primers for a gene; codon-optimize a sequence for expression in <em>Dictyostelium</em>, <em>E. coli</em>, or human cells; map restriction sites; and find ORFs. Computational suggestions — validate before use.</p>
        </div>
      </header>
      <div class="record-body">
        <h3>CRISPR guide RNAs <span style="font-size:.75rem;font-weight:500;color:var(--muted,#6b7280)">— SpCas9 (NGG), genome off-target checked</span></h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
          <input id="crispr-gene" aria-label="Gene symbol or DDB_G id" placeholder="gene symbol or DDB_G id (e.g. cln5)" style="${FIELD};min-width:260px">
          <button type="button" id="crispr-run">Design guides</button>
        </div>
        <div data-crispr-results style="margin-bottom:22px"></div>

        <h3>qPCR primers <span style="font-size:.75rem;font-weight:500;color:var(--muted,#6b7280)">— over the cDNA</span></h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:8px">
          <input id="primer-gene" aria-label="Gene symbol or DDB_G id" placeholder="gene symbol or DDB_G id" style="${FIELD};min-width:260px">
          <label style="font-size:.8125rem;color:var(--muted,#6b7280)">Product size (bp):
            <input id="primer-pmin" type="number" min="50" max="1000" value="90" aria-label="Minimum product size (bp)" style="${FIELD};width:74px">
            <span style="color:var(--muted,#9ca3af)">–</span>
            <input id="primer-pmax" type="number" min="50" max="2000" value="200" aria-label="Maximum product size (bp)" style="${FIELD};width:74px">
          </label>
          <button type="button" id="primer-run">Design primers</button>
        </div>
        <div data-primer-results style="margin-bottom:22px"></div>

        <h3>Codon optimizer <span style="font-size:.75rem;font-weight:500;color:var(--muted,#6b7280)">— for heterologous expression</span></h3>
        <textarea id="codon-seq" aria-label="Sequence to optimize" rows="4" placeholder="Paste a protein (MFLIK…) or coding DNA sequence" style="width:100%;font-family:ui-monospace,Menlo,monospace;font-size:.8125rem;${FIELD};resize:vertical"></textarea>
        <div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <label style="font-size:.8125rem;color:var(--muted,#6b7280)">Optimize for
            <select id="codon-organism" style="${FIELD};margin-left:4px">
              <option value="dicty">Dictyostelium (AT-rich)</option>
              <option value="ecoli">E. coli K-12</option>
              <option value="human">Human cells</option>
            </select>
          </label>
          <button type="button" id="codon-run">Optimize</button>
        </div>
        <div data-codon-results style="margin-top:12px"></div>

        <h3 style="margin-top:24px">Restriction sites <span style="font-size:.75rem;font-weight:500;color:var(--muted,#6b7280)">— common cloning enzymes</span></h3>
        <textarea id="re-seq" aria-label="DNA sequence to scan for restriction sites" rows="3" placeholder="Paste a DNA sequence (e.g. a CDS or insert)" style="width:100%;font-family:ui-monospace,Menlo,monospace;font-size:.8125rem;${FIELD};resize:vertical"></textarea>
        <div style="margin-top:8px"><button type="button" id="re-run">Find sites</button></div>
        <div data-re-results style="margin-top:12px"></div>

        <h3 style="margin-top:24px">ORF finder &amp; translation <span style="font-size:.75rem;font-weight:500;color:var(--muted,#6b7280)">— six-frame, ATG→stop, ≥30 aa</span></h3>
        <textarea id="orf-seq" aria-label="DNA sequence to find ORFs in" rows="3" placeholder="Paste a DNA sequence" style="width:100%;font-family:ui-monospace,Menlo,monospace;font-size:.8125rem;${FIELD};resize:vertical"></textarea>
        <div style="margin-top:8px"><button type="button" id="orf-run">Find ORFs</button></div>
        <div data-orf-results style="margin-top:12px"></div>
      </div>
    </article>`;
}

async function resolveGeneToDDB(input) {
  const t = (input || "").trim();
  if (/^DDB_G\d+$/i.test(t)) return t.toUpperCase();
  if (!t) return null;
  try {
    const r = await fetch(`/api/gene/${encodeURIComponent(t)}`);
    if (!r.ok) return null;
    const g = await r.json();
    return g.ddb || g.veupath || null;
  } catch { return null; }
}

function initLab() {
  const on = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener("click", fn); };
  on("crispr-run", runLabCrispr);
  on("primer-run", runLabPrimers);
  on("codon-run", runLabCodon);
  on("re-run", runLabRestriction);
  on("orf-run", runLabOrf);
}

async function runLabRestriction() {
  const out = document.querySelector("[data-re-results]");
  const seq = document.getElementById("re-seq").value.trim();
  if (!seq) { out.innerHTML = `<p class="notice">Paste a DNA sequence.</p>`; return; }
  out.innerHTML = loadingHTML("Scanning for sites…");
  try {
    const r = await (await fetch("/api/restriction", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ seq }) })).json();
    if (r.error || !Array.isArray(r.enzymes)) { out.innerHTML = `<p class="notice">${escapeHtml(r.error || "Could not scan that sequence.")}</p>`; return; }
    const cutters = r.enzymes.filter((e) => e.count > 0);
    const noncut = r.enzymes.filter((e) => e.count === 0).map((e) => e.enzyme);
    const td = "padding:5px 8px";
    out.innerHTML = `
      <p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">${r.length} bp · ${cutters.length} enzyme${cutters.length === 1 ? "" : "s"} cut · ${noncut.length} don't</p>
      ${cutters.length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.8125rem">
        <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)"><th style="${td}">Enzyme</th><th style="${td}">Site</th><th style="${td}">Cuts</th><th style="${td}">Positions (1-based)</th></tr></thead>
        <tbody>${cutters.map((e) => `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
          <td style="${td}"><strong>${e.enzyme}</strong></td><td style="${td};font-family:ui-monospace,Menlo,monospace">${e.site}</td>
          <td style="${td}">${e.count}</td><td style="${td}">${e.positions.join(", ")}</td></tr>`).join("")}</tbody></table></div>` : `<p class="notice muted">None of the listed enzymes cut this sequence.</p>`}
      ${noncut.length ? `<p style="font-size:.75rem;color:#047857;margin-top:8px"><strong>Non-cutters</strong> (usable as cloning sites): ${noncut.join(", ")}</p>` : ""}`;
  } catch { out.innerHTML = `<p class="notice">Scan failed.</p>`; }
}

async function runLabOrf() {
  const out = document.querySelector("[data-orf-results]");
  const seq = document.getElementById("orf-seq").value.trim();
  if (!seq) { out.innerHTML = `<p class="notice">Paste a DNA sequence.</p>`; return; }
  out.innerHTML = loadingHTML("Finding ORFs…");
  try {
    const r = await (await fetch("/api/orf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ seq }) })).json();
    if (r.error || !Array.isArray(r.orfs)) { out.innerHTML = `<p class="notice">${escapeHtml(r.error || "Could not scan that sequence.")}</p>`; return; }
    if (!r.orfs.length) { out.innerHTML = `<p class="notice">No ORFs ≥30 aa found in any frame.</p>`; return; }
    const td = "padding:5px 8px";
    out.innerHTML = `
      <p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">${r.length} bp · ${r.orf_count} ORF${r.orf_count === 1 ? "" : "s"} ≥30 aa · showing longest ${r.orfs.length}</p>
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.8125rem">
        <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)"><th style="${td}">Strand</th><th style="${td}">Frame</th><th style="${td}">Span (nt)</th><th style="${td}">Length</th><th style="${td}">Protein</th></tr></thead>
        <tbody>${r.orfs.map((o) => `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
          <td style="${td}">${o.strand}</td><td style="${td}">${o.frame}</td><td style="${td}">${o.start}–${o.end}</td><td style="${td}">${o.length_aa} aa</td>
          <td style="${td};font-family:ui-monospace,Menlo,monospace" title="${escapeHtml(o.protein)}">${escapeHtml(o.protein.length > 40 ? o.protein.slice(0, 40) + "…" : o.protein)}</td></tr>`).join("")}</tbody></table></div>
      <p style="font-size:.72rem;color:var(--muted,#6b7280);margin-top:6px">Hover a protein to see the full translation. Longest ORF first.</p>`;
  } catch { out.innerHTML = `<p class="notice">ORF search failed.</p>`; }
}

// Result tables shared by the Lab tools page and the gene-record Lab reagents
// section — both hit /api/crispr and /api/primers, only the gene source differs.
function crisprTableHTML(g) {
  if (!g.length) return `<p class="notice">No guides found.</p>`;
  return `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
        <th style="padding:5px 8px">Protospacer (5′→3′)</th><th style="padding:5px 8px">PAM</th><th style="padding:5px 8px">Strand</th><th style="padding:5px 8px">Pos</th><th style="padding:5px 8px">GC</th><th style="padding:5px 8px" title="genome off-target sites">Off-tgt</th><th style="padding:5px 8px">Score</th></tr></thead>
      <tbody>${g.slice(0, 15).map((x) => `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
        <td style="padding:5px 8px;font-family:ui-monospace,Menlo,monospace">${x.protospacer}${x.poly_t ? ` <span title="poly-T (Pol III terminator)" style="color:#b45309">⚠</span>` : ""}</td>
        <td style="padding:5px 8px;font-family:ui-monospace,Menlo,monospace">${x.pam}</td><td style="padding:5px 8px">${x.strand}</td>
        <td style="padding:5px 8px">${x.position}</td><td style="padding:5px 8px">${(x.gc * 100).toFixed(0)}%</td>
        <td style="padding:5px 8px${x.off_targets ? ";color:#be123c" : ""}">${x.off_targets ?? "—"}</td><td style="padding:5px 8px">${x.score}</td></tr>`).join("")}</tbody></table></div>
      <p style="font-size:.72rem;color:var(--muted,#6b7280);margin-top:6px">Off-target = additional near-perfect genomic sites (blastn-short). Ranked by off-target then on-target score. Verify experimentally.</p>`;
}

function primerTableHTML(p) {
  if (!p.length) return `<p class="notice">No primer pairs met the criteria for this transcript.</p>`;
  return `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
        <th style="padding:5px 8px">Forward (5′→3′)</th><th style="padding:5px 8px">Reverse (5′→3′)</th><th style="padding:5px 8px">Product</th><th style="padding:5px 8px">Tm F/R</th></tr></thead>
      <tbody>${p.map((x) => `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
        <td style="padding:5px 8px;font-family:ui-monospace,Menlo,monospace">${x.forward}</td>
        <td style="padding:5px 8px;font-family:ui-monospace,Menlo,monospace">${x.reverse}</td>
        <td style="padding:5px 8px">${x.product} bp</td><td style="padding:5px 8px">${x.fwd_tm}/${x.rev_tm}°C</td></tr>`).join("")}</tbody></table></div>`;
}

// Run the CRISPR/primer designers for a known DDB_G id, rendering into `out`.
async function fetchCrisprInto(ddb, out) {
  out.innerHTML = loadingHTML("Scanning for guides…");
  try {
    const data = await (await fetch(`/api/crispr?ddb=${encodeURIComponent(ddb)}`)).json();
    out.innerHTML = crisprTableHTML(data.guides || []);
  } catch { out.innerHTML = `<p class="notice">Guide design failed.</p>`; }
}

async function fetchPrimersInto(ddb, out, opts) {
  out.innerHTML = loadingHTML("Designing primers…");
  const qs = opts && (opts.pmin || opts.pmax)
    ? `&pmin=${encodeURIComponent(opts.pmin || 90)}&pmax=${encodeURIComponent(opts.pmax || 200)}` : "";
  try {
    const data = await (await fetch(`/api/primers?ddb=${encodeURIComponent(ddb)}${qs}`)).json();
    out.innerHTML = primerTableHTML(data.primers || []);
  } catch { out.innerHTML = `<p class="notice">Primer design failed.</p>`; }
}

async function runLabCrispr() {
  const out = document.querySelector("[data-crispr-results]");
  out.innerHTML = loadingHTML("Resolving gene and scanning for guides…");
  const ddb = await resolveGeneToDDB(document.getElementById("crispr-gene").value);
  if (!ddb) { out.innerHTML = `<p class="notice">Gene not found.</p>`; return; }
  await fetchCrisprInto(ddb, out);
}

async function runLabPrimers() {
  const out = document.querySelector("[data-primer-results]");
  out.innerHTML = loadingHTML("Resolving gene and designing primers…");
  const ddb = await resolveGeneToDDB(document.getElementById("primer-gene").value);
  if (!ddb) { out.innerHTML = `<p class="notice">Gene not found.</p>`; return; }
  const pmin = (document.getElementById("primer-pmin") || {}).value;
  const pmax = (document.getElementById("primer-pmax") || {}).value;
  await fetchPrimersInto(ddb, out, { pmin, pmax });
}

// Wire the on-demand Lab reagents buttons on a gene record's Summary tab.
// The record already knows its DDB_G id, so no gene resolution is needed.
function initRecordLabTools(gene) {
  const ddb = gene.veupath;
  if (!ddb || !/^DDB_G\d+$/.test(ddb)) return;
  const cb = document.querySelector("[data-record-crispr-run]");
  if (cb) cb.addEventListener("click", () => fetchCrisprInto(ddb, document.querySelector("[data-record-crispr-results]")));
  const pb = document.querySelector("[data-record-primer-run]");
  if (pb) pb.addEventListener("click", () => {
    const pmin = (document.getElementById("record-pmin") || {}).value;
    const pmax = (document.getElementById("record-pmax") || {}).value;
    fetchPrimersInto(ddb, document.querySelector("[data-record-primer-results]"), { pmin, pmax });
  });
}

const CODON_ORGANISM_LABELS = { dicty: "Dictyostelium", ecoli: "E. coli K-12", human: "Human cells" };
async function runLabCodon() {
  const out = document.querySelector("[data-codon-results]");
  const seq = document.getElementById("codon-seq").value.trim();
  const sel = document.getElementById("codon-organism");
  const organism = sel ? sel.value : "dicty";
  if (!seq) { out.innerHTML = `<p class="notice">Paste a sequence.</p>`; return; }
  out.innerHTML = loadingHTML("Optimizing…");
  try {
    const r = await (await fetch("/api/codon-optimize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ seq, organism }) })).json();
    if (r.error) { out.innerHTML = `<p class="notice">${escapeHtml(r.error)}</p>`; return; }
    const label = CODON_ORGANISM_LABELS[r.organism] || r.organism;
    out.innerHTML = `
      <p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">Optimized for <strong>${escapeHtml(label)}</strong> · ${r.length_aa} aa · GC ${(r.optimized_gc * 100).toFixed(0)}%${r.input_was_dna && r.input_cai != null ? ` · input CAI ${r.input_cai}` : ""}</p>
      <textarea readonly aria-label="Optimized DNA sequence" rows="4" style="width:100%;font-family:ui-monospace,Menlo,monospace;font-size:.8125rem;${FIELD}">${escapeHtml(r.optimized_dna)}</textarea>`;
  } catch { out.innerHTML = `<p class="notice">Optimization failed.</p>`; }
}

function renderAPIPage() {
  const get = (path, desc, params) => `
    <li style="margin-bottom:14px">
      <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap">
        <span style="font-size:0.7rem;font-weight:700;color:#047857;background:#ecfdf5;border-radius:4px;padding:2px 6px">GET</span>
        <code style="font-size:0.8125rem">${escapeHtml(path)}</code>
        <a class="text-link" href="${escapeHtml(path)}" target="_blank" rel="noopener" style="font-size:0.75rem">try it →</a>
      </div>
      <p style="margin:4px 0 0;font-size:0.8125rem;color:var(--muted,#6b7280)">${desc}${params ? ` <span style="color:#9ca3af">· ${escapeHtml(params)}</span>` : ""}</p>
    </li>`;
  const post = (path, desc, body) => `
    <li style="margin-bottom:14px">
      <div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap">
        <span style="font-size:0.7rem;font-weight:700;color:#b45309;background:#fffbeb;border-radius:4px;padding:2px 6px">POST</span>
        <code style="font-size:0.8125rem">${escapeHtml(path)}</code>
      </div>
      <p style="margin:4px 0 4px;font-size:0.8125rem;color:var(--muted,#6b7280)">${desc}</p>
      <pre style="margin:0;background:var(--soft,#f1f5f4);border-radius:6px;padding:8px 10px;font-size:0.75rem;overflow-x:auto">${escapeHtml(body)}</pre>
    </li>`;
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Developers</p>
          <h2>REST API</h2>
          <p>A small JSON API over the same data the site uses. All responses are JSON with <code>Access-Control-Allow-Origin: *</code> (usable from other sites and notebooks). Base URL is this site's origin. No key or auth needed for the read endpoints below.</p>
        </div>
      </header>
      <div class="record-body">
        <h3>Records &amp; search</h3>
        <ul style="list-style:none;padding:0">
          ${get("/api/gene/mhcA", "Full gene record. Accepts a gene symbol or DDB_G id.", "/api/gene/{symbol|DDB_G id}")}
          ${get("/api/search?q=myosin", "Search genes by symbol, name, or description.", "q=term · limit (1–200, default 25)")}
          ${get("/api/phenotype-search?q=chemotaxis", "Find genes by curated mutant phenotype.", "q=term · limit (1–200, default 40)")}
          ${get("/api/go/GO:0006914", "Genes annotated to a GO term.", "/api/go/{GO:id}")}
          ${get("/api/strain/DBS0236830", "Strain record (gene + curated phenotypes).", "/api/strain/{DBS id}")}
          ${get("/api/data-status", "Dataset versions and last-refresh provenance.", "")}
        </ul>
        <h3>Sequence, structure &amp; domains</h3>
        <ul style="list-style:none;padding:0">
          ${get("/api/sequence?ddb=DDB_G0286355&type=protein&symbol=mhcA", "FASTA sequence download.", "type=genomic|cdna|protein")}
          ${get("/api/domains?acc=P08799", "InterPro/Pfam domain architecture for a UniProt accession.", "acc=UniProt accession")}
          ${get("/api/alphafold/P08799", "AlphaFold structure (PDB), proxied from EBI.", "/api/alphafold/{UniProt}")}
        </ul>
        <h3>Analysis (POST JSON)</h3>
        <ul style="list-style:none;padding:0">
          ${post("/api/enrichment", "GO-term or phenotype over-representation (hypergeometric + BH FDR).", 'curl -X POST {origin}/api/enrichment \\\n  -H "Content-Type: application/json" \\\n  -d \'{"genes":["mhcA","abpC","racE"],"set":"go","min_study":2}\'')}
          ${post("/api/blast", "Local BLAST against the bundled genomes. blastn/tblastn take a genome id (or database=all for every species); blastp searches the D. discoideum AX4 proteome (database=d-discoideum-ax4-prot). D. discoideum hits map to their gene.", 'curl -X POST {origin}/api/blast \\\n  -H "Content-Type: application/json" \\\n  -d \'{"program":"blastp","database":"d-discoideum-ax4-prot","query":">q\\nMSEEVVA..."}\'')}
        </ul>
        <p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:8px">Curator/write endpoints (upload, login, submit) exist but require authentication and aren't part of the public API.</p>
      </div>
    </article>`;
}

function renderEnrichmentPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Analysis</p>
          <h2>Enrichment analysis</h2>
          <p>Paste a list of genes (symbols like <em>mhcA</em>, DDB_G ids, or UniProt accessions, separated by spaces, commas, or new lines) to find <strong>GO terms</strong>, curated <strong>mutant phenotypes</strong>, or <strong>KEGG pathways</strong> that are statistically over-represented — useful for interpreting a hit list from RNA-seq, proteomics, or a screen. Hypergeometric test against all annotated <em>D. discoideum</em> genes, with Benjamini–Hochberg FDR. Or switch to <strong>GO-slim mapping</strong> to bucket the list into high-level functional categories.</p>
        </div>
      </header>
      <div class="record-body">
        <form id="enrich-form">
          <textarea id="enrich-genes" rows="6" aria-label="Gene list — symbols or DDB_G ids, space- or newline-separated" placeholder="mhcA acaA carA rasG pkaC gbpC&#10;DDB_G0286509" style="width:100%;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.875rem;padding:10px;border:1px solid var(--line,#d7dee0);border-radius:8px;resize:vertical"></textarea>
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:10px">
            <button type="submit">Run enrichment</button>
            <label style="font-size:0.8125rem;color:var(--muted,#6b7280)">analyze
              <select id="enrich-set" aria-label="Analysis type: GO terms, phenotypes, or KEGG pathways" style="margin-left:4px;padding:4px 6px;border:1px solid var(--line,#d7dee0);border-radius:6px">
                <option value="go">GO enrichment</option>
                <option value="phenotype">Phenotypes</option>
                <option value="kegg">KEGG pathways</option>
                <option value="goslim">GO-slim mapping</option>
              </select>
            </label>
            <label style="font-size:0.8125rem;color:var(--muted,#6b7280)">min genes per term
              <input id="enrich-min" type="number" min="1" max="50" value="2" style="width:56px;margin-left:4px;padding:4px 6px;border:1px solid var(--line,#d7dee0);border-radius:6px">
            </label>
            <label style="font-size:0.8125rem;color:var(--muted,#6b7280)" title="Also count the AI, Gomer Lab (I-TASSER), author-submitted, and community layers, in both the gene list and the background so the test stays valid. GO enrichment only."><input type="checkbox" id="enrich-predicted" style="margin-right:4px">include uncurated (AI, Gomer Lab annotations, author, community)</label>
            <label style="font-size:0.8125rem;color:var(--muted,#6b7280)" title="Minimum I-TASSER confidence score for Gomer Lab annotation GO terms">Gomer Lab annotations cutoff
              <select id="enrich-gomer-min" style="margin-left:4px;padding:4px 6px;border:1px solid var(--line,#d7dee0);border-radius:6px">
                <option value="0.4">0.4</option><option value="0.5" selected>0.5</option><option value="0.6">0.6</option>
              </select>
            </label>
            <button type="button" id="enrich-example" class="text-link" style="background:none;border:none;cursor:pointer;color:var(--teal-dark)">Load an example</button>
          </div>
        </form>
        <div id="enrich-results" style="margin-top:18px"></div>
      </div>
    </article>`;
}

function initEnrichment() {
  const form = document.getElementById("enrich-form");
  const example = document.getElementById("enrich-example");
  if (example) example.addEventListener("click", () => {
    document.getElementById("enrich-genes").value =
      "abpA abpC corA ctxA ctxB fimA sevA proA proB myoB racE limE forH arpB cofA myoI";
  });
  if (form) form.addEventListener("submit", (e) => { e.preventDefault(); runEnrichment(); });
}

async function runEnrichment() {
  const out = document.getElementById("enrich-results");
  const raw = document.getElementById("enrich-genes").value.trim();
  const setVal = (document.getElementById("enrich-set") || {}).value;
  const set = ["phenotype", "kegg", "goslim"].includes(setVal) ? setVal : "go";
  const minStudy = Math.max(1, Math.min(50, parseInt(document.getElementById("enrich-min").value, 10) || 2));
  if (!raw) { out.innerHTML = `<p class="notice">Enter at least one gene.</p>`; return; }
  const genes = raw.split(/[\s,]+/).filter(Boolean);
  if (set === "goslim") { runGoslim(genes, out); return; }
  const what = { phenotype: "phenotype annotations", kegg: "KEGG pathways" }[set] || "the GO annotation";
  out.innerHTML = `<p class="notice muted">Testing ${genes.length} gene${genes.length === 1 ? "" : "s"} against ${what}…</p>`;
  try {
    const res = await fetch("/api/enrichment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ genes, min_study: minStudy, set, include_predicted: !!(document.getElementById("enrich-predicted") || {}).checked, gomer_min: parseFloat((document.getElementById("enrich-gomer-min") || {}).value) || 0.5 })
    });
    const data = await res.json();
    if (!res.ok) { out.innerHTML = `<p class="notice">${escapeHtml(data.error || "Enrichment failed.")}</p>`; return; }
    const rows = data.results || [];
    const ASPECT = { P: "biological process", F: "molecular function", C: "cellular component" };
    const head = `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">
      ${data.study_n} of ${genes.length} gene${genes.length === 1 ? "" : "s"} mapped to annotations · background ${data.background_n.toLocaleString()} genes
      ${data.unmatched.length ? ` · <span title="${escapeHtml(data.unmatched.join(", "))}">${data.unmatched.length} not recognized</span>` : ""}</p>`;
    const noun = { phenotype: "phenotypes", kegg: "pathways" }[set] || "GO terms";
    if (!rows.length) { out.innerHTML = head + `<p class="notice">No ${noun} reached the threshold for this list.</p>`; return; }
    const cols = set === "go"
      ? `<th style="padding:6px 8px">GO term</th><th style="padding:6px 8px">Aspect</th>`
      : `<th style="padding:6px 8px">${set === "kegg" ? "Pathway" : "Phenotype"}</th>`;
    out.innerHTML = head + `
      <div style="overflow-x:auto">
      <table class="enrich-table" style="width:100%;border-collapse:collapse;font-size:0.8125rem">
        <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
          ${cols}
          <th style="padding:6px 8px" title="genes in your list with this term / genes tested">In list</th>
          <th style="padding:6px 8px" title="fold over the genome-wide rate">Fold</th>
          <th style="padding:6px 8px">P</th><th style="padding:6px 8px" title="Benjamini–Hochberg FDR">q (FDR)</th>
        </tr></thead>
        <tbody>
          ${rows.map((t) => {
            const sig = t.q_value < 0.05;
            const label = set === "go"
              ? `<td style="padding:6px 8px"><a class="text-link" href="/go/${escapeHtml(t.id)}">${t.name ? escapeHtml(t.name) : `<span style="color:var(--muted,#6b7280)">${escapeHtml(t.id)}</span>`}</a></td><td style="padding:6px 8px">${ASPECT[t.aspect] || t.aspect}</td>`
              : set === "kegg"
                ? `<td style="padding:6px 8px"><a class="text-link" href="https://www.kegg.jp/pathway/${escapeHtml(t.id)}" target="_blank" rel="noopener">${escapeHtml(t.term)}</a></td>`
                : `<td style="padding:6px 8px">${escapeHtml(t.term)}</td>`;
            return `<tr style="border-bottom:1px solid var(--line,#eef2f3)${sig ? "" : ";opacity:.6"}">
              ${label}
              <td style="padding:6px 8px">${t.study_count}/${t.study_n}</td>
              <td style="padding:6px 8px">${t.fold_enrichment != null ? t.fold_enrichment + "×" : "—"}</td>
              <td style="padding:6px 8px">${t.p_value.toExponential(1)}</td>
              <td style="padding:6px 8px">${t.q_value.toExponential(1)}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table></div>
      <p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:8px">Rows with FDR ≥ 0.05 are dimmed.${set === "go" ? " Term names link to the GO browser." : set === "kegg" ? " Pathway names link to KEGG." : ""}</p>`;
  } catch {
    out.innerHTML = `<p class="notice">Could not reach the enrichment service.</p>`;
  }
}

// GO-slim mapping: not a statistical test, just how many of the list fall into
// each high-level GO-slim category (SGD's GO Slim Mapper equivalent).
async function runGoslim(genes, out) {
  out.innerHTML = `<p class="notice muted">Mapping ${genes.length} gene${genes.length === 1 ? "" : "s"} onto GO-slim categories…</p>`;
  try {
    const res = await fetch("/api/enrichment", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ genes, set: "goslim" }),
    });
    const data = await res.json();
    if (!res.ok) { out.innerHTML = `<p class="notice">${escapeHtml(data.error || "GO-slim mapping failed.")}</p>`; return; }
    const rows = data.results || [];
    const head = `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">
      ${data.mapped_n} of ${genes.length} gene${genes.length === 1 ? "" : "s"} carry GO-slim assignments
      ${data.unmatched.length ? ` · <span title="${escapeHtml(data.unmatched.join(", "))}">${data.unmatched.length} not recognized</span>` : ""}</p>`;
    if (!rows.length) { out.innerHTML = head + `<p class="notice">None of those genes have GO-slim assignments.</p>`; return; }
    const td = "padding:6px 8px";
    out.innerHTML = head + `
      <div style="overflow-x:auto"><table class="enrich-table" style="width:100%;border-collapse:collapse;font-size:0.8125rem">
        <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
          <th style="${td}">GO-slim category</th><th style="${td}">Aspect</th>
          <th style="${td}" title="genes in your list mapped to this category">Genes</th></tr></thead>
        <tbody>${rows.map((r) => `
          <tr style="border-bottom:1px solid var(--line,#eef2f3)">
            <td style="${td}"><a class="text-link" href="/go/${escapeHtml(r.id)}">${escapeHtml(r.name)}</a></td>
            <td style="${td};color:var(--muted,#6b7280)">${escapeHtml(r.aspect_label)}</td>
            <td style="${td}"><span title="${escapeHtml((r.genes || []).join(", "))}">${r.count}</span></td>
          </tr>`).join("")}</tbody>
      </table></div>
      <p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:8px">Counts are genes from your list in each dictyBase GO-slim bucket (a gene can fall in several). Hover a count to see the genes. Category names link to the GO browser.</p>`;
  } catch {
    out.innerHTML = `<p class="notice">Could not reach the GO-slim service.</p>`;
  }
}

// Batch gene annotator (SimpleMine-style): paste a list, pick columns, get one
// row per gene from the data the site already serves, downloadable as TSV.
const BATCH_COLS = [
  ["symbol", "Symbol", true], ["name", "Name", true], ["ddb_g", "DDB_G", true],
  ["ncbi", "NCBI Gene", false], ["synonyms", "Synonyms", false],
  ["go", "GO terms", true], ["phenotypes", "Phenotypes", true],
  ["human_ortholog", "Human ortholog", true], ["disease", "Disease", true],
  ["expression_peak", "Expr. peak", false], ["domains", "InterPro domains", false],
];

function renderBatchPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Analysis</p>
        <h2>Batch gene annotator</h2>
        <p>Paste a list of genes (symbols like <em>mhcA</em>, DDB_G ids, or UniProt accessions), choose the columns you want, and get one row per gene: GO, phenotypes, human ortholog and disease, expression peak, and domains. Download the table as TSV for a spreadsheet.</p>
      </div></header>
      <div class="record-body">
        <form id="batch-form">
          <textarea id="batch-genes" rows="6" aria-label="Gene list" placeholder="mhcA racE dagA carA pten gbpC tipA&#10;DDB_G0286509" style="width:100%;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.875rem;padding:10px;border:1px solid var(--line,#d7dee0);border-radius:8px;resize:vertical"></textarea>
          <fieldset style="border:1px solid var(--line,#e5e9ee);border-radius:8px;padding:8px 12px;margin:10px 0">
            <legend style="font-size:0.75rem;color:var(--muted,#6b7280);padding:0 4px">Columns</legend>
            <div style="display:flex;flex-wrap:wrap;gap:10px 16px">
              ${BATCH_COLS.map(([key, label, on]) => `<label style="font-size:0.8125rem;white-space:nowrap"><input type="checkbox" class="batch-col" value="${key}"${on ? " checked" : ""}> ${escapeHtml(label)}</label>`).join("")}
            </div>
          </fieldset>
          <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:0 0 8px">
            <label style="font-size:0.8125rem;color:var(--muted,#6b7280)" title="Fold the AI, Gomer Lab (I-TASSER), author-submitted, and community GO terms into the GO column, marked as predicted."><input type="checkbox" id="batch-predicted" style="margin-right:4px">Include uncurated GO (AI, Gomer Lab annotations, author, community)</label>
            <label style="font-size:0.8125rem;color:var(--muted,#6b7280)" title="Minimum I-TASSER confidence score for Gomer Lab annotation GO terms">Gomer Lab annotations cutoff
              <select id="batch-gomer-min" style="margin-left:4px;padding:4px 6px;border:1px solid var(--line,#d7dee0);border-radius:6px">
                <option value="0.4">0.4</option><option value="0.5" selected>0.5</option><option value="0.6">0.6</option>
              </select>
            </label>
          </div>
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
            <button type="submit">Annotate</button>
            <button type="button" id="batch-example" class="text-link" style="background:none;border:none;cursor:pointer;color:var(--teal-dark)">Load an example</button>
            <button type="button" id="batch-tsv" hidden>⬇ Download TSV</button>
          </div>
        </form>
        <div id="batch-results" style="margin-top:18px"></div>
      </div>
    </article>`;
}

let batchLast = null;   // {columns, rows} of the most recent run, for TSV export

function initBatch() {
  const form = document.getElementById("batch-form");
  const example = document.getElementById("batch-example");
  const tsv = document.getElementById("batch-tsv");
  if (example) example.addEventListener("click", () => {
    document.getElementById("batch-genes").value = "mhcA racE dagA carA pten gbpC tipA abpC cofA myoII";
  });
  if (form) form.addEventListener("submit", (e) => { e.preventDefault(); runBatch(); });
  if (tsv) tsv.addEventListener("click", () => batchDownloadTSV());
}

const BATCH_LABEL = Object.fromEntries(BATCH_COLS.map(([k, l]) => [k, l]));

async function runBatch() {
  const out = document.getElementById("batch-results");
  const tsvBtn = document.getElementById("batch-tsv");
  const raw = document.getElementById("batch-genes").value.trim();
  if (!raw) { out.innerHTML = `<p class="notice">Enter at least one gene.</p>`; if (tsvBtn) tsvBtn.hidden = true; return; }
  const genes = raw.split(/[\s,]+/).filter(Boolean);
  const columns = [...document.querySelectorAll(".batch-col:checked")].map((c) => c.value);
  if (!columns.length) { out.innerHTML = `<p class="notice">Pick at least one column.</p>`; return; }
  out.innerHTML = `<p class="notice muted">Annotating ${genes.length} gene${genes.length === 1 ? "" : "s"}…</p>`;
  try {
    const res = await fetch("/api/batch", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ genes, columns, include_predicted: !!(document.getElementById("batch-predicted") || {}).checked, gomer_min: parseFloat((document.getElementById("batch-gomer-min") || {}).value) || 0.5 }),
    });
    const data = await res.json();
    if (!res.ok) { out.innerHTML = `<p class="notice">${escapeHtml(data.error || "Annotation failed.")}</p>`; return; }
    batchLast = { columns: data.columns, rows: data.rows };
    if (tsvBtn) tsvBtn.hidden = !data.rows.length;
    const head = `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">
      ${data.rows.length} of ${genes.length} gene${genes.length === 1 ? "" : "s"} matched
      ${data.unmatched.length ? ` · <span title="${escapeHtml(data.unmatched.join(", "))}">${data.unmatched.length} not recognized</span>` : ""}</p>`;
    if (!data.rows.length) { out.innerHTML = head + `<p class="notice">None of those identifiers matched a Dictyostelium gene.</p>`; return; }
    const td = "padding:6px 8px;vertical-align:top;border-bottom:1px solid var(--line,#eef2f3)";
    out.innerHTML = head + `
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.8125rem">
        <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
          ${data.columns.map((c) => `<th style="padding:6px 8px;white-space:nowrap">${escapeHtml(BATCH_LABEL[c] || c)}</th>`).join("")}
        </tr></thead>
        <tbody>${data.rows.map((r) => `<tr>${data.columns.map((c) => {
          const v = r[c] == null ? "" : String(r[c]);
          if (c === "symbol") return `<td style="${td};white-space:nowrap"><a class="text-link" href="/gene/${encodeURIComponent(v || r.ddb_g)}">${escapeHtml(v || r.ddb_g)}</a></td>`;
          return `<td style="${td}">${escapeHtml(v)}</td>`;
        }).join("")}</tr>`).join("")}</tbody>
      </table></div>`;
  } catch {
    out.innerHTML = `<p class="notice">Could not reach the annotation service.</p>`;
  }
}

function batchDownloadTSV() {
  if (!batchLast || !batchLast.rows.length) return;
  const { columns, rows } = batchLast;
  const esc = (s) => String(s == null ? "" : s).replace(/[\t\r\n]+/g, " ");
  const lines = [columns.map((c) => BATCH_LABEL[c] || c).join("\t")];
  for (const r of rows) lines.push(columns.map((c) => esc(r[c])).join("\t"));
  basketDownload(lines.join("\n") + "\n", "dictybase-gene-annotations.tsv", "text/tab-separated-values");
}

function formatBytes(n) {
  if (!n) return "";
  const mb = n / 1024 / 1024;
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

function genomeOptionsHTML(selected) {
  const sp = Object.entries(LOCAL_BLAST_DBS).map(([id, l]) => `<option value="${id}"${id === selected ? " selected" : ""}>${escapeHtml(l)}</option>`).join("");
  const iso = Object.entries(WILD_ISOLATES).map(([id, l]) => `<option value="${id}">${escapeHtml(l)}</option>`).join("");
  return `<optgroup label="Species">${sp}</optgroup><optgroup label="Wild isolates (Holland*, Ahmed* et al. 2025)">${iso}</optgroup>`;
}

function renderSequenceToolsPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Tools</p>
          <h2>Sequence tools</h2>
          <p>Pull genomic DNA by coordinates, run in-silico PCR against any hosted genome, and align a set of sequences. Works across the sequenced dictyostelids and the wild isolates.</p>
        </div>
      </header>
      <div class="record-body">
        <h3>Retrieve a genomic region</h3>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="reg-genome" aria-label="Genome" style="${FIELD}">${genomeOptionsHTML("d-discoideum-ax4")}</select>
          <input id="reg-chrom" aria-label="Contig" placeholder="contig (e.g. NC_007092.3)" style="${FIELD};min-width:200px">
          <input id="reg-start" aria-label="Start" placeholder="start" inputmode="numeric" style="${FIELD};width:110px">
          <input id="reg-end" aria-label="End" placeholder="end" inputmode="numeric" style="${FIELD};width:110px">
          <select id="reg-strand" aria-label="Strand" style="${FIELD}"><option value="+">+ strand</option><option value="-">− strand</option></select>
          <input id="reg-flank" aria-label="Flank" placeholder="flank bp" inputmode="numeric" value="0" style="${FIELD};width:100px">
          <button type="button" id="reg-run">Get sequence</button>
        </div>
        <div data-region-results style="margin-top:12px"></div>

        <h3 style="margin-top:26px">In-silico PCR</h3>
        <p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 8px">Perfect-match search for amplicons bounded by a primer pair (either orientation).</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select id="pcr-genome" aria-label="Genome" style="${FIELD}">${genomeOptionsHTML("d-discoideum-ax4")}</select>
          <input id="pcr-fwd" aria-label="Forward primer" placeholder="forward primer (5'→3')" style="${FIELD};min-width:240px;font-family:ui-monospace,Menlo,monospace">
          <input id="pcr-rev" aria-label="Reverse primer" placeholder="reverse primer (5'→3')" style="${FIELD};min-width:240px;font-family:ui-monospace,Menlo,monospace">
          <input id="pcr-max" aria-label="Max product size" placeholder="max bp" inputmode="numeric" value="4000" style="${FIELD};width:100px">
          <button type="button" id="pcr-run">Find amplicons</button>
        </div>
        <div data-pcr-results style="margin-top:12px"></div>

        <h3 style="margin-top:26px">Multiple sequence alignment</h3>
        <p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 8px">Paste 2+ sequences in FASTA (protein or DNA). Center-star alignment — best for related sequences (orthologs, isolates).</p>
        <textarea id="aln-input" aria-label="Sequences to align (FASTA)" rows="6" placeholder=">seq1&#10;MSEEVVA…&#10;>seq2&#10;MSEDVVA…" style="width:100%;font-family:ui-monospace,Menlo,monospace;font-size:.8125rem;${FIELD};resize:vertical"></textarea>
        <div style="margin-top:8px"><button type="button" id="aln-run">Align</button></div>
        <div data-aln-results style="margin-top:12px"></div>
      </div>
    </article>`;
}

function initSequenceTools() {
  const wire = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener("click", fn); };
  wire("reg-run", runRegion);
  wire("pcr-run", runIsPcr);
  wire("aln-run", runAlign);
}

async function runRegion() {
  const out = document.querySelector("[data-region-results]");
  const g = document.getElementById("reg-genome").value;
  const chrom = document.getElementById("reg-chrom").value.trim();
  const start = document.getElementById("reg-start").value.trim();
  const end = document.getElementById("reg-end").value.trim();
  const strand = document.getElementById("reg-strand").value;
  const flank = document.getElementById("reg-flank").value.trim() || "0";
  if (!chrom || !start || !end) { out.innerHTML = `<p class="notice">Enter a contig, start, and end.</p>`; return; }
  out.innerHTML = loadingHTML("Extracting…");
  let d;
  try {
    d = await (await fetch(`/api/region?genome=${encodeURIComponent(g)}&chrom=${encodeURIComponent(chrom)}&start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}&strand=${encodeURIComponent(strand)}&flank=${encodeURIComponent(flank)}`)).json();
  } catch { out.innerHTML = `<p class="notice">Could not fetch the region.</p>`; return; }
  if (d.error) {
    out.innerHTML = `<p class="notice">${escapeHtml(d.error)}${d.contigs ? `<br><span style="font-size:.8em;color:var(--muted,#6b7280)">e.g. ${d.contigs.slice(0, 6).map(escapeHtml).join(", ")}</span>` : ""}</p>`;
    return;
  }
  const header = `>${escapeHtml(d.chrom)}:${d.start}-${d.end}(${d.strand}) ${escapeHtml(LOCAL_BLAST_DBS[d.genome] || WILD_ISOLATES[d.genome] || d.genome)} | dictyBase`;
  const wrapped = d.seq.replace(/(.{60})/g, "$1\n");
  out.innerHTML = `<p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">${d.length.toLocaleString()} bp</p>
    <textarea readonly aria-label="Region FASTA" rows="6" style="width:100%;font-family:ui-monospace,Menlo,monospace;font-size:.78rem;${FIELD}">${escapeHtml(header)}\n${escapeHtml(wrapped)}</textarea>`;
}

async function runIsPcr() {
  const out = document.querySelector("[data-pcr-results]");
  const g = document.getElementById("pcr-genome").value;
  const fwd = document.getElementById("pcr-fwd").value.trim();
  const rev = document.getElementById("pcr-rev").value.trim();
  const max = document.getElementById("pcr-max").value.trim() || "4000";
  if (!fwd || !rev) { out.innerHTML = `<p class="notice">Enter both primers.</p>`; return; }
  out.innerHTML = loadingHTML("Searching for amplicons…");
  let d;
  try {
    d = await (await fetch(`/api/ispcr?genome=${encodeURIComponent(g)}&fwd=${encodeURIComponent(fwd)}&rev=${encodeURIComponent(rev)}&maxsize=${encodeURIComponent(max)}`)).json();
  } catch { out.innerHTML = `<p class="notice">In-silico PCR failed.</p>`; return; }
  if (d.error) { out.innerHTML = `<p class="notice">${escapeHtml(d.error)}</p>`; return; }
  if (!d.products || !d.products.length) { out.innerHTML = `<p class="notice muted">No amplicons (perfect-match, ≤ ${escapeHtml(max)} bp). Check primers and genome.</p>`; return; }
  const td = "padding:5px 8px";
  out.innerHTML = `<p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">${d.products.length} amplicon${d.products.length === 1 ? "" : "s"}</p>
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)"><th style="${td}">Contig</th><th style="${td}">Position</th><th style="${td}">Size</th><th style="${td}">Strand</th><th style="${td}">Product</th></tr></thead>
      <tbody>${d.products.map((p) => `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
        <td style="${td}">${escapeHtml(p.chrom)}</td><td style="${td}">${p.start.toLocaleString()}–${p.end.toLocaleString()}</td>
        <td style="${td}"><strong>${p.size.toLocaleString()} bp</strong></td><td style="${td}">${p.strand}</td>
        <td style="${td};font-family:ui-monospace,Menlo,monospace;max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${escapeHtml(p.seq)}">${escapeHtml(p.seq.slice(0, 40))}…</td></tr>`).join("")}</tbody></table></div>`;
}

async function runAlign() {
  const out = document.querySelector("[data-aln-results]");
  const fasta = (document.getElementById("aln-input").value || "").trim();
  if (!fasta) { out.innerHTML = `<p class="notice">Paste at least two sequences.</p>`; return; }
  out.innerHTML = loadingHTML("Aligning…");
  let d;
  try {
    d = await pollJob(() => fetch("/api/align", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fasta }) }).then((r) => r.json()));
  } catch (e) { out.innerHTML = `<p class="notice">${escapeHtml(e.message || "Alignment failed.")}</p>`; return; }
  if (!d || d.error) { out.innerHTML = `<p class="notice">${escapeHtml((d && d.error) || "Alignment failed.")}</p>`; return; }
  out.innerHTML = renderAlignment(d);
  const cp = document.getElementById("aln-copy");
  if (cp) cp.addEventListener("click", () => {
    const fa = (d.rows || []).map((r) => `>${r.name}\n${r.seq}`).join("\n");
    if (navigator.clipboard) navigator.clipboard.writeText(fa);
    cp.textContent = "Copied ✓";
  });
}

function renderAlignment(d) {
  const rows = d.rows || [];
  const cons = d.consensus || "";
  const nameW = Math.min(18, Math.max(6, ...rows.map((r) => r.name.length)));
  const colorize = rows.length * d.length <= 14000;
  const cell = (ch, consCh) => {
    if (!colorize) return ch === "<" ? "&lt;" : ch;
    if (ch === "-") return `<span style="color:#cbd5e1">-</span>`;
    if (ch === consCh) return `<span style="background:#e7f3ea">${escapeHtml(ch)}</span>`;
    return `<span style="background:#fde7d6">${escapeHtml(ch)}</span>`;
  };
  const line = (name, seq) => {
    const label = escapeHtml((name || "").slice(0, nameW).padEnd(nameW, " "));
    const body = colorize ? [...seq].map((ch, i) => cell(ch, cons[i])).join("") : escapeHtml(seq);
    return `<div style="white-space:pre"><span style="color:var(--muted,#6b7280)">${label}</span> ${body}</div>`;
  };
  return `
    <p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 8px">${rows.length} sequences · ${d.length} columns · ${d.identity}% mean pairwise identity
      <button type="button" id="aln-copy" class="text-link" style="background:none;border:none;cursor:pointer;color:var(--teal-dark)">Copy aligned FASTA</button></p>
    <div style="overflow-x:auto;font-family:ui-monospace,Menlo,monospace;font-size:.74rem;line-height:1.5;border:1px solid var(--line,#d7dee0);border-radius:8px;padding:10px;background:#fff">
      ${rows.map((r) => line(r.name, r.seq)).join("")}
      <div style="white-space:pre;border-top:1px solid var(--line,#eef2f3);margin-top:4px;padding-top:4px"><span style="color:var(--muted,#6b7280)">${"consensus".slice(0, nameW).padEnd(nameW, " ")}</span> ${colorize ? escapeHtml(cons) : escapeHtml(cons)}</div>
    </div>`;
}

function renderGeneSetPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Tools</p>
          <h2>Gene set analysis</h2>
          <p>Paste a hit list — differentially-expressed genes, proteomics hits, a screen — and get an instant interpretation: enriched GO terms, mutant phenotypes, and KEGG pathways, the human-ortholog and disease overlap, the developmental expression-peak profile of your set, and a plain-language summary. Accepts gene symbols, DDB_G ids, UniProt accessions, and NCBI Gene ids. All computed locally from the site's curated data — no account, no limits.</p>
        </div>
      </header>
      <div class="record-body">
        <textarea id="gs-input" aria-label="Gene list" rows="5" placeholder="mhcA abpC racE rasG&#10;DDB_G0286355  P08799  cln5 tpp1 ctsD" style="width:100%;font-family:ui-monospace,Menlo,monospace;font-size:.8125rem;${FIELD};resize:vertical"></textarea>
        <div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <button type="button" id="gs-run">Analyze gene set</button>
          <button type="button" id="gs-example" class="text-link" style="background:none;border:none;cursor:pointer;color:var(--teal-dark)">Load an example</button>
        </div>
        <div data-gs-results style="margin-top:16px"></div>
      </div>
    </article>`;
}

function initGeneSet() {
  const b = document.getElementById("gs-run");
  if (b) b.addEventListener("click", runGeneSet);
  const ex = document.getElementById("gs-example");
  if (ex) ex.addEventListener("click", () => {
    document.getElementById("gs-input").value = "mhcA abpC racE rasG rasD arpC myoB limE forA cln5 tpp1 ctsD";
    runGeneSet();
  });
}

async function runGeneSet() {
  const out = document.querySelector("[data-gs-results]");
  const raw = (document.getElementById("gs-input").value || "").trim();
  if (!raw) { out.innerHTML = `<p class="notice">Paste a gene list.</p>`; return; }
  const genes = raw.split(/[\s,;]+/).filter(Boolean);
  out.innerHTML = loadingHTML("Analyzing gene set…");
  let d;
  try {
    d = await (await fetch("/api/geneset-report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ genes }) })).json();
    if (d.error) throw new Error(d.error);
  } catch (e) { out.innerHTML = `<p class="notice">${escapeHtml(e.message || "Could not analyze that set.")}</p>`; return; }
  out.innerHTML = renderGeneSetReport(d);
}

function renderGeneSetReport(d) {
  if (!d.matched_n) return `<p class="notice">${escapeHtml(d.summary || "No genes recognized.")}</p>`;
  const td = "padding:5px 8px";
  const ASPECT = { P: "Process", F: "Function", C: "Component" };
  const enrichTable = (rows, kind) => {
    if (!rows || !rows.length) return `<p class="notice muted">No significant ${kind} enrichment.</p>`;
    return `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)"><th style="${td}">Term</th><th style="${td}">Genes</th><th style="${td}">Fold</th><th style="${td}">q</th></tr></thead>
      <tbody>${rows.map((r) => {
        const label = kind === "GO"
          ? `<a class="text-link" href="/go/${encodeURIComponent(r.id)}">${escapeHtml(r.id)}</a> <span style="color:var(--muted,#6b7280);font-size:.85em">${escapeHtml(ASPECT[r.aspect] || r.aspect || "")}</span>`
          : `${escapeHtml(r.term || r.id)}${r.id ? ` <span style="color:var(--muted,#9ca3af);font-size:.8em">${escapeHtml(r.id)}</span>` : ""}`;
        return `<tr style="border-bottom:1px solid var(--line,#eef2f3)"><td style="${td}">${label}</td><td style="${td}">${r.study_count}</td><td style="${td}">${r.fold}×</td><td style="${td}">${r.q < 0.001 ? r.q.toExponential(1) : r.q}</td></tr>`;
      }).join("")}</tbody></table></div>`;
  };
  const e = d.expression || { stages: [], hist: [], no_peak: 0 };
  const maxH = Math.max(1, ...(e.hist || []));
  const bars = (e.hist || []).map((c, i) => `
    <div style="display:flex;flex-direction:column;align-items:center;gap:3px;min-width:36px">
      <span style="font-size:.7rem;color:var(--muted,#6b7280)">${c || ""}</span>
      <div style="width:22px;height:60px;display:flex;align-items:flex-end"><div style="width:100%;height:${Math.round(100 * c / maxH)}%;background:var(--teal-dark,#0a4f47);border-radius:3px 3px 0 0;min-height:${c ? 3 : 0}px"></div></div>
      <span style="font-size:.66rem;color:var(--muted,#9ca3af)">${escapeHtml((e.stages[i] || "").replace(" h", ""))}</span>
    </div>`).join("");
  const o = d.orthologs || {};
  return `
    <div class="data-block" style="background:var(--soft,#e7eef7);border-radius:8px;padding:14px 16px;margin-bottom:16px">
      <p style="margin:0;font-size:.95rem">${escapeHtml(d.summary)}</p>
      <p style="margin:8px 0 0;font-size:.75rem;color:var(--muted,#6b7280)">${d.matched_n} gene${d.matched_n === 1 ? "" : "s"} recognized${d.unmatched && d.unmatched.length ? ` · not recognized: ${d.unmatched.slice(0, 20).map(escapeHtml).join(", ")}` : ""}</p>
    </div>
    <div class="data-block"><h3>Enriched GO terms</h3>${enrichTable(d.go, "GO")}</div>
    <div class="data-block"><h3>Enriched mutant phenotypes</h3>${enrichTable(d.phenotype, "phenotype")}</div>
    <div class="data-block"><h3>Enriched KEGG pathways</h3>${enrichTable(d.kegg, "KEGG")}</div>
    <div class="data-block">
      <h3>Human orthologs &amp; disease</h3>
      <p style="font-size:.9rem;margin:0 0 10px"><strong>${o.with_ortholog || 0}</strong> of ${o.total} have a human ortholog · <strong>${o.with_disease || 0}</strong> are linked to a human disease.</p>
      ${(d.notable || []).length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.8125rem">
        <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)"><th style="${td}">Gene</th><th style="${td}">Human</th><th style="${td}">Disease</th></tr></thead>
        <tbody>${d.notable.map((x) => `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
          <td style="${td}"><a class="text-link" href="/gene/${encodeURIComponent(x.symbol)}" data-ddb-ref="${escapeHtml(x.ddb)}"><strong>${escapeHtml(x.symbol)}</strong></a></td>
          <td style="${td}">${escapeHtml(x.human || "")}</td><td style="${td};color:var(--muted,#6b7280)">${escapeHtml(x.disease || "")}</td></tr>`).join("")}</tbody></table></div>` : ""}
    </div>
    <div class="data-block">
      <h3>Developmental expression peak <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— when each gene's RNA-seq profile is highest</span></h3>
      <div style="display:flex;gap:6px;align-items:flex-end;flex-wrap:wrap">${bars}</div>
      ${e.no_peak ? `<p style="font-size:.75rem;color:var(--muted,#9ca3af);margin:8px 0 0">${e.no_peak} gene${e.no_peak === 1 ? "" : "s"} with no clear peak (low expression).</p>` : ""}
    </div>
    <p style="font-size:.72rem;color:var(--muted,#9ca3af);margin-top:6px">Enrichment: hypergeometric test with Benjamini–Hochberg FDR (q ≤ 0.05). For the full enrichment tool with options, see <a class="text-link" href="/tools/enrichment">GO &amp; phenotype enrichment</a>.</p>`;
}

function renderConvertPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Tools</p>
          <h2>Gene ID converter</h2>
          <p>Paste a mixed list of gene identifiers — symbols (<em>mhcA</em>), DDB_G ids, UniProt accessions, NCBI Gene ids, AX2-214 gene ids (<em>DD_AX2_…</em>), or dictyBase feature IDs (<em>DDB0185015</em>, also STRING's <em>44689.DDB0185015</em>) — and get them resolved to a single normalized table with every cross-reference. Unrecognized inputs are flagged.</p>
        </div>
      </header>
      <div class="record-body">
        <textarea id="convert-input" aria-label="Identifiers to convert" rows="6" placeholder="mhcA  rasG&#10;DDB_G0286355&#10;P08799&#10;8629223" style="width:100%;font-family:ui-monospace,Menlo,monospace;font-size:.8125rem;${FIELD};resize:vertical"></textarea>
        <div style="margin-top:8px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <button type="button" id="convert-run">Convert</button>
          <button type="button" id="convert-example" class="text-link" style="background:none;border:none;cursor:pointer;color:var(--teal-dark)">Load an example</button>
        </div>
        <div data-convert-results style="margin-top:14px"></div>
      </div>
    </article>`;
}

function initConvert() {
  const b = document.getElementById("convert-run");
  if (b) b.addEventListener("click", runConvert);
  const ex = document.getElementById("convert-example");
  if (ex) ex.addEventListener("click", () => {
    document.getElementById("convert-input").value = "mhcA rasG cln5\nDDB_G0286355\nP08799\n8629223\n44689.DDB0185015\nnotagene";
    runConvert();
  });
}

async function runConvert() {
  const out = document.querySelector("[data-convert-results]");
  const raw = (document.getElementById("convert-input").value || "").trim();
  if (!raw) { out.innerHTML = `<p class="notice">Paste some identifiers.</p>`; return; }
  const ids = raw.split(/[\s,;]+/).filter(Boolean);
  out.innerHTML = loadingHTML("Resolving identifiers…");
  let data;
  try {
    data = await (await fetch("/api/idmap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) })).json();
    if (data.error) throw new Error(data.error);
  } catch { out.innerHTML = `<p class="notice">Could not resolve identifiers right now.</p>`; return; }
  const td = "padding:5px 8px";
  const rows = (data.results || []).map((r) => {
    if (!r.found) return `<tr style="border-bottom:1px solid var(--line,#eef2f3)"><td style="${td}"><code>${escapeHtml(r.input)}</code></td><td style="${td}" colspan="6"><span style="color:#b91c1c">not found</span></td></tr>`;
    const up = r.uniprot ? `<a class="text-link" href="https://www.uniprot.org/uniprotkb/${encodeURIComponent(r.uniprot)}" target="_blank" rel="noopener">${escapeHtml(r.uniprot)}</a>` : "—";
    const nc = r.ncbiGene ? `<a class="text-link" href="https://www.ncbi.nlm.nih.gov/gene/${encodeURIComponent(r.ncbiGene)}" target="_blank" rel="noopener">${escapeHtml(r.ncbiGene)}</a>` : "—";
    return `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
      <td style="${td}"><code>${escapeHtml(r.input)}</code></td>
      <td style="${td}"><a class="text-link" href="/gene/${encodeURIComponent(r.symbol)}" data-ddb-ref="${escapeHtml(r.ddb)}"><strong>${escapeHtml(r.symbol)}</strong></a></td>
      <td style="${td}">${escapeHtml(r.ddb)}</td>
      <td style="${td}">${escapeHtml(r.ddb0 || "—")}</td>
      <td style="${td}">${up}</td>
      <td style="${td}">${nc}</td>
      <td style="${td};color:var(--muted,#6b7280)">${escapeHtml(r.name || "")}${r.via ? ` <span class="tag" style="font-size:.65rem">via ${escapeHtml(r.via)}</span>` : ""}</td></tr>`;
  }).join("");
  const tsv = ["input\tsymbol\tddb_g\tddb0_feature_id\tuniprot\tncbi_gene\tname",
    ...(data.results || []).filter((r) => r.found).map((r) => [r.input, r.symbol, r.ddb, r.ddb0 || "", r.uniprot, r.ncbiGene, r.name].join("\t"))].join("\n");
  out.innerHTML = `
    <p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 8px">${data.found} of ${data.count} resolved.
      <button type="button" id="convert-copy" class="text-link" style="background:none;border:none;cursor:pointer;color:var(--teal-dark)">Copy as TSV</button></p>
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
        <th style="${td}">Input</th><th style="${td}">Symbol</th><th style="${td}">DDB_G</th><th style="${td}" title="Current dictyBase feature (gene model) ID">Feature ID</th><th style="${td}">UniProt</th><th style="${td}">NCBI Gene</th><th style="${td}">Name</th>
      </tr></thead><tbody>${rows}</tbody></table></div>`;
  const cp = document.getElementById("convert-copy");
  if (cp) cp.addEventListener("click", () => { navigator.clipboard && navigator.clipboard.writeText(tsv); cp.textContent = "Copied ✓"; });
}

function renderDownloadsShell() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Downloads</p>
          <h2>Genome downloads</h2>
          <p>Genome assemblies (FASTA) and gene annotations (GFF3) for the sequenced dictyostelid species, plus a panel of <em>D. discoideum</em> wild isolates. FASTA files are gzip-compressed.</p>
        </div>
      </header>
      <div class="record-body">
        <div data-downloads-results>
          <p class="notice muted">Loading downloads…</p>
        </div>
        <h3 style="margin:22px 0 10px;padding-bottom:6px;border-bottom:2px solid var(--line,#d7dee0)">Bulk data tables</h3>
        <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:-2px 0 12px">Whole-database exports as tab-separated values (TSV) for offline analysis. Also available via the <a class="text-link" href="/tools/api">REST API</a>.</p>
        <ul class="list">
          ${[
            ["genes", "Gene catalog", "DDB_G id, symbol, name, location, NCBI gene, UniProt — all 13,892 genes."],
            ["go", "GO annotations", "Gene → GO term, aspect, evidence code, PMID."],
            ["phenotypes", "Curated phenotypes", "Gene → mutant phenotype and supporting PMID."],
            ["orthologs", "Human orthologs & disease", "Gene → human ortholog, relationship, linked disease."],
            ["strains", "Stock Center strain catalog", "Dicty Stock Center: DSC id, name, in-stock, genotype, summary, synonyms — every catalog strain (~7,000)."],
            ["plasmids", "Stock Center plasmid catalog", "Dicty Stock Center: DSC id, name, in-stock, depositor, description — every catalog plasmid (~1,265)."],
          ].map(([ds, label, desc]) => `
            <li style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
              <span><strong>${label}</strong><br><span style="color:var(--muted,#6b7280);font-size:0.8125rem">${desc}</span></span>
              <a class="button" href="/api/bulk?dataset=${ds}" download>Download TSV</a>
            </li>`).join("")}
        </ul>
      </div>
    </article>`;
}

async function loadDownloads() {
  const container = document.querySelector("[data-downloads-results]");
  if (!container) return;
  try {
    const res = await fetch("/assets/downloads_manifest.json");
    if (!res.ok) throw new Error("manifest unavailable");
    const manifest = await res.json();
    const card = (sp) => `
      <section class="data-block" style="margin-bottom:14px">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <h3 style="margin:0"><em>${escapeHtml(sp.label)}</em></h3>
          <a class="text-link" href="https://www.ncbi.nlm.nih.gov/datasets/genome/${encodeURIComponent(sp.assembly)}/" target="_blank" rel="noopener" style="font-size:0.8125rem">${escapeHtml(sp.assembly)} ↗</a>
        </div>
        <ul class="list" style="margin-top:10px">
          ${sp.files.map((f) => `
            <li style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
              <span><strong>${escapeHtml(f.type)}</strong><br><span style="color:var(--muted,#6b7280);font-size:0.8125rem">${escapeHtml(f.name)}</span></span>
              <a class="button" href="${escapeHtml(f.url)}" download>Download · ${escapeHtml(formatBytes(f.size))}</a>
            </li>`).join("")}
        </ul>
      </section>`;
    const species = manifest.filter((sp) => sp.group !== "isolate");
    const isolates = manifest.filter((sp) => sp.group === "isolate");
    const groupHead = (t) => `<h3 style="margin:18px 0 10px;padding-bottom:6px;border-bottom:2px solid var(--line,#d7dee0)">${t}</h3>`;
    container.innerHTML =
      groupHead("Sequenced dictyostelid species") + species.map(card).join("") +
      (isolates.length ? groupHead("D. discoideum wild isolates") +
        `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:-4px 0 12px">Chromosome- to scaffold-level assemblies of conspecific wild <em>D. discoideum</em> isolates from Holland*, Ahmed* et al. 2025, <a class="text-link" href="https://www.pnas.org/doi/10.1073/pnas.2520843122" target="_blank" rel="noopener">PNAS</a> — released under CC BY 4.0.</p>` +
        isolates.map(card).join("") : "");
  } catch {
    container.innerHTML = `<p class="notice">Downloads could not be loaded right now.</p>`;
  }
}

let heatStressData = null;
let hsChart = null;
let hsSelected = [];
const HS_CONDITIONS = ["Control", "Heat stress", "Development"];
const HS_COLORS = ["#0b746a", "#dc2626", "#2563eb"];

function renderHeatStressPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Tools · Proteomics</p>
          <h2>Insoluble proteome viewer</h2>
          <p>8,043 proteins from the insoluble fraction of <em>D. discoideum</em> under control, heat stress, and development conditions. Source: <a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/41820831/" target="_blank" rel="noopener">Williams et al., BMC Mol Cell Biol 2026</a>.</p>
        </div>
      </header>
      <div class="record-body">

        <section class="data-block">
          <h3>Search proteins</h3>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <input id="hs-search" aria-label="Search heat-stress proteins" type="text" placeholder="Gene name, UniProt ID, or description…" style="flex:1;min-width:220px">
            <button class="button primary" id="hs-search-btn">Search</button>
            <button class="button" id="hs-clear-btn">Clear chart</button>
          </div>
          <div id="hs-suggestions" style="margin-top:8px;display:grid;gap:6px;max-height:220px;overflow-y:auto"></div>
        </section>

        <section class="data-block">
          <h3>Insoluble abundance across conditions</h3>
          <p style="font-size:0.8125rem;color:var(--muted,#6b7280)">Log₂ intensity (averaged replicates). Up to 8 proteins shown simultaneously.</p>
          <div style="position:relative;height:380px">
            <canvas id="hs-chart"></canvas>
          </div>
          <div id="hs-legend" style="margin-top:12px;display:flex;flex-wrap:wrap;gap:8px"></div>
        </section>

        <section class="data-block">
          <h3>Most changed by heat stress vs control</h3>
          <p style="font-size:0.8125rem;color:var(--muted,#6b7280)">Ranked by absolute fold change (heat stress vs control). Click a row to add to chart.</p>
          <div id="hs-top-table" style="overflow-x:auto"><p class="notice muted">Loading…</p></div>
        </section>

      </div>
    </article>
  `;
}

async function initHeatStressViewer() {
  if (!heatStressData) {
    try {
      const res = await fetch("/assets/heatstress_data.json");
      heatStressData = await res.json();
    } catch {
      document.getElementById("hs-top-table").innerHTML = `<p class="notice">Could not load data.</p>`;
      return;
    }
  }

  const loadChart = () => {
    const canvas = document.getElementById("hs-chart");
    if (!canvas || !window.Chart) return;
    if (hsChart) hsChart.destroy();
    hsChart = new Chart(canvas, {
      type: "bar",
      data: { labels: HS_CONDITIONS, datasets: [] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { title: { display: true, text: "Condition" } },
          y: { title: { display: true, text: "log₂ intensity" } }
        }
      }
    });
    renderHSTopTable();
    wireHSSearch();
  };

  if (window.Chart) { loadChart(); }
  else {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js";
    s.onload = loadChart;
    document.head.appendChild(s);
  }
}

function hsSearch(query) {
  if (!heatStressData || !query.trim()) return [];
  const q = query.toLowerCase();
  return heatStressData.filter((p) =>
    p.gene.toLowerCase().includes(q) ||
    p.acc.toLowerCase().includes(q) ||
    p.desc.toLowerCase().includes(q)
  ).slice(0, 10);
}

function addToHSChart(protein) {
  if (!hsChart) return;
  if (hsSelected.find((p) => p.gene === protein.gene)) return;
  if (hsSelected.length >= 8) hsSelected.shift();
  hsSelected.push(protein);
  updateHSChart();
}

function updateHSChart() {
  if (!hsChart) return;
  const vals = (p) => [p.ctrl, p.hs, p.dev];
  hsChart.data.datasets = hsSelected.map((p, i) => ({
    label: p.gene,
    data: vals(p),
    backgroundColor: HS_COLORS.map((c) => c + "99"),
    borderColor: HS_COLORS,
    borderWidth: 2
  }));
  // Group bars by protein
  hsChart.data.datasets = hsSelected.map((p, i) => ({
    label: p.gene,
    data: vals(p),
    backgroundColor: HS_COLORS[i % HS_COLORS.length] + "88",
    borderColor: HS_COLORS[i % HS_COLORS.length],
    borderWidth: 2
  }));
  hsChart.update();

  const legend = document.getElementById("hs-legend");
  if (legend) {
    legend.innerHTML = hsSelected.map((p, i) => `
      <span style="display:inline-flex;align-items:center;gap:5px;font-size:0.8125rem;background:${HS_COLORS[i % HS_COLORS.length]}18;padding:3px 10px;border-radius:999px;border:1px solid ${HS_COLORS[i % HS_COLORS.length]}44">
        <span style="width:10px;height:10px;border-radius:50%;background:${HS_COLORS[i % HS_COLORS.length]};flex-shrink:0"></span>
        ${escapeHtml(p.gene)}
        <button onclick="removeFromHSChart('${escapeHtml(p.gene)}')" aria-label="Remove ${escapeHtml(p.gene)} from chart" style="background:none;border:none;cursor:pointer;padding:0;font-size:12px;color:#6b7280;min-height:unset">✕</button>
      </span>`).join("");
  }
}

window.removeFromHSChart = (gene) => {
  hsSelected = hsSelected.filter((p) => p.gene !== gene);
  updateHSChart();
};

let hsSortCol = "hs_fc";
let hsSortAsc = false;

function sortHSData() {
  const sorters = {
    ctrl:     (a, b) => (b.ctrl    ?? -Infinity) - (a.ctrl    ?? -Infinity),
    hs:       (a, b) => (b.hs      ?? -Infinity) - (a.hs      ?? -Infinity),
    dev:      (a, b) => (b.dev     ?? -Infinity) - (a.dev     ?? -Infinity),
    hs_fc:    (a, b) => (b.hs_fc   ?? 0)         - (a.hs_fc   ?? 0),
    hs_pval:  (a, b) => (a.hs_pval ?? 1)         - (b.hs_pval ?? 1),
    dev_fc:   (a, b) => (b.dev_fc  ?? 0)         - (a.dev_fc  ?? 0),
    dev_pval: (a, b) => (a.dev_pval ?? 1)        - (b.dev_pval ?? 1),
  };
  const fn = sorters[hsSortCol] || sorters.hs_fc;
  return [...heatStressData.filter((p) => p.hs_fc !== null)]
    .sort((a, b) => hsSortAsc ? -fn(a, b) : fn(a, b))
    .slice(0, 20);
}

function renderHSTopTable() {
  const container = document.getElementById("hs-top-table");
  if (!container || !heatStressData) return;
  const ranked = sortHSData();

  container.innerHTML = `
    <table style="width:100%;border-collapse:collapse;font-size:0.875rem">
      <thead>
        <tr style="border-bottom:2px solid var(--border,#e5e7eb)">
          <th style="text-align:left;padding:8px">Gene</th>
          <th style="text-align:left;padding:8px">Description</th>
          ${[["ctrl","Control"],["hs","Heat stress"],["dev","Development"],["hs_fc","HS FC"],["hs_pval","HS p-val"],["dev_fc","Dev FC"],["dev_pval","Dev p-val"]].map(([col, label]) => {
            const active = hsSortCol === col;
            const arrow = active ? (hsSortAsc ? " ↑" : " ↓") : " ↕";
            return `<th data-hs-sort="${col}" style="text-align:right;padding:8px;cursor:pointer;user-select:none;white-space:nowrap;${active ? "color:var(--teal-dark);font-weight:900" : ""}">${label}${arrow}</th>`;
          }).join("")}
          <th style="text-align:center;padding:8px">HS sig</th>
          <th style="text-align:center;padding:8px">Dev sig</th>
        </tr>
      </thead>
      <tbody>
        ${ranked.map((p) => {
          const fc = p.hs_fc || 0;
          const fcColor = fc > 0 ? "#dc2626" : "#2563eb";
          return `
          <tr class="hs-table-row" data-gene="${escapeHtml(p.gene)}" style="border-bottom:1px solid var(--border,#f3f4f6);cursor:pointer">
            <td style="padding:8px;font-weight:700;color:var(--teal-dark)">${escapeHtml(p.gene)}</td>
            <td style="padding:8px;color:var(--muted,#6b7280);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(p.desc)}</td>
            <td style="text-align:right;padding:8px">${p.ctrl !== null ? p.ctrl.toFixed(1) : "—"}</td>
            <td style="text-align:right;padding:8px">${p.hs !== null ? p.hs.toFixed(1) : "—"}</td>
            <td style="text-align:right;padding:8px">${p.dev !== null ? p.dev.toFixed(1) : "—"}</td>
            <td style="text-align:right;padding:8px;font-weight:700;color:${fcColor}">${fc > 0 ? "+" : ""}${fc.toFixed(2)}</td>
            <td style="text-align:right;padding:8px">${p.hs_pval !== null ? p.hs_pval.toExponential(2) : "—"}</td>
            ${(() => { const dfc = p.dev_fc || 0; const dc = dfc > 0 ? "#dc2626" : "#2563eb"; return `
            <td style="text-align:right;padding:8px;font-weight:700;color:${dc}">${dfc > 0 ? "+" : ""}${dfc.toFixed(2)}</td>
            <td style="text-align:right;padding:8px">${p.dev_pval !== null ? p.dev_pval.toExponential(2) : "—"}</td>`; })()}
            <td style="text-align:center;padding:8px">${escapeHtml(p.hs_sig || "")}</td>
            <td style="text-align:center;padding:8px">${escapeHtml(p.dev_sig || "")}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>`;

  container.querySelectorAll(".hs-table-row").forEach((row) => {
    row.addEventListener("click", () => {
      const p = heatStressData.find((x) => x.gene === row.dataset.gene);
      if (p) addToHSChart(p);
    });
    row.addEventListener("mouseenter", () => row.style.background = "var(--soft,#e7eef7)");
    row.addEventListener("mouseleave", () => row.style.background = "");
  });

  container.querySelectorAll("[data-hs-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const col = th.dataset.hsSort;
      if (hsSortCol === col) {
        hsSortAsc = !hsSortAsc;
      } else {
        hsSortCol = col;
        hsSortAsc = false;
      }
      renderHSTopTable();
    });
  });
}

function wireHSSearch() {
  const input = document.getElementById("hs-search");
  const suggestionsEl = document.getElementById("hs-suggestions");

  const showSuggestions = () => {
    const results = hsSearch(input?.value || "");
    if (!suggestionsEl) return;
    if (!results.length) { suggestionsEl.innerHTML = ""; return; }
    suggestionsEl.innerHTML = results.map((p) => `
      <button class="suggestion hs-suggestion" type="button" data-gene="${escapeHtml(p.gene)}" style="text-align:left;justify-content:space-between">
        <span>
          <strong>${escapeHtml(p.gene)}${p.acc ? ` · ${escapeHtml(p.acc)}` : ""}</strong>
          <small style="display:block;color:var(--muted,#6b7280)">${escapeHtml(p.desc.slice(0, 80))}</small>
        </span>
        <span class="tag">Add</span>
      </button>`).join("");
    suggestionsEl.querySelectorAll(".hs-suggestion").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = heatStressData.find((x) => x.gene === btn.dataset.gene);
        if (p) { addToHSChart(p); suggestionsEl.innerHTML = ""; if (input) input.value = ""; }
      });
    });
  };

  input?.addEventListener("input", showSuggestions);
  document.getElementById("hs-search-btn")?.addEventListener("click", showSuggestions);
  document.getElementById("hs-clear-btn")?.addEventListener("click", () => {
    hsSelected = []; updateHSChart();
    if (suggestionsEl) suggestionsEl.innerHTML = "";
    if (input) input.value = "";
  });
}

let proteomicsData = null;
const STAGES = ["Vegetative", "Aggregation", "Mound", "Culmination", "Fruiting body"];
const STAGE_COLORS = ["#0b746a","#2563eb","#d97706","#dc2626","#7c3aed"];
let proteomicsChart = null;
let proteomicsSelected = [];

function renderProteomicsPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Tools · Proteomics</p>
          <h2>Developmental proteome viewer</h2>
          <p>4,502 proteins quantified across five <em>D. discoideum</em> life cycle stages. Search a gene to plot its expression trajectory. Source: <a class="text-link" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12821622/" target="_blank" rel="noopener">Banu et al., Proteomes 2026</a>.</p>
        </div>
      </header>
      <div class="record-body">

        <section class="data-block">
          <h3>Search proteins</h3>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <input id="prot-search" aria-label="Search proteome" type="text" placeholder="Gene name, UniProt ID, or description…" style="flex:1;min-width:220px">
            <button class="button primary" id="prot-search-btn">Search</button>
            <button class="button" id="prot-clear-btn">Clear chart</button>
          </div>
          <div id="prot-suggestions" style="margin-top:8px;display:grid;gap:6px;max-height:220px;overflow-y:auto"></div>
        </section>

        <section class="data-block">
          <h3>Expression across development</h3>
          <p style="font-size:0.8125rem;color:var(--muted,#6b7280)">Log₂ intensity (averaged replicates). Up to 8 proteins shown simultaneously.</p>
          <div style="position:relative;height:360px">
            <canvas id="prot-chart"></canvas>
          </div>
          <div id="prot-legend" style="margin-top:12px;display:flex;flex-wrap:wrap;gap:8px"></div>
        </section>

        <section class="data-block">
          <h3>Most variable proteins across development</h3>
          <p style="font-size:0.8125rem;color:var(--muted,#6b7280)">Top 20 proteins by standard deviation across the five stages. Click a row to add it to the chart.</p>
          <div id="prot-top-table" style="overflow-x:auto"><p class="notice muted">Loading…</p></div>
        </section>

      </div>
    </article>
  `;
}

async function initProteomicsViewer() {
  if (!proteomicsData) {
    try {
      const res = await fetch("/assets/proteomics_data.json");
      proteomicsData = await res.json();
    } catch {
      const c = document.getElementById("prot-top-table");
      if (c) c.innerHTML = `<p class="notice">Could not load proteomics data.</p>`;
      return;
    }
  }

  const loadChart = () => {
    const canvas = document.getElementById("prot-chart");
    if (!canvas || !window.Chart) return;
    if (proteomicsChart) proteomicsChart.destroy();
    proteomicsChart = new Chart(canvas, {
      type: "line",
      data: { labels: STAGES, datasets: [] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { title: { display: true, text: "Developmental stage" } },
          y: { title: { display: true, text: "log₂ intensity" } }
        }
      }
    });
    renderTopTable();
    wireProteomicsSearch();
  };

  if (window.Chart) {
    loadChart();
  } else {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js";
    s.onload = loadChart;
    document.head.appendChild(s);
  }
}

function proteomicsSearch(query) {
  if (!proteomicsData || !query.trim()) return [];
  const q = query.toLowerCase();
  return proteomicsData.filter((p) =>
    p.gene.toLowerCase().includes(q) ||
    p.uniprot.toLowerCase().includes(q) ||
    p.desc.toLowerCase().includes(q)
  ).slice(0, 10);
}

function addToChart(protein) {
  if (!proteomicsChart) return;
  if (proteomicsSelected.find((p) => p.gene === protein.gene)) return;
  if (proteomicsSelected.length >= 8) proteomicsSelected.shift();
  proteomicsSelected.push(protein);
  updateChart();
}

function updateChart() {
  if (!proteomicsChart) return;
  proteomicsChart.data.datasets = proteomicsSelected.map((p, i) => ({
    label: p.gene,
    data: STAGES.map((s) => p.stages[s]),
    borderColor: STAGE_COLORS[i % STAGE_COLORS.length],
    backgroundColor: STAGE_COLORS[i % STAGE_COLORS.length] + "22",
    tension: 0.3, pointRadius: 5, pointHoverRadius: 7
  }));
  proteomicsChart.update();
  const legend = document.getElementById("prot-legend");
  if (legend) {
    legend.innerHTML = proteomicsSelected.map((p, i) => `
      <span style="display:inline-flex;align-items:center;gap:5px;font-size:0.8125rem;background:${STAGE_COLORS[i % STAGE_COLORS.length]}18;padding:3px 10px;border-radius:999px;border:1px solid ${STAGE_COLORS[i % STAGE_COLORS.length]}44">
        <span style="width:10px;height:10px;border-radius:50%;background:${STAGE_COLORS[i % STAGE_COLORS.length]};flex-shrink:0"></span>
        ${escapeHtml(p.gene)}
        <button onclick="removeFromChart('${escapeHtml(p.gene)}')" aria-label="Remove ${escapeHtml(p.gene)} from chart" style="background:none;border:none;cursor:pointer;padding:0;font-size:12px;color:#6b7280;min-height:unset">✕</button>
      </span>`).join("");
  }
}

window.removeFromChart = (gene) => {
  proteomicsSelected = proteomicsSelected.filter((p) => p.gene !== gene);
  updateChart();
};

function renderTopTable() {
  const container = document.getElementById("prot-top-table");
  if (!container || !proteomicsData) return;
  const withStd = proteomicsData.map((p) => {
    const vals = STAGES.map((s) => p.stages[s]);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const std = Math.sqrt(vals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / vals.length);
    return { ...p, std: Math.round(std * 100) / 100 };
  }).sort((a, b) => b.std - a.std).slice(0, 20);

  container.innerHTML = `
    <table style="width:100%;border-collapse:collapse;font-size:0.875rem">
      <thead>
        <tr style="border-bottom:2px solid var(--border,#e5e7eb)">
          <th style="text-align:left;padding:8px">Gene</th>
          <th style="text-align:left;padding:8px">Description</th>
          ${STAGES.map((s) => `<th style="text-align:right;padding:8px;white-space:nowrap">${s.split(" ")[0]}</th>`).join("")}
          <th style="text-align:right;padding:8px">SD</th>
        </tr>
      </thead>
      <tbody>
        ${withStd.map((p) => `
          <tr class="prot-table-row" data-gene="${escapeHtml(p.gene)}" style="border-bottom:1px solid var(--border,#f3f4f6);cursor:pointer" title="Click to add to chart">
            <td style="padding:8px;font-weight:700;color:var(--teal-dark)">${escapeHtml(p.gene)}</td>
            <td style="padding:8px;color:var(--muted,#6b7280);max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(p.desc)}</td>
            ${STAGES.map((s) => `<td style="text-align:right;padding:8px">${p.stages[s].toFixed(1)}</td>`).join("")}
            <td style="text-align:right;padding:8px;font-weight:600">${p.std}</td>
          </tr>`).join("")}
      </tbody>
    </table>`;

  container.querySelectorAll(".prot-table-row").forEach((row) => {
    row.addEventListener("click", () => {
      const gene = row.dataset.gene;
      const protein = proteomicsData.find((p) => p.gene === gene);
      if (protein) addToChart(protein);
    });
    row.addEventListener("mouseenter", () => row.style.background = "var(--soft,#e7eef7)");
    row.addEventListener("mouseleave", () => row.style.background = "");
  });
}

function wireProteomicsSearch() {
  const input = document.getElementById("prot-search");
  const suggestionsEl = document.getElementById("prot-suggestions");
  const searchBtn = document.getElementById("prot-search-btn");
  const clearBtn = document.getElementById("prot-clear-btn");

  const showSuggestions = () => {
    const results = proteomicsSearch(input?.value || "");
    if (!suggestionsEl) return;
    if (!results.length) { suggestionsEl.innerHTML = ""; return; }
    suggestionsEl.innerHTML = results.map((p) => `
      <button class="suggestion prot-suggestion" type="button" data-gene="${escapeHtml(p.gene)}" style="text-align:left;justify-content:space-between">
        <span>
          <strong>${escapeHtml(p.gene)}${p.uniprot ? ` · ${escapeHtml(p.uniprot)}` : ""}</strong>
          <small style="display:block;color:var(--muted,#6b7280)">${escapeHtml(p.desc.slice(0, 80))}</small>
        </span>
        <span class="tag">Add to chart</span>
      </button>`).join("");
    suggestionsEl.querySelectorAll(".prot-suggestion").forEach((btn) => {
      btn.addEventListener("click", () => {
        const protein = proteomicsData.find((p) => p.gene === btn.dataset.gene);
        if (protein) { addToChart(protein); suggestionsEl.innerHTML = ""; if (input) input.value = ""; }
      });
    });
  };

  input?.addEventListener("input", showSuggestions);
  searchBtn?.addEventListener("click", showSuggestions);
  clearBtn?.addEventListener("click", () => {
    proteomicsSelected = [];
    updateChart();
    if (suggestionsEl) suggestionsEl.innerHTML = "";
    if (input) input.value = "";
  });
}

// Genome (nucleotide) targets for blastn/tblastn; the protein target for blastp.
// blastp only has the AX4 proteome, so its database select collapses to one item.
function localBlastGenomeOptions() {
  return `<optgroup label="Comparative species">
      ${Object.entries(LOCAL_BLAST_DBS).map(([id, label]) => `<option value="${id}"${id === "d-discoideum-ax4" ? " selected" : ""}>${label}</option>`).join("")}
      <option value="all">All species</option>
    </optgroup>
    <optgroup label="D. discoideum wild isolates (Holland*, Ahmed* et al. 2025)">
      ${Object.entries(WILD_ISOLATES).map(([id, label]) => `<option value="${id}">${label}</option>`).join("")}
    </optgroup>`;
}

function localBlastProteinOptions() {
  return `<option value="d-discoideum-ax4-prot">D. discoideum AX4 proteins</option>`;
}

// blastp searches proteins, blastn/tblastn search genomes — swap the database
// select (and its label) to match when the program changes.
function syncLocalBlastDb() {
  const prog = document.getElementById("lblast-program");
  const db = document.getElementById("lblast-db");
  const label = document.getElementById("lblast-db-label");
  if (!prog || !db) return;
  const isProt = prog.value === "blastp";
  db.innerHTML = isProt ? localBlastProteinOptions() : localBlastGenomeOptions();
  if (label) label.innerHTML = (isProt ? "Protein set" : "Genome") + ` <span class="required">*</span>`;
}

function renderBlastPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Tools</p>
          <h2>Sequence search (BLAST)</h2>
          <p>BLAST a sequence against the sequenced dictyostelid genomes hosted here — including a panel of <em>D. discoideum</em> wild isolates — hits in <em>D. discoideum</em> link straight to their gene page — or hand off to NCBI for an all-organisms search.</p>
        </div>
      </header>
      <div class="record-body">
        <section class="data-block">
          <h3>Search dictyBase genomes</h3>
          <form class="annotation-form form-wide" id="local-blast-form" novalidate>
            <div class="form-row">
              <div class="form-field">
                <label for="lblast-program">Program <span class="required">*</span></label>
                <select id="lblast-program" name="program" required>
                  <option value="blastn">blastn — nucleotide query</option>
                  <option value="blastp">blastp — protein query vs D. discoideum proteins</option>
                  <option value="tblastn">tblastn — protein query (translated genome search)</option>
                </select>
              </div>
              <div class="form-field">
                <label for="lblast-db" id="lblast-db-label">Genome <span class="required">*</span></label>
                <select id="lblast-db" name="database" required>
                  ${localBlastGenomeOptions()}
                </select>
              </div>
            </div>
            <div class="form-field">
              <label for="lblast-query">Query sequence <span class="required">*</span></label>
              <textarea id="lblast-query" name="query" required rows="7" placeholder="Paste a nucleotide (blastn) or protein (blastp / tblastn) sequence — FASTA or raw&#10;&#10;&gt;my_seq&#10;ATGCATGCATGC..."></textarea>
            </div>
            <div class="form-actions"><button type="submit" class="button primary">Run BLAST</button></div>
          </form>
          <div id="local-blast-results" style="margin-top:14px"></div>
        </section>

        <details class="data-block">
          <summary style="cursor:pointer;font-weight:800">Search NCBI instead (all organisms, protein databases)</summary>
          <form class="annotation-form form-wide" id="blast-form" novalidate style="margin-top:14px">
            <div class="form-field">
              <label for="blast-program">BLAST program <span class="required">*</span></label>
              <select id="blast-program" name="PROGRAM" required>
                <option value="blastn">blastn — nucleotide query vs nucleotide database</option>
                <option value="blastp">blastp — protein query vs protein database</option>
                <option value="blastx">blastx — nucleotide query vs protein database</option>
                <option value="tblastn">tblastn — protein query vs nucleotide database</option>
                <option value="tblastx">tblastx — nucleotide query vs translated nucleotide database</option>
              </select>
            </div>
            <div class="form-field">
              <label for="blast-query">Query sequence <span class="required">*</span></label>
              <textarea id="blast-query" name="QUERY" required rows="8" placeholder="Paste a nucleotide or protein sequence in FASTA format or as raw sequence&#10;&#10;&gt;my_sequence&#10;ATGCATGCATGC..."></textarea>
            </div>
            <div class="form-row">
            <div class="form-field">
              <label for="blast-db">Database</label>
              <select id="blast-db" name="DATABASE">
                <option value="nr">nr — non-redundant (all organisms)</option>
                <option value="refseq_select">RefSeq Select</option>
                <option value="swissprot">UniProtKB/Swiss-Prot</option>
                <option value="pdb">PDB protein sequences</option>
              </select>
            </div>
            <div class="form-field">
              <label for="blast-organism">Limit to organism (optional)</label>
              <select id="blast-organism" name="EQ_MENU">
                <option value="">All organisms</option>
                <optgroup label="Dictyostelids">
                  <option value="Dictyostelium discoideum (taxid:352472)" selected>D. discoideum AX4</option>
                  <option value="Dictyostelium purpureum (taxid:5786)">D. purpureum</option>
                  <option value="Cavenderia fasciculata (taxid:1217542)">C. fasciculata SH3</option>
                  <option value="Heterostelium pallidum (taxid:670386)">H. pallidum PN500</option>
                  <option value="Dictyostelium firmibasis (taxid:77157)">D. firmibasis</option>
                  <option value="Polysphondylium violaceum (taxid:5786)">P. violaceum</option>
                  <option value="Dictyostelia (taxid:30083)">All Dictyostelia</option>
                </optgroup>
                <optgroup label="Broader">
                  <option value="Amoebozoa (taxid:554915)">All Amoebozoa</option>
                  <option value="">All organisms</option>
                </optgroup>
              </select>
            </div>
            </div>
            <div class="form-actions" style="display:flex;gap:10px;flex-wrap:wrap">
              <button type="submit" class="button primary">Run BLAST on NCBI</button>
              <button type="button" id="blast-clear" class="button">Clear</button>
            </div>
            <div id="blast-status" aria-live="polite"></div>
          </form>
        </details>
      </div>
    </article>
  `;
}

// species id -> label for the local BLAST genome picker (keys match serve.py BLAST_DBS / built DBs)
// Comparative species set — one assembly per species. The cross-species
// comparison, conservation track, and "All species" BLAST iterate this.
const LOCAL_BLAST_DBS = {
  "d-discoideum-ax4": "D. discoideum AX4",
  "d-purpureum": "D. purpureum",
  "d-giganteum": "D. giganteum",
  "d-firmibasis": "D. firmibasis",
  "c-fasciculata-sh3": "C. fasciculata SH3",
  "c-polycephalum": "C. polycephalum",
  "s-polycarpum": "S. polycarpum",
  "h-pallidum-pn500": "H. pallidum PN500",
  "h-pallidum-new": "H. pallidum (2026)",
  "p-violaceum": "P. violaceum",
  "d-citrinum": "D. citrinum GS8b",
  "d-dimigraforme": "D. dimigraforme Ar5b",
  "dd-m4b": "D. cf. discoideum M4B",
  "dd-s6b": "D. cf. discoideum S6B",
  "dc-cf3b": "D. citrinum Cf3b",
  "dc-kgl29a": "D. citrinum KGL29A",
  "di-pj11": "D. intermedium PJ11",
};

// Wild isolates from Holland*, Ahmed* et al. 2025 (PNAS, doi:10.1073/pnas.2520843122):
// the conspecific D. discoideum strains ONLY — the "Natural variation" panel.
// Kept separate from the comparative set above (which compares species, not
// conspecific strains). The more distant cf. discoideum M4B/S6B and the 2nd
// D. citrinum (Cf3b) are species-level comparisons and live in LOCAL_BLAST_DBS.
const WILD_ISOLATES = {
  "dd-ax2-214": "D. discoideum AX2-214",
  "dd-cr116c": "D. discoideum CR116C",
  "dd-ot3a": "D. discoideum OT3A",
};

// Submit a heavy BLAST/conservation job (server runs it on a bounded worker
// pool) and poll /api/job until it finishes. `submit` returns {job_id}. Resolves
// to the same payload the synchronous endpoint would have returned; throws on
// server error or timeout. Backs off 300ms → 2s between polls.
async function pollJob(submit) {
  const sub = await submit();
  if (!sub || !sub.job_id) throw new Error(sub && sub.error || "could not queue job");
  const id = sub.job_id;
  let delay = 300;
  for (let i = 0; i < 150; i++) {
    await new Promise((r) => setTimeout(r, delay));
    const j = await (await fetch(`/api/job?id=${encodeURIComponent(id)}`)).json();
    if (j.status === "done") {
      if (j.code && j.code >= 400) throw new Error((j.result && j.result.error) || "job failed");
      return j.result;
    }
    if (j.status === "error") throw new Error(j.error || "job failed");
    delay = Math.min(Math.round(delay * 1.3), 2000);
  }
  throw new Error("timed out");
}

// Render a BLAST hit as a classic pairwise alignment (Query / midline / Sbjct),
// wrapped to 60 columns with running coordinates. Subject advances 3 nt per
// residue for tblastn (translated genome), 1 for blastn; strand from sstart/send.
function blastAlignmentHTML(h, program) {
  const q = h.qseq || "", s = h.sseq || "";
  if (!q || !s) return "";
  const W = 60;
  const sStride = program === "tblastn" ? 3 : 1;
  const sDir = h.send < h.sstart ? -1 : 1;
  const pad = (n) => String(n).padStart(9);
  const PREFIX = " ".repeat(18);   // "Query  " + 9-wide pos + "  "
  let qPos = h.qstart, sPos = h.sstart;
  const out = [];
  for (let i = 0; i < q.length; i += W) {
    const qc = q.slice(i, i + W), sc = s.slice(i, i + W);
    let mid = "";
    for (let k = 0; k < qc.length; k++) {
      const a = qc[k], b = sc[k] || "";
      mid += (a !== "-" && b !== "-" && a.toUpperCase() === b.toUpperCase()) ? "|" : " ";
    }
    const qNon = (qc.match(/[^-]/g) || []).length;
    const sNon = (sc.match(/[^-]/g) || []).length;
    const qEnd = qNon ? qPos + qNon - 1 : qPos;
    const sEnd = sNon ? sPos + sDir * (sNon * sStride - 1) : sPos;
    out.push(`Query  ${pad(qPos)}  ${qc}  ${qEnd}`);
    out.push(`${PREFIX}${mid}`);
    out.push(`Sbjct  ${pad(sPos)}  ${sc}  ${sEnd}`);
    out.push("");
    qPos = qEnd + (qNon ? 1 : 0);
    sPos = sEnd + (sNon ? sDir : 0);
  }
  return `<pre class="blast-aln">${escapeHtml(out.join("\n").replace(/\n+$/, ""))}</pre>`;
}

async function runLocalBlast(form) {
  const results = document.getElementById("local-blast-results");
  if (!results) return;
  const program = form.querySelector("#lblast-program").value;
  const database = form.querySelector("#lblast-db").value;
  const query = form.querySelector("#lblast-query").value.trim();
  if (!query) { results.innerHTML = `<p class="notice">Enter a query sequence.</p>`; return; }
  const dbLabel = database === "all" ? "all species"
    : (LOCAL_BLAST_DBS[database] || WILD_ISOLATES[database] || (database === "d-discoideum-ax4-prot" ? "D. discoideum AX4 proteins" : database));
  results.innerHTML = loadingHTML(`Running ${program} against ${dbLabel}…`);
  try {
    let data;
    if (database === "all") {
      // Heavy multi-genome search — run it as a queued job so it neither holds a
      // request thread nor 503s under load.
      data = await pollJob(() => fetch("/api/blast?async=1", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ program, database, query }),
      }).then((r) => r.json()));
    } else {
      const res = await fetch("/api/blast", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ program, database, query }),
      });
      data = await res.json();
      if (!res.ok) { results.innerHTML = `<p class="notice">${escapeHtml(data.error || "BLAST failed.")}</p>`; return; }
    }
    if (!data.hits || !data.hits.length) { results.innerHTML = `<p class="notice">No hits found (E-value &lt; 1e-3).</p>`; return; }
    const isProt = data.program === "blastp";
    const targetNoun = isProt ? "proteome" : "genome";
    results.innerHTML = `
      <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 10px">${data.count} hit${data.count === 1 ? "" : "s"} · ${escapeHtml(data.program)} · ${data.databases.length} ${targetNoun}${data.databases.length === 1 ? "" : "s"}</p>
      <div class="blast-hits">
        ${data.hits.map((h) => {
          const name = h.gene
            ? `<a class="text-link curated-xref" href="/gene/${encodeURIComponent(h.gene.symbol)}" data-ddb-ref="${escapeHtml(h.gene.ddb)}">${escapeHtml(h.gene.symbol)}</a>`
            : escapeHtml(h.subject);
          // Protein hits are subject=DDB_G with residue coords (no strand); genome
          // hits carry a contig accession + genomic coordinates.
          const loc = isProt
            ? `${escapeHtml(h.subject)} · residues ${Number(h.sstart).toLocaleString()}–${Number(h.send).toLocaleString()}`
            : `${escapeHtml(h.subject)}:${Number(h.sstart).toLocaleString()}–${Number(h.send).toLocaleString()}${h.send < h.sstart ? " (−)" : ""}`;
          const unit = (isProt || data.program === "tblastn") ? "aa" : "bp";
          return `<div class="blast-hit">
            <div class="blast-hit-head"><strong>${name}</strong> <span>${h.identity.toFixed(1)}% identity · ${h.length} ${unit} · E=${escapeHtml(h.evalue)} · ${h.bitscore} bits · ${loc}</span></div>
            ${blastAlignmentHTML(h, data.program)}
          </div>`;
        }).join("")}
      </div>`;
  } catch {
    results.innerHTML = `<p class="notice">Could not reach the BLAST service.</p>`;
  }
}

const browserOrganisms = [
  {
    id: "d-discoideum-ax4",
    label: "D. discoideum AX4",
    assembly: "GCF_000004695.1",
    fastaURL: "/assets/genomes/D_discoideum_AX4_refseq.fna",
    indexURL: "/assets/genomes/D_discoideum_AX4_refseq.fna.fai",
    gffURL: "/assets/genomes/D_discoideum_AX4.gff",
    locus: "NC_007087.3:1-200000"
  },
  {
    id: "d-purpureum",
    label: "D. purpureum",
    assembly: "GCA_000190715.1",
    fastaURL: "/assets/genomes/D_purpureum_browser.fna",
    indexURL: "/assets/genomes/D_purpureum_browser.fna.fai",
    gffURL: "/assets/genomes/D_purpureum_browser.gff",
    locus: "GL870941.1:1-200000"
  },
  {
    id: "d-firmibasis",
    label: "D. firmibasis",
    assembly: "GCA_036169595.1",
    fastaURL: "/assets/genomes/D_firmibasis_browser.fna",
    indexURL: "/assets/genomes/D_firmibasis_browser.fna.fai",
    gffURL: "/assets/genomes/D_firmibasis_browser.gff",
    locus: "CM069765.1:1-200000"
  },
  {
    id: "d-giganteum",
    label: "D. giganteum",
    assembly: "GCA_059609475.1",
    fastaURL: "/assets/genomes/D_giganteum_browser.fna",
    indexURL: "/assets/genomes/D_giganteum_browser.fna.fai",
    gffURL: "/assets/genomes/D_giganteum_browser.gff",
    locus: "CM184267.1:1-200000"
  },
  {
    id: "c-fasciculata-sh3",
    label: "C. fasciculata SH3",
    assembly: "GCA_000203815.1",
    fastaURL: "/assets/genomes/C_fasciculata_SH3_browser.fna",
    indexURL: "/assets/genomes/C_fasciculata_SH3_browser.fna.fai",
    gffURL: "/assets/genomes/C_fasciculata_SH3_browser.gff",
    locus: "GL883006.1:1-200000"
  },
  {
    id: "c-polycephalum",
    label: "C. polycephalum",
    assembly: "GCA_900092265.1",
    fastaURL: "/assets/genomes/C_polycephalum_browser.fna",
    indexURL: "/assets/genomes/C_polycephalum_browser.fna.fai",
    gffURL: null,
    locus: "FLTC01000001.1:1-200000"
  },
  {
    id: "s-polycarpum",
    label: "S. polycarpum",
    assembly: "GCA_900092255.1",
    fastaURL: "/assets/genomes/S_polycarpum_browser.fna",
    indexURL: "/assets/genomes/S_polycarpum_browser.fna.fai",
    gffURL: null,
    locus: "FLTE01000001.1:1-200000"
  },
  {
    id: "h-pallidum-pn500",
    label: "H. pallidum PN500",
    assembly: "GCA_000004825.1",
    fastaURL: "/assets/genomes/H_pallidum_PN500_browser.fna",
    indexURL: "/assets/genomes/H_pallidum_PN500_browser.fna.fai",
    gffURL: "/assets/genomes/H_pallidum_PN500_browser.gff",
    locus: "CP001838.1:1-200000"
  },
  {
    id: "h-pallidum-new",
    label: "H. pallidum (2026)",
    assembly: "GCA_054501735.1",
    fastaURL: "/assets/genomes/H_pallidum_new_browser.fna",
    indexURL: "/assets/genomes/H_pallidum_new_browser.fna.fai",
    gffURL: null,
    locus: "CM137139.1:1-200000"
  },
  {
    id: "p-violaceum",
    label: "P. violaceum",
    assembly: "GCA_000277445.1",
    fastaURL: "/assets/genomes/P_violaceum_browser.fna",
    indexURL: "/assets/genomes/P_violaceum_browser.fna.fai",
    gffURL: "/assets/genomes/P_violaceum_browser.gff",
    locus: "AJWJ01000001.1:1-200000"
  },
  // Holland*, Ahmed* et al. 2025 (PNAS) — new species reps
  { id: "d-citrinum", label: "D. citrinum GS8b", assembly: "GCA_054859325.1", group: "species",
    fastaURL: "/assets/genomes/D_citrinum_GS8b_browser.fna", indexURL: "/assets/genomes/D_citrinum_GS8b_browser.fna.fai",
    gffURL: "/assets/genomes/D_citrinum_GS8b_browser.gff", locus: "GS8b_v4_f1_contig_102_p7:1-200000" },
  { id: "d-dimigraforme", label: "D. dimigraforme Ar5b", assembly: "GCA_054859025.1", group: "species",
    fastaURL: "/assets/genomes/D_dimigraforme_Ar5b_browser.fna", indexURL: "/assets/genomes/D_dimigraforme_Ar5b_browser.fna.fai",
    gffURL: "/assets/genomes/D_dimigraforme_Ar5b_browser.gff", locus: "AR5B_contig_102_p9:1-200000" },
  // Holland*, Ahmed* et al. 2025 — more distant cf. discoideum + the 2nd D. citrinum:
  // species-level comparisons, so grouped with the comparative reps above.
  { id: "dd-m4b", label: "D. cf. discoideum M4B", assembly: "GCA_054859205.1", group: "species",
    fastaURL: "/assets/genomes/Dd_M4B_browser.fna", indexURL: "/assets/genomes/Dd_M4B_browser.fna.fai",
    gffURL: "/assets/genomes/Dd_M4B_browser.gff", locus: "M4B_v4_f1_contig_51_p7:1-200000" },
  { id: "dd-s6b", label: "D. cf. discoideum S6B", assembly: "GCA_054859235.1", group: "species",
    fastaURL: "/assets/genomes/Dd_S6B_browser.fna", indexURL: "/assets/genomes/Dd_S6B_browser.fna.fai",
    gffURL: "/assets/genomes/Dd_S6B_browser.gff", locus: "S6B_v1_f1_contig_206_p11:1-200000" },
  { id: "dc-cf3b", label: "D. citrinum Cf3b", assembly: "GCA_054859145.1", group: "species",
    fastaURL: "/assets/genomes/D_citrinum_Cf3b_browser.fna", indexURL: "/assets/genomes/D_citrinum_Cf3b_browser.fna.fai",
    gffURL: "/assets/genomes/D_citrinum_Cf3b_browser.gff", locus: "CF58_contig_100_p7:1-200000" },
  // Hosted from the submitter GenBank files — still stuck in GenBank's pipeline.
  { id: "dc-kgl29a", label: "D. citrinum KGL29A", assembly: "GenBank pending", group: "species",
    fastaURL: "/assets/genomes/D_citrinum_KGL29A_browser.fna", indexURL: "/assets/genomes/D_citrinum_KGL29A_browser.fna.fai",
    gffURL: "/assets/genomes/D_citrinum_KGL29A_browser.gff", locus: "KGL29Av1_KGL29Av1_contig_1_p5:1-200000" },
  { id: "di-pj11", label: "D. intermedium PJ11", assembly: "GenBank pending", group: "species",
    fastaURL: "/assets/genomes/D_intermedium_PJ11_browser.fna", indexURL: "/assets/genomes/D_intermedium_PJ11_browser.fna.fai",
    gffURL: "/assets/genomes/D_intermedium_PJ11_browser.gff", locus: "PJ11_contig_1_p8:1-200000" },
  // Holland*, Ahmed* et al. 2025 — conspecific D. discoideum wild isolates (Natural variation)
  { id: "dd-ax2-214", label: "D. discoideum AX2-214", assembly: "GCA_054883475.1", group: "isolate",
    fastaURL: "/assets/genomes/Dd_AX2-214_browser.fna", indexURL: "/assets/genomes/Dd_AX2-214_browser.fna.fai",
    gffURL: "/assets/genomes/Dd_AX2-214_browser.gff", locus: "CM142508.1:1-200000" },
  { id: "dd-cr116c", label: "D. discoideum CR116C", assembly: "GCA_054859385.1", group: "isolate",
    fastaURL: "/assets/genomes/Dd_CR116C_browser.fna", indexURL: "/assets/genomes/Dd_CR116C_browser.fna.fai",
    gffURL: "/assets/genomes/Dd_CR116C_browser.gff", locus: "CRII6C_contig_120_p10:1-200000" },
  { id: "dd-ot3a", label: "D. discoideum OT3A", assembly: "GCA_054859355.1", group: "isolate",
    fastaURL: "/assets/genomes/Dd_OT3A_browser.fna", indexURL: "/assets/genomes/Dd_OT3A_browser.fna.fai",
    gffURL: "/assets/genomes/Dd_OT3A_browser.gff", locus: "OT3A_contig_227_p9:1-200000" }
];

let igvBrowser = null;
let igvLastFeature = null;        // {chr,start,end,strand,name} of the last-clicked gene model (for strand, which the popup rows omit)
let igvDocListenerInstalled = false;  // the delegated download click listener is installed once for the page
let pendingBrowserLocus = null;   // set by viewInBrowser(); consumed on next browser load

// Common cloning enzymes (mirrors bench.py RESTRICTION_ENZYMES). Used to draw an
// enzyme-selectable restriction track computed live for the current view.
const RE_ENZYMES = {
  EcoRI: "GAATTC", BamHI: "GGATCC", HindIII: "AAGCTT", XhoI: "CTCGAG", XbaI: "TCTAGA",
  NotI: "GCGGCCGC", NcoI: "CCATGG", NdeI: "CATATG", SalI: "GTCGAC", SpeI: "ACTAGT",
  KpnI: "GGTACC", SacI: "GAGCTC", PstI: "CTGCAG", SmaI: "CCCGGG", BglII: "AGATCT",
  ClaI: "ATCGAT", EcoRV: "GATATC", HpaI: "GTTAAC", NheI: "GCTAGC", AscI: "GGCGCGCC",
  AflII: "CTTAAG", DraI: "TTTAAA", SspI: "AATATT", MfeI: "CAATTG",
};
const RE_COMMON = ["EcoRI", "BamHI", "HindIII", "XhoI", "XbaI", "NotI"];
const RE_MAX_SPAN = 60000;        // compute cut sites only when zoomed to <=60 kb
let restrictionSelectedEnzymes = new Set(Object.keys(RE_ENZYMES));
let restrictionActive = false;
let reRefreshTimer = null;

function revcompDNA(s) {
  return s.split("").reverse().map((c) => ({ A: "T", T: "A", G: "C", C: "G" }[c] || "N")).join("");
}

// The genome browser's current view as {chrom, start, end} (1-based, inclusive).
function igvCurrentRange() {
  if (!igvBrowser) return null;
  try {
    if (typeof igvBrowser.currentLoci === "function") {
      const loci = igvBrowser.currentLoci();
      const s = Array.isArray(loci) ? loci[0] : loci;
      const m = s && String(s).replace(/,/g, "").match(/^(.+):(\d+)-(\d+)$/);
      if (m) return { chrom: m[1], start: +m[2], end: +m[3] };
    }
  } catch { /* fall through */ }
  try {
    const rf = (igvBrowser.referenceFrameList || [])[0];
    if (rf && rf.chr != null) return { chrom: rf.chr, start: Math.max(1, Math.round(rf.start) + 1), end: Math.round(rf.end) };
  } catch { /* ignore */ }
  return null;
}

// Scan the current view's sequence (from /api/region) for the selected enzymes,
// returning IGV annotation features (both strands).
async function buildRestrictionFeatures(genome, chrom, start, end) {
  const r = await fetch(`/api/region?genome=${encodeURIComponent(genome)}&chrom=${encodeURIComponent(chrom)}&start=${start}&end=${end}&strand=%2B&flank=0`);
  const d = await r.json();
  if (!d || !d.seq) return [];
  const seq = d.seq.toUpperCase();
  const base = d.start;   // genomic 1-based start of the returned sequence
  const feats = [];
  for (const enz of restrictionSelectedEnzymes) {
    const site = RE_ENZYMES[enz];
    if (!site) continue;
    for (const pat of new Set([site, revcompDNA(site)])) {
      let i = seq.indexOf(pat);
      while (i !== -1) {
        const gs = base + i;   // 1-based genomic position of the match
        feats.push({ chr: chrom, start: gs - 1, end: gs - 1 + pat.length, name: enz });
        if (feats.length >= 5000) return feats;   // safety cap
        i = seq.indexOf(pat, i + 1);
      }
    }
  }
  return feats;
}

async function refreshRestrictionTrack() {
  if (!restrictionActive || !igvBrowser) return;
  const genome = (document.getElementById("browser-org-select") || {}).value;
  const hint = document.getElementById("browser-restriction-hint");
  const rng = igvCurrentRange();
  if (!genome || !rng) return;
  const reload = (feats) => {
    try { igvBrowser.removeTrackByName("Restriction sites"); } catch { /* older IGV */ }
    if (feats.length) {
      igvBrowser.loadTrack({ name: "Restriction sites", type: "annotation", features: feats,
        displayMode: "EXPANDED", color: "rgb(178,34,52)", height: 46, order: -1 });
    }
  };
  const span = rng.end - rng.start;
  if (span > RE_MAX_SPAN) {
    reload([]);
    if (hint) hint.textContent = `Zoom in to ≤ ${RE_MAX_SPAN / 1000} kb to see cut sites (view is ${Math.round(span / 1000)} kb).`;
    return;
  }
  if (!restrictionSelectedEnzymes.size) {
    reload([]);
    if (hint) hint.textContent = "No enzymes selected — choose enzymes to show cut sites.";
    return;
  }
  try {
    const feats = await buildRestrictionFeatures(genome, rng.chrom, rng.start, rng.end);
    reload(feats);
    if (hint) hint.textContent = `${feats.length} cut site${feats.length === 1 ? "" : "s"} · ${restrictionSelectedEnzymes.size} enzyme${restrictionSelectedEnzymes.size === 1 ? "" : "s"} in view.`;
  } catch { /* leave prior hint */ }
}

function scheduleRestrictionRefresh() {
  if (!restrictionActive) return;
  clearTimeout(reRefreshTimer);
  reRefreshTimer = setTimeout(refreshRestrictionTrack, 400);
}

// Click a gene model in the browser -> download its genomic sequence (Tera Levin's
// request #3/click-to-download). IGV's popup rows carry a "Location" (chr:start-end)
// but not strand, so we hook each feature track's popupData to stash the raw clicked
// feature (which has strand); the Location row is the fallback. The sequence itself
// comes from /api/region, which reads the same per-genome browser FASTA IGV displays,
// so the clicked contig name always resolves.
function hookIGVTracksForDownload(browser) {
  if (!browser || !Array.isArray(browser.trackViews)) return;
  for (const tv of browser.trackViews) {
    const track = tv && tv.track;
    if (!track || track.__dlHooked || typeof track.popupData !== "function"
        || typeof track.clickedFeatures !== "function") continue;
    const orig = track.popupData.bind(track);
    track.popupData = function (clickState, features) {
      try {
        const feats = features || track.clickedFeatures(clickState);
        const raw = feats && feats.length ? (feats[0]._f || feats[0]) : null;
        igvLastFeature = (raw && raw.chr != null && raw.start != null && raw.end != null)
          ? { chr: raw.chr, start: raw.start, end: raw.end, strand: raw.strand || ".", name: raw.name || "" }
          : null;
      } catch { igvLastFeature = null; }
      return orig(clickState, features);
    };
    track.__dlHooked = true;
  }
}

async function igvDownloadRegion(btn, genome, chrom, start, end, strand, name) {
  const orig = btn.textContent;
  btn.disabled = true; btn.textContent = "Downloading…";
  try {
    const r = await fetch(`/api/region?genome=${encodeURIComponent(genome)}&chrom=${encodeURIComponent(chrom)}`
      + `&start=${start}&end=${end}&strand=${encodeURIComponent(strand)}&flank=0`);
    const d = await r.json();
    if (!r.ok || !d.seq) throw new Error(d.error || "no sequence");
    const bp = d.seq.length;
    const label = name || `${d.chrom}:${d.start}-${d.end}`;
    const header = `${label} | ${genome} | ${d.chrom}:${d.start}-${d.end}(${d.strand}) | ${bp} bp`;
    const wrapped = d.seq.replace(/(.{60})/g, "$1\n").replace(/\n$/, "");
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const safe = String(label).replace(/[^\w.-]+/g, "_");
    basketDownload(`>${header}\n${wrapped}\n`, `${safe}_${genome}_${stamp}.fasta`, "text/plain");
    btn.textContent = orig; btn.disabled = false;
  } catch {
    btn.textContent = "Download failed"; setTimeout(() => { btn.textContent = orig; btn.disabled = false; }, 1800);
  }
}

// Install (once per browser) the trackclick handler that appends a "Download
// sequence" button to a gene model's popup, and a delegated click listener that
// runs the download. Re-hook tracks after this whenever the genome/tracks change.
function wireIGVDownloads(browser) {
  hookIGVTracksForDownload(browser);
  if (!igvDocListenerInstalled) {
    igvDocListenerInstalled = true;
    document.addEventListener("click", (ev) => {
      const b = ev.target.closest && ev.target.closest("[data-igv-dl]");
      if (!b) return;
      ev.preventDefault();
      igvDownloadRegion(b, b.dataset.genome, b.dataset.chrom, +b.dataset.start,
        +b.dataset.end, b.dataset.strand, b.dataset.name || "");
    });
  }
  if (browser.__dlWired) return;   // one trackclick handler per browser instance
  browser.__dlWired = true;
  const rowHTML = (e) => {
    if (typeof e === "string") return /^<hr/i.test(e) ? "<hr style=\"margin:5px 0;border:none;border-top:1px solid #e5e7eb\">" : `<div>${escapeHtml(e)}</div>`;
    if (e && e.html) return e.html;
    if (e && e.name) return `<div style="font-size:.75rem"><span style="font-weight:600">${escapeHtml(e.name)}</span>&nbsp;&nbsp;${escapeHtml(String(e.value))}</div>`;
    if (e && e.value != null) return `<div style="font-size:.75rem">${escapeHtml(String(e.value))}</div>`;
    return "";
  };
  browser.on("trackclick", (track, popoverData) => {
    // Only enhance gene-model clicks: GFF features are the ones that add a
    // "Location" row. Anything else (wig/coverage/user tracks) -> default popup.
    const locRow = Array.isArray(popoverData)
      ? popoverData.find((r) => r && r.name === "Location" && typeof r.value === "string") : null;
    if (!locRow) { igvLastFeature = null; return; }
    const v = locRow.value, ci = v.lastIndexOf(":");
    const chrom = v.slice(0, ci);
    const m = v.slice(ci + 1).replace(/,/g, "").match(/(\d+)\s*-\s*(\d+)/);
    if (ci < 0 || !m) { igvLastFeature = null; return; }
    const start = +m[1], end = +m[2];
    let strand = "+";
    if (igvLastFeature && igvLastFeature.chr === chrom && (igvLastFeature.start + 1) === start
        && (igvLastFeature.strand === "+" || igvLastFeature.strand === "-")) strand = igvLastFeature.strand;
    igvLastFeature = null;
    const nameRow = popoverData.find((r) => r && r.name === "Name");
    const name = nameRow ? String(nameRow.value) : "";
    const genome = (document.getElementById("browser-org-select") || {}).value || "";
    if (!genome) return;
    const info = popoverData.map(rowHTML).join("");
    const bp = (end - start + 1).toLocaleString();
    const dl = `<div style="margin-top:8px;border-top:1px solid #e5e7eb;padding-top:8px">
        <button type="button" data-igv-dl data-genome="${escapeHtml(genome)}" data-chrom="${escapeHtml(chrom)}"
          data-start="${start}" data-end="${end}" data-strand="${strand}" data-name="${escapeHtml(name)}"
          style="font-size:.75rem;padding:4px 9px;border:1px solid #d7dee0;border-radius:5px;background:#fff;cursor:pointer">⤓ Download sequence (FASTA)</button>
        <div style="font-size:.66rem;color:#9ca3af;margin-top:3px">Genomic sequence${strand === "-" ? ", − strand" : ""} · ${bp} bp</div>
      </div>`;
    return `<div style="max-width:340px">${info}${dl}</div>`;
  });
}
let pendingBrowserOrg = null;     // organism to open the browser on (default: AX4)

// Open the genome browser on a specific organism at a locus (e.g. a curated
// ortholog's contig:start-end). Consumed by initGenomeBrowser on next load.
function openBrowserAt(orgId, locus) {
  pendingBrowserOrg = orgId || null;
  pendingBrowserLocus = locus || null;
  openTool("genome-browser");
}

// Parse a gene record's location ("NC_007088.5: 1,696,443-1,697,768") into the
// AX4 RefSeq locus the genome browser uses. Coordinate separator may be a hyphen
// or en/em-dash (NCBI records use an en-dash). Returns null when there are no
// coordinates (e.g. "curated locus" / "See NCBI Gene record").
function geneLocus(gene) {
  const m = (gene && gene.location || "").match(/^(N[CW]_[\d.]+)\s*:\s*([\d,]+)\s*[-–—]\s*([\d,]+)/);
  if (!m) return null;
  return { chrom: m[1], start: parseInt(m[2].replace(/,/g, ""), 10), end: parseInt(m[3].replace(/,/g, ""), 10) };
}

function geneDdb(gene) {
  const d = (gene && (gene.veupath || gene.ddb || gene.id) || "").toUpperCase();
  return /^DDB_G\d+$/.test(d) ? d : "";
}

// Show the "view in browser" jump whenever we can place the gene — either its
// location string parses, or it has a DDB_G id we can resolve server-side.
function canViewInBrowser(gene) {
  return !!(geneLocus(gene) || geneDdb(gene));
}

async function viewInBrowser(gene) {
  let loc = geneLocus(gene);
  if (!loc) {
    // Fall back to the authoritative coordinates in gene_models (these always
    // match the browser's contig names), via the neighborhood endpoint.
    const ddb = geneDdb(gene);
    if (!ddb) return;
    try {
      const d = await fetch(`/api/neighborhood?ddb=${encodeURIComponent(ddb)}&k=0`).then((r) => r.json());
      const t = (d.genes || []).find((g) => g.target) || (d.genes || [])[0];
      if (d.chrom && t && t.start && t.end) loc = { chrom: d.chrom, start: t.start, end: t.end };
    } catch { /* fall through */ }
  }
  if (!loc) return;
  const pad = 2000;
  pendingBrowserLocus = `${loc.chrom}:${Math.max(1, loc.start - pad)}-${loc.end + pad}`;
  openTool("genome-browser");
}

function renderGenomeBrowser() {
  const opt = (o) => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.label)} · ${escapeHtml(o.assembly)}</option>`;
  const species = browserOrganisms.filter((o) => o.group !== "isolate");
  const isolates = browserOrganisms.filter((o) => o.group === "isolate");
  const options =
    `<optgroup label="Comparative species">${species.map(opt).join("")}</optgroup>` +
    `<optgroup label="D. discoideum wild isolates (Holland*, Ahmed* et al. 2025)">${isolates.map(opt).join("")}</optgroup>`;
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Tools</p>
          <h2>Genome browser</h2>
          <p>Interactive genome browser for the sequenced dictyostelid species and a panel of <em>D. discoideum</em> wild isolates (Holland*, Ahmed* et al. <a class="text-link" href="https://www.pnas.org/doi/10.1073/pnas.2520843122" target="_blank" rel="noopener">2025, PNAS</a>). Powered by IGV.js.</p>
        </div>
      </header>
      <div class="record-body">
        <div style="margin-bottom:12px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <label for="browser-org-select" style="font-size:0.875rem;font-weight:700">Organism:</label>
          <select id="browser-org-select" style="padding:6px 10px;border:1px solid var(--border,#d1d5db);border-radius:6px;font-size:0.875rem;font-family:inherit">
            ${options}
          </select>
          <span id="browser-gff-note" style="font-size:0.8125rem;color:var(--muted,#6b7280)"></span>
        </div>
        <div style="margin-bottom:10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <label for="browser-gene-search" style="font-size:0.875rem;font-weight:700">Go to gene:</label>
          <input id="browser-gene-search" type="search" list="browser-gene-list" placeholder="symbol or DDB_G — e.g. mhcA, carA-1" style="${FIELD};width:min(260px,100%)" autocomplete="off">
          <datalist id="browser-gene-list"></datalist>
          <button type="button" id="browser-gene-go">Go</button>
          <span id="browser-search-msg" style="font-size:0.8125rem"></span>
        </div>
        <p style="font-size:0.72rem;color:var(--muted,#6b7280);margin:-4px 0 12px">On a non-<em>D. discoideum</em> genome a gene symbol jumps to its <strong>ortholog</strong> here (best tblastn hit of the AX4 protein); you can also enter coordinates or a gene ID from the track.</p>
        <div style="margin-bottom:8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <label for="browser-dl-range" style="font-size:0.875rem;font-weight:700">Download sequence:</label>
          <input id="browser-dl-range" type="text" placeholder="contig:start-end" style="${FIELD};width:min(260px,100%)" autocomplete="off">
          <button type="button" id="browser-dl-view">Use current view</button>
          <button type="button" id="browser-dl-go">Download FASTA</button>
          <span id="browser-dl-msg" style="font-size:0.8125rem"></span>
        </div>
        <div style="margin-bottom:6px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span id="browser-restriction-hint" style="font-size:0.8125rem;color:var(--muted,#6b7280)">Restriction sites <span style="opacity:.8">— zoom into a region (≤ ${RE_MAX_SPAN / 1000} kb) to see cut sites.</span></span>
          <button type="button" id="browser-restriction" aria-pressed="false">Show restriction sites</button>
        </div>
        <details id="browser-enzyme-picker" style="margin-bottom:12px">
          <summary style="cursor:pointer;font-size:0.8125rem;color:var(--muted,#6b7280)">Choose enzymes to show</summary>
          <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">
            <button type="button" id="enzyme-all" style="font-size:.72rem;padding:2px 8px">All</button>
            <button type="button" id="enzyme-none" style="font-size:.72rem;padding:2px 8px">None</button>
            <button type="button" id="enzyme-common" style="font-size:.72rem;padding:2px 8px">Common 6</button>
          </div>
          <div id="browser-enzyme-list" style="display:flex;flex-wrap:wrap;gap:4px 12px;max-width:660px">
            ${Object.keys(RE_ENZYMES).map((e) => `<label style="font-size:.75rem;display:inline-flex;gap:4px;align-items:center;white-space:nowrap"><input type="checkbox" value="${e}" checked>${e} <span style="color:var(--muted,#9ca3af);font-family:ui-monospace,Menlo,monospace">${RE_ENZYMES[e]}</span></label>`).join("")}
          </div>
        </details>
        <details style="margin-bottom:12px">
          <summary style="cursor:pointer;font-size:0.875rem;font-weight:700">Add your own track</summary>
          <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <input id="track-url" aria-label="Track URL" placeholder="track URL — BED, GFF3, VCF, bigWig, BAM…" style="${FIELD};min-width:min(300px,100%);flex:1">
            <input id="track-name" aria-label="Track name" placeholder="track name (optional)" style="${FIELD};width:170px">
            <select id="track-format" aria-label="Track format" style="${FIELD}">
              <option value="">auto-detect</option><option value="bed">BED</option><option value="gff3">GFF3</option><option value="gtf">GTF</option><option value="vcf">VCF</option><option value="bigwig">bigWig</option><option value="bedgraph">bedGraph</option><option value="bam">BAM</option><option value="wig">WIG</option>
            </select>
            <button type="button" id="track-add">Add track</button>
          </div>
          <p style="font-size:0.72rem;color:var(--muted,#6b7280);margin:6px 0 0">Your browser fetches the file directly from the URL, so it must be publicly reachable and CORS-enabled. Indexed formats (BAM, VCF.gz) need their index (.bai / .tbi) at the same location.</p>
          <div id="track-msg" style="font-size:0.8125rem;margin-top:6px"></div>
        </details>
        <div id="igv-container" class="igv-wrap">
          <div class="igv-loading"><span class="spinner" aria-hidden="true"></span>Loading genome browser…</div>
        </div>
      </div>
    </article>
  `;
}

// Rosengarten et al. 2015 developmental RNA-seq time course as IGV wig tracks
// (AX4 only — the genome these gene coordinates + expression values belong to).
const RNASEQ_TPS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11",
                    "12", "14", "16", "18", "20", "22", "24"];
function rnaseqTracks() {
  return RNASEQ_TPS.map((tp, i) => ({
    name: `RNA-seq ${tp}h`,
    url: `/assets/tracks/rnaseq_${tp}h.bedgraph`,
    format: "bedgraph",
    type: "wig",
    height: 32,
    autoscaleGroup: "rnaseq",
    color: `rgb(${i * 2}, ${83 - i * 8}, ${155 - i * 8})`,
  }));
}

function buildIGVOptions(org) {
  // Use the bgzipped + tabix-indexed annotation so IGV byte-ranges only the
  // visible window (built by scripts/build_browser_tracks.py). org.gffURL still
  // points at the plain .gff; the indexed copy is `${gffURL}.gz` (+ .gz.tbi).
  const tracks = org.gffURL ? [{
    name: "Gene annotations",
    url: `${org.gffURL}.gz`,
    indexURL: `${org.gffURL}.gz.tbi`,
    format: "gff3",
    indexed: true,
    displayMode: "EXPANDED",
    color: "rgb(0, 83, 155)"
  }] : [];
  if (org.id === "d-discoideum-ax4") tracks.push(...rnaseqTracks());
  return {
    genome: {
      id: org.id,
      name: org.label,
      fastaURL: org.fastaURL,
      indexURL: org.indexURL,
      tracks
    },
    locus: org.locus
  };
}

function initGenomeBrowser() {
  const container = document.getElementById("igv-container");
  const select = document.getElementById("browser-org-select");
  const note = document.getElementById("browser-gff-note");
  if (!container || !select) return;

  igvBrowser = null;   // container was just re-rendered; build a fresh instance

  const loadBrowser = (org) => {
    if (note) note.textContent = org.gffURL ? "" : "No gene annotations available for this organism.";
    const locus = pendingBrowserLocus; pendingBrowserLocus = null;
    if (igvBrowser) {
      igvBrowser.loadGenome(buildIGVOptions(org).genome)
        .then(() => { hookIGVTracksForDownload(igvBrowser); if (locus) igvBrowser.search(locus); }).catch(() => {});
      return;
    }
    const opts = buildIGVOptions(org);
    if (locus) opts.locus = locus;
    igv.createBrowser(container, opts)
      .then((b) => {
        igvBrowser = b;
        wireIGVDownloads(b);
        try { b.on("locuschange", scheduleRestrictionRefresh); } catch { /* older IGV */ }
      })
      .catch(() => {
        container.innerHTML = `<p style="padding:16px;color:var(--muted,#6b7280)">Browser could not be loaded.</p>`;
      });
  };

  const startWithOrg = (pendingBrowserOrg && browserOrganisms.find((o) => o.id === pendingBrowserOrg)) || browserOrganisms[0];
  pendingBrowserOrg = null;
  if (select) select.value = startWithOrg.id;

  const addBtn = document.getElementById("track-add");
  if (addBtn) addBtn.addEventListener("click", () => {
    const url = (document.getElementById("track-url").value || "").trim();
    const name = (document.getElementById("track-name").value || "").trim();
    const fmt = document.getElementById("track-format").value;
    const msg = document.getElementById("track-msg");
    if (!url) { msg.style.color = "#b91c1c"; msg.textContent = "Enter a track URL."; return; }
    if (!igvBrowser) { msg.style.color = "#b91c1c"; msg.textContent = "Browser still loading — try again in a moment."; return; }
    const cfg = { url, name: name || url.split("/").pop().split("?")[0] };
    if (fmt) cfg.format = fmt;
    if (/\.(bam|cram)(\?|$)/i.test(url)) cfg.indexURL = url + ".bai";
    else if (/\.(vcf|bed|gff3?|gtf)\.gz(\?|$)/i.test(url)) cfg.indexURL = url + ".tbi";
    msg.style.color = "var(--muted,#6b7280)"; msg.textContent = "Loading track…";
    Promise.resolve(igvBrowser.loadTrack(cfg))
      .then(() => { hookIGVTracksForDownload(igvBrowser); msg.style.color = "#047857"; msg.textContent = `Added “${cfg.name}” ✓`; })
      .catch(() => { msg.style.color = "#b91c1c"; msg.textContent = "Could not load that track — check the URL, format, and that the host allows CORS."; });
  });

  // --- Go to gene / locus / ortholog. On AX4 a symbol/DDB_G resolves to its own
  // locus. On any other genome, a D. discoideum symbol jumps to that gene's
  // ORTHOLOG here (best tblastn hit of its protein), and a plain locus / native
  // gene ID is handed to IGV — never a revert to AX4. ---
  const searchMsg = document.getElementById("browser-search-msg");
  const resolveGene = (q) => {
    const nq = normalize(q);
    return geneIndex.find((g) => normalize(g.symbol) === nq || normalize(g.id) === nq
      || (g.synonyms || []).some((s) => normalize(s) === nq));
  };
  // tblastn the AX4 protein against the selected genome and jump to the best hit.
  const findOrtholog = async (entry, org) => {
    searchMsg.style.color = "var(--muted,#6b7280)";
    searchMsg.textContent = `Finding ${entry.symbol} ortholog in ${org.label}… (tblastn)`;
    let fasta;
    try {
      const r = await fetch(`/api/sequence?ddb=${encodeURIComponent(entry.id)}&type=protein&symbol=${encodeURIComponent(entry.symbol)}`);
      fasta = await r.text();
      if (!r.ok || !fasta.startsWith(">")) throw 0;
    } catch { searchMsg.style.color = "#b91c1c"; searchMsg.textContent = `No protein sequence for ${entry.symbol}.`; return; }
    let data;
    try {
      data = await pollJob(() => fetch("/api/blast?async=1", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ program: "tblastn", database: org.id, query: fasta }),
      }).then((r) => r.json()));
      if (data.error) throw 0;
    } catch { searchMsg.style.color = "#b91c1c"; searchMsg.textContent = "Ortholog search could not be run."; return; }
    if (select.value !== org.id) return;   // user switched organism mid-search
    if (!data.hits || !data.hits.length) {
      searchMsg.style.color = "#b91c1c";
      searchMsg.textContent = `No ${entry.symbol} ortholog found in ${org.label} (tblastn, E < 1e-3).`; return;
    }
    const best = data.hits.reduce((a, b) => (b.bitscore > a.bitscore ? b : a));
    const strong = new Set(data.hits.filter((h) => h.bitscore >= 0.6 * best.bitscore).map((h) => h.subject));
    const lo = Math.min(Number(best.sstart), Number(best.send));
    const hi = Math.max(Number(best.sstart), Number(best.send));
    if (igvBrowser) Promise.resolve(igvBrowser.search(`${best.subject}:${Math.max(1, lo - 2000)}-${hi + 2000}`)).catch(() => {});
    const para = strong.size > 1 ? ` · ⚠ ${strong.size} loci (paralogs?)` : "";
    searchMsg.style.color = "var(--muted,#6b7280)";
    searchMsg.textContent = `${entry.symbol} ortholog → ${best.subject} (${Math.round(best.identity)}% id)${para}`;
  };
  const goToGene = () => {
    const q = (document.getElementById("browser-gene-search").value || "").trim();
    if (!q || !searchMsg) return;
    const curOrg = browserOrganisms.find((o) => o.id === select.value);
    if (select.value !== "d-discoideum-ax4") {
      if (!igvBrowser) return;
      // A known D. discoideum gene -> find its ortholog here; else treat as a locus.
      const entry = resolveGene(q);
      if (entry) { findOrtholog(entry, curOrg); return; }
      searchMsg.style.color = "var(--muted,#6b7280)"; searchMsg.textContent = "Searching…";
      Promise.resolve(igvBrowser.search(q))
        .then(() => { searchMsg.textContent = ""; })
        .catch(() => {
          const eg = `${((curOrg && curOrg.locus) || "contig:1-200000").split(":")[0]}:1-20000`;
          searchMsg.style.color = "#b91c1c";
          searchMsg.textContent = `“${q}” not found in ${curOrg ? curOrg.label : "this genome"}. Try a gene symbol (finds its ortholog) or coordinates (e.g. ${eg}).`;
        });
      return;
    }
    // An AX2-214 gene id on the AX4 view: jump to its AX4 ortholog (the first,
    // if it is in a paralog family; the message says how many there are).
    if (looksLikeAltGeneId(q) && !resolveGene(q)) {
      const a2 = normalizeAltGeneId(q);
      searchMsg.style.color = "var(--muted,#6b7280)"; searchMsg.textContent = "Searching…";
      fetch(`/api/search?q=${encodeURIComponent(a2)}&limit=40`).then((r) => r.json()).then((data) => {
        const hits = (data.results || []).filter((r) => r.via && /^DDB_G\d+$/.test(r.ddb || ""));
        const entry = hits.map((h) => geneIndex.find((g) => g.id === h.ddb)).find(Boolean);
        const loc = entry && geneLocus(entry);
        if (!loc) { searchMsg.style.color = "#b91c1c"; searchMsg.textContent = `No AX4 gene with coordinates for ${a2}.`; return; }
        const more = hits.length > 1 ? ` (1 of ${hits.length} in its orthogroup)` : "";
        searchMsg.textContent = `${a2} → ${entry.symbol} · ${loc.chrom}${more}`;
        if (igvBrowser) igvBrowser.search(`${loc.chrom}:${Math.max(1, loc.start - 2000)}-${loc.end + 2000}`);
      }).catch(() => { searchMsg.style.color = "#b91c1c"; searchMsg.textContent = `Could not look up ${a2} right now.`; });
      return;
    }
    const entry = resolveGene(q) || searchIndex(q, 1)[0];
    const loc = entry && geneLocus(entry);
    if (!loc) { searchMsg.style.color = "#b91c1c"; searchMsg.textContent = `No AX4 coordinates for “${q}”.`; return; }
    searchMsg.style.color = "var(--muted,#6b7280)"; searchMsg.textContent = `${entry.symbol} · ${loc.chrom}`;
    const locusStr = `${loc.chrom}:${Math.max(1, loc.start - 2000)}-${loc.end + 2000}`;
    if (igvBrowser) igvBrowser.search(locusStr);
  };
  const geneInput = document.getElementById("browser-gene-search");
  const goBtn = document.getElementById("browser-gene-go");
  if (goBtn) goBtn.addEventListener("click", goToGene);
  if (geneInput) {
    geneInput.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); goToGene(); } });
    geneInput.addEventListener("input", () => {
      const dl = document.getElementById("browser-gene-list");
      // Symbols are valid everywhere now: their own locus on AX4, their ortholog
      // locus on any other genome.
      if (dl) dl.innerHTML = searchIndex(geneInput.value, 8).map((g) => `<option value="${escapeHtml(g.symbol)}">`).join("");
    });
  }

  // --- Download a specific sequence range from the current genome ---
  const dlRangeEl = document.getElementById("browser-dl-range");
  const dlMsg = document.getElementById("browser-dl-msg");
  const dlViewBtn = document.getElementById("browser-dl-view");
  if (dlViewBtn) dlViewBtn.addEventListener("click", () => {
    const rng = igvCurrentRange();
    if (rng && dlRangeEl) dlRangeEl.value = `${rng.chrom}:${rng.start}-${rng.end}`;
    else if (dlMsg) dlMsg.textContent = "Open a locus first.";
  });
  const dlGoBtn = document.getElementById("browser-dl-go");
  if (dlGoBtn) dlGoBtn.addEventListener("click", () => {
    const raw = ((dlRangeEl && dlRangeEl.value) || "").trim().replace(/,/g, "");
    const m = raw.match(/^(.+):(\d+)-(\d+)$/);
    if (!m) { if (dlMsg) { dlMsg.style.color = "#b91c1c"; dlMsg.textContent = "Enter a range like contig:start-end (or use current view)."; } return; }
    if (+m[2] > +m[3]) { if (dlMsg) { dlMsg.style.color = "#b91c1c"; dlMsg.textContent = "Start must be ≤ end."; } return; }
    if (dlMsg) { dlMsg.style.color = ""; dlMsg.textContent = ""; }
    igvDownloadRegion(dlGoBtn, select.value, m[1], +m[2], +m[3], "+", `${m[1]}_${m[2]}-${m[3]}`);
  });

  // --- Restriction sites: enzyme-selectable, computed live for the current view ---
  const restrictionBtn = document.getElementById("browser-restriction");
  const restrictionHint = document.getElementById("browser-restriction-hint");
  const HINT_DEFAULT = restrictionHint ? restrictionHint.innerHTML : "";
  const setRestrictionBtn = () => {
    if (!restrictionBtn) return;
    restrictionBtn.disabled = false;
    restrictionBtn.textContent = restrictionActive ? "Hide restriction sites" : "Show restriction sites";
    restrictionBtn.setAttribute("aria-pressed", restrictionActive ? "true" : "false");
  };
  if (restrictionBtn) restrictionBtn.addEventListener("click", () => {
    if (!igvBrowser) return;
    restrictionActive = !restrictionActive;
    setRestrictionBtn();
    if (restrictionActive) { refreshRestrictionTrack(); }
    else {
      try { igvBrowser.removeTrackByName("Restriction sites"); } catch { /* older IGV */ }
      if (restrictionHint) restrictionHint.innerHTML = HINT_DEFAULT;
    }
  });
  // Enzyme picker: checkboxes + All / None / Common presets.
  const enzymeList = document.getElementById("browser-enzyme-list");
  if (enzymeList) enzymeList.addEventListener("change", (e) => {
    const cb = e.target;
    if (!cb || cb.type !== "checkbox") return;
    if (cb.checked) restrictionSelectedEnzymes.add(cb.value); else restrictionSelectedEnzymes.delete(cb.value);
    refreshRestrictionTrack();
  });
  const setEnzymes = (names) => {
    restrictionSelectedEnzymes = new Set(names);
    if (enzymeList) enzymeList.querySelectorAll("input[type=checkbox]").forEach((cb) => { cb.checked = restrictionSelectedEnzymes.has(cb.value); });
    refreshRestrictionTrack();
  };
  const allBtn = document.getElementById("enzyme-all");
  const noneBtn = document.getElementById("enzyme-none");
  const commonBtn = document.getElementById("enzyme-common");
  if (allBtn) allBtn.addEventListener("click", () => setEnzymes(Object.keys(RE_ENZYMES)));
  if (noneBtn) noneBtn.addEventListener("click", () => setEnzymes([]));
  if (commonBtn) commonBtn.addEventListener("click", () => setEnzymes(RE_COMMON));

  // Match the "Go to gene" affordance to the selected genome: AX4 takes symbols /
  // DDB_G ids; other genomes take a gene ID from their track or plain coordinates.
  const updateSearchHint = (org) => {
    if (!geneInput) return;
    geneInput.placeholder = (org && org.id !== "d-discoideum-ax4")
      ? "gene → its ortholog here, or coordinates — e.g. mhcA"
      : "symbol or DDB_G — e.g. mhcA, carA-1";
  };
  const run = () => {
    setRestrictionBtn();
    updateSearchHint(startWithOrg);
    loadBrowser(startWithOrg);
    select.addEventListener("change", () => {
      restrictionActive = false;   // track is dropped on genome reload
      setRestrictionBtn();
      if (restrictionHint) restrictionHint.innerHTML = HINT_DEFAULT;
      const dl = document.getElementById("browser-dl-range");
      if (dl) dl.value = "";       // ranges are genome-specific
      const org = browserOrganisms.find((o) => o.id === select.value);
      updateSearchHint(org);
      if (org) loadBrowser(org);
    });
  };

  if (window.igv) {
    run();
  } else {
    const script = document.createElement("script");
    script.src = "/assets/vendor/igv.min.js";  // self-hosted (no CDN dependency)
    script.onload = run;
    script.onerror = () => {
      container.innerHTML = `<p style="padding:16px;color:var(--muted,#6b7280)">IGV.js could not be loaded.</p>`;
    };
    document.head.appendChild(script);
  }
}

// ---- Education hub: life cycle, glossary, concept quiz, primer ----
const LIFE_CYCLE = [
  { id: "growth", name: "Vegetative growth", time: "while food lasts",
    summary: "Single amoebae crawl through the soil eating bacteria by phagocytosis and divide every few hours — the unicellular, feeding phase.",
    markers: ["myoB", "phg1a", "rasS"] },
  { id: "starvation", name: "Starvation & cAMP signaling", time: "0–6 h",
    summary: "When food runs out, cells stop dividing, become aggregation-competent, and begin secreting and sensing pulses of the chemoattractant cAMP.",
    markers: ["acaA", "carA", "pdsA", "gpaB", "dagA"] },
  { id: "aggregation", name: "Aggregation (streaming)", time: "~6–10 h",
    summary: "Cells chemotax up relayed cAMP waves toward signaling centers, forming branching streams, and switch on cell–cell adhesion.",
    markers: ["carA", "acaA", "csaA", "gbpC"] },
  { id: "mound", name: "Mound", time: "~10–14 h",
    summary: "~100,000 cells pile into a mound and begin choosing fates — prestalk vs prespore — under the morphogen DIF-1 and continued cAMP signaling.",
    markers: ["ecmA", "pspA", "dimB", "gtaC"] },
  { id: "slug", name: "Slug (migration)", time: "~14–20 h",
    summary: "The mound forms a motile slug with prestalk cells at the front and prespore cells behind; it migrates toward light and warmth (photo/thermotaxis).",
    markers: ["ecmA", "ecmB", "pspA", "cudA", "amtC"] },
  { id: "culmination", name: "Culmination → fruiting body", time: "~20–24 h",
    summary: "The slug stands up: prestalk cells vacuolate into a dead stalk that lifts a sorus of spores. Spores disperse and germinate into new amoebae — the cycle repeats.",
    markers: ["ecmB", "cotB", "cotC", "spiA", "tagC"] },
];

// Original, copyright-free schematic figures instructors can download for slides/handouts.
const TEACHING_FIGURES = [
  {
    id: "dicty-fruiting-body",
    title: "Fruiting body anatomy",
    caption: "The mature sorocarp: a sorus of spores held aloft by a dead cellular stalk on a basal disc.",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 380" role="img" aria-labelledby="fbt fbd" font-family="'Helvetica Neue',Arial,sans-serif">
  <title id="fbt">Dictyostelium fruiting body anatomy</title>
  <desc id="fbd">A schematic of the mature fruiting body (sorocarp): a sorus of spores on a cellular stalk rising from a basal disc.</desc>
  <rect width="360" height="380" fill="#ffffff"/>
  <ellipse cx="150" cy="350" rx="58" ry="13" fill="#0a4f47"/>
  <polygon points="138,344 162,344 156,152 144,152" fill="#9fb8d6" stroke="#0a4f47" stroke-width="1.5"/>
  <g stroke="#0a4f47" stroke-width="1" opacity="0.35">
    <line x1="145" y1="200" x2="155" y2="200"/><line x1="144" y1="244" x2="156" y2="244"/>
    <line x1="143" y1="288" x2="157" y2="288"/><line x1="141" y1="324" x2="159" y2="324"/>
  </g>
  <circle cx="150" cy="110" r="50" fill="#f4c84a" stroke="#d9a92a" stroke-width="2"/>
  <g fill="#a9781a" opacity="0.55">
    <circle cx="132" cy="94" r="5"/><circle cx="150" cy="86" r="5"/><circle cx="168" cy="96" r="5"/>
    <circle cx="124" cy="112" r="5"/><circle cx="143" cy="108" r="5"/><circle cx="161" cy="110" r="5"/><circle cx="176" cy="118" r="5"/>
    <circle cx="134" cy="130" r="5"/><circle cx="152" cy="128" r="5"/><circle cx="168" cy="132" r="5"/>
  </g>
  <g font-size="13" fill="#1a2b3c">
    <line x1="196" y1="92" x2="234" y2="72" stroke="#6b7280" stroke-width="1"/>
    <text x="238" y="69">Sorus</text><text x="238" y="85" font-size="11" fill="#6b7280">ball of spores</text>
    <line x1="120" y1="112" x2="78" y2="112" stroke="#6b7280" stroke-width="1"/>
    <text x="14" y="109">Spores</text>
    <line x1="157" y1="248" x2="234" y2="248" stroke="#6b7280" stroke-width="1"/>
    <text x="238" y="245">Stalk</text><text x="238" y="261" font-size="11" fill="#6b7280">dead, vacuolated cells</text>
    <line x1="206" y1="350" x2="234" y2="350" stroke="#6b7280" stroke-width="1"/>
    <text x="238" y="354">Basal disc</text>
  </g>
</svg>`,
  },
  {
    id: "dicty-slug-patterning",
    title: "Slug cell-type patterning",
    caption: "The migrating pseudoplasmodium: prestalk cells at the anterior tip, prespore cells in the posterior.",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 232" role="img" aria-labelledby="slt sld" font-family="'Helvetica Neue',Arial,sans-serif">
  <title id="slt">Dictyostelium slug cell-type patterning</title>
  <desc id="sld">A migrating slug showing prestalk cells in the anterior ~20% and prespore cells in the posterior ~80%, moving toward light and heat.</desc>
  <rect width="380" height="232" fill="#ffffff"/>
  <defs><clipPath id="slugClip"><rect x="100" y="126" width="220" height="52" rx="26"/></clipPath></defs>
  <line x1="298" y1="72" x2="92" y2="72" stroke="#0b746a" stroke-width="2"/>
  <polygon points="92,72 105,65 105,79" fill="#0b746a"/>
  <text x="200" y="56" text-anchor="middle" font-size="12.5" fill="#1a2b3c">Migration toward light &amp; heat</text>
  <line x1="24" y1="192" x2="356" y2="192" stroke="#cbd5e1" stroke-width="1.5"/>
  <line x1="300" y1="186" x2="356" y2="186" stroke="#9fb8d6" stroke-width="3" stroke-dasharray="2 6" opacity="0.7"/>
  <g clip-path="url(#slugClip)"><rect x="100" y="126" width="46" height="52" fill="#5f93cb"/></g>
  <polygon points="112,128 84,114 116,150" fill="#5f93cb" stroke="#7da3cf" stroke-width="1.5"/>
  <rect x="100" y="126" width="220" height="52" rx="26" fill="none" stroke="#7da3cf" stroke-width="2"/>
  <g font-size="12.5" fill="#1a2b3c">
    <line x1="96" y1="120" x2="72" y2="92" stroke="#6b7280" stroke-width="1"/>
    <text x="14" y="88">Tip (organizer)</text>
    <line x1="120" y1="178" x2="74" y2="206" stroke="#6b7280" stroke-width="1"/>
    <text x="8" y="222">Prestalk (anterior ~20%)</text>
    <line x1="250" y1="178" x2="306" y2="206" stroke="#6b7280" stroke-width="1"/>
    <text x="372" y="222" text-anchor="end">Prespore (posterior ~80%)</text>
    <text x="328" y="183" font-size="10.5" fill="#6b7280">slime trail</text>
  </g>
</svg>`,
  },
  {
    id: "dicty-aggregation-camp",
    title: "Aggregation & cAMP relay",
    caption: "Starving cells chemotax up relayed cAMP waves toward a signaling center, forming branching streams.",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 300" role="img" aria-labelledby="agt agd" font-family="'Helvetica Neue',Arial,sans-serif">
  <title id="agt">Dictyostelium aggregation and cAMP relay</title>
  <desc id="agd">Cells stream toward a central cAMP signaling source along outward-propagating waves during aggregation.</desc>
  <rect width="380" height="300" fill="#ffffff"/>
  <g fill="none" stroke="#0b746a" stroke-dasharray="4 7">
    <circle cx="160" cy="150" r="40" opacity="0.55"/><circle cx="160" cy="150" r="72" opacity="0.4"/>
    <circle cx="160" cy="150" r="104" opacity="0.28"/><circle cx="160" cy="150" r="134" opacity="0.18"/>
  </g>
  <circle cx="160" cy="150" r="22" fill="none" stroke="#f4c84a" stroke-width="2.5" opacity="0.8"/>
  <circle cx="160" cy="150" r="13" fill="#0a4f47"/>
  <g fill="#0b746a" opacity="0.85">
    <ellipse cx="300" cy="150" rx="7" ry="4"/><ellipse cx="276" cy="150" rx="7" ry="4"/><ellipse cx="252" cy="150" rx="7" ry="4"/>
    <ellipse cx="64" cy="68" rx="7" ry="4" transform="rotate(40 64 68)"/><ellipse cx="88" cy="92" rx="7" ry="4" transform="rotate(40 88 92)"/><ellipse cx="112" cy="116" rx="7" ry="4" transform="rotate(40 112 116)"/>
    <ellipse cx="160" cy="288" rx="4" ry="7"/><ellipse cx="160" cy="264" rx="4" ry="7"/><ellipse cx="160" cy="240" rx="4" ry="7"/>
  </g>
  <g fill="#0a4f47">
    <polygon points="238,150 250,145 250,155"/>
    <polygon points="126,130 134,120 138,131"/>
    <polygon points="160,226 155,238 165,238"/>
  </g>
  <g font-size="12.5" fill="#1a2b3c">
    <line x1="160" y1="135" x2="160" y2="40" stroke="#6b7280" stroke-width="1"/>
    <text x="160" y="34" text-anchor="middle">Signaling center (cAMP source)</text>
    <line x1="232" y1="118" x2="300" y2="92" stroke="#6b7280" stroke-width="1"/>
    <text x="304" y="89">cAMP</text><text x="304" y="104" font-size="11" fill="#6b7280">waves</text>
    <line x1="276" y1="158" x2="276" y2="208" stroke="#6b7280" stroke-width="1"/>
    <text x="276" y="224" text-anchor="middle">Cells stream in (chemotaxis)</text>
  </g>
</svg>`,
  },
];

// ---- "Start here": an on-ramp for researchers new to Dictyostelium ----
const START_WHY = [
  ["Haploid genetics", "One gene knockout gives a clean null — no need to make homozygotes, so loss-of-function phenotypes show up immediately."],
  ["A 24-hour life cycle", "Starving cells chemotax, cooperate, and build a multicellular fruiting body in a day — chemotaxis, signaling, and development in one organism."],
  ["Human-disease relevance", "Roughly two-thirds of its ~13,900 genes have human orthologs; a tractable model for neurodegeneration, mitochondrial disease, autophagy, and infection."],
  ["Cheap, fast, safe", "Grows in simple liquid medium or on bacteria, doubles in ~8–12 h, and is non-pathogenic (biosafety level 1)."],
  ["Genetically tractable", "Homologous-recombination knockouts, REMI, RNAi, and CRISPR-Cas9 all work in the haploid genome."],
  ["A premier cell-biology model", "Foundational for chemotaxis, phagocytosis, macropinocytosis, cytokinesis, and the evolution of multicellularity."],
];
const START_STEPS = [
  ["See if it fits your question", "Browse the research areas Dictyostelium excels in — each with marker genes, protocols, and key papers.", "/research-areas", "Research areas"],
  ["Find your genes of interest", "Search by symbol, or filter the whole catalog by phenotype, ortholog, disease link, or expression.", "/search/advanced", "Advanced gene finder"],
  ["Get strains & plasmids", "Order from the community Dicty Stock Center.", "/stock-center", "Dicty Stock Center"],
  ["Grow the cells", "Media, buffers, and growth protocols — axenic in HL5 or on bacteria.", "/research/techniques/media", "Media & buffers"],
  ["Make mutants", "Transformation protocols, plus a CRISPR guide designer with genome off-target checking.", "/tools/lab", "Lab tools"],
  ["Analyze", "Search by sequence (BLAST), browse the genome, and compare expression.", "/tools/blast", "BLAST"],
];
const START_FAQ = [
  ["What is Dictyostelium discoideum?", "A social amoeba (a “cellular slime mold”) that lives in forest soil. It grows as single amoebae that eat bacteria, but when food runs out, up to ~100,000 cells stream together and build a multicellular fruiting body in about 24 hours — making it a uniquely visual, tractable model for chemotaxis, cell–cell signaling, and development."],
  ["Why use it as a model organism?", "It is haploid (one knockout gives an immediate phenotype), cheap and safe to grow, and genetically tractable (homologous recombination, REMI, RNAi, and CRISPR). Its ~34 Mb genome has ~13,900 genes, about two-thirds with human orthologs — so it models human biology and disease while being far easier to manipulate than animal cells."],
  ["What is AX4, and how is it different from NC4?", "NC4 is the original wild isolate, collected from soil, and grows on bacteria. AX4 is an axenic lab strain derived from NC4 that also grows in liquid HL5 medium without bacteria — convenient for large-scale culture. AX4 is the reference genome on this site."],
  ["How do I obtain strains and plasmids?", "From the Dicty Stock Center (under Community → Stock Center), the community repository that distributes Dictyostelium strains and plasmids."],
  ["Can I do CRISPR in Dictyostelium?", "Yes — CRISPR-Cas9 is now standard for marker-free knockouts and edits. You can design guides with genome off-target checking on the Lab tools page."],
  ["How long is the life cycle?", "About 24 hours from the onset of starvation to a mature fruiting body, passing through aggregation, mound, slug, and culmination. Step through each stage on the Learn page."],
  ["How are the cells grown?", "Axenic strains (AX2/AX3/AX4) grow in liquid HL5 medium; any strain can be grown on a lawn of bacteria. See the media and growth protocols under Research → Techniques."],
  ["Is it pathogenic? What biosafety level?", "No — Dictyostelium is non-pathogenic and handled at biosafety level 1. It is even used as a host to study human pathogens such as Legionella and Mycobacterium."],
  ["Where is the genome, and how do I search it?", "Use the gene search on the home page or the Advanced gene finder, browse the assembly in the Genome browser, and search by sequence with BLAST — all on this site."],
];

function openStart(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/start");
  if (!researchShell) return;
  researchShell.innerHTML = renderStartPage();
  researchShell.removeAttribute("hidden");
  scrollToEl(researchShell);
}

function renderStartPage() {
  const why = START_WHY.map(([h, b]) =>
    `<div class="start-why-card"><strong>${escapeHtml(h)}</strong><span>${escapeHtml(b)}</span></div>`).join("");
  const steps = START_STEPS.map(([h, b, href, label], i) => {
    const ext = /^https?:/.test(href);
    const link = `<a class="text-link" href="${escapeHtml(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${escapeHtml(label)}${ext ? " ↗" : ""}</a>`;
    return `<li class="start-step"><span class="start-step-n">${i + 1}</span><div><strong>${escapeHtml(h)}</strong><p>${escapeHtml(b)} ${link}</p></div></li>`;
  }).join("");
  const faq = START_FAQ.map(([q, a]) =>
    `<details class="faq-item"><summary>${escapeHtml(q)}</summary><div class="faq-a">${escapeHtml(a)}</div></details>`).join("");
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Start here</p>
        <h2>New to <em>Dictyostelium</em>?</h2>
        <p><em>Dictyostelium discoideum</em> — the social amoeba — is one of biology's most tractable model organisms: a haploid genome rich in human-disease genes, a dramatic 24-hour life cycle, and decades of community tools. This page is the on-ramp: why researchers choose it, and how to get going.</p>
      </div></header>
      <div class="record-body">
        <h3 id="why">Why Dictyostelium?</h3>
        <div class="start-why">${why}</div>

        <h3 id="get-started" style="margin-top:28px">Getting started — a path</h3>
        <ol class="start-steps">${steps}</ol>

        <h3 id="faq" style="margin-top:28px">Frequently asked questions</h3>
        <div class="faq">${faq}</div>

        <h3 style="margin-top:28px">Keep learning</h3>
        <p style="font-size:.9rem">See the <a class="text-link" href="/research-areas">research areas</a> Dicty excels in, explore the interactive <a class="text-link" href="/education">life cycle, glossary, and quiz</a>, the step-by-step <a class="text-link" href="/research/techniques">lab protocols</a>, and the <a class="text-link" href="/community/labs">labs worldwide</a> working on <em>Dictyostelium</em>.</p>
      </div>
    </article>`;
}

// Site orientation guide (/guide) — a plain map of what's here and where to find
// it, for people arriving at the rebuilt dictyBase (and for beta reviewers).
// Framed as orientation, not as a comparison to any prior site.
function renderGuidePage() {
  const here = [
    ["/search/advanced", "Gene records", "Every gene with GO, phenotype, ortholog, human-disease links, protein structure, and expression. Search from the box at the top of any page, or filter with the advanced finder."],
    ["/tools/genome-browser", "Genomes &amp; browser", "20 sequenced dictyostelid genomes in an interactive browser."],
    ["/tools/blast", "BLAST", "Search the genomes and proteomes by DNA or protein sequence."],
    ["/stock-center", "Stock Center", "The full Dicty Stock Center catalog. Browse and order strains and plasmids."],
    ["/tools", "Analysis tools", "GO enrichment, gene-set analysis, expression, CRISPR and primer design, and more."],
    ["/community/annotations", "Curation", "How gene annotations are curated here, and how to contribute one."],
  ].map(([href, h, b]) => `<div class="start-why-card"><strong><a class="text-link" href="${href}">${h}</a></strong><span>${b}</span></div>`).join("");

  const tasks = [
    ["Look up a gene", "Type a gene symbol or DDB_G id into the search box at the top of any page.", "/search/advanced", "Advanced gene finder"],
    ["Search by sequence", "Paste a DNA or protein sequence to BLAST it against the dictyostelid genomes and proteomes.", "/tools/blast", "BLAST"],
    ["Order strains or plasmids", "Browse the Dicty Stock Center catalog and add items to an order.", "/stock-center", "Stock Center"],
    ["Analyze a gene list", "Run GO enrichment or gene-set analysis on a list of genes.", "/tools/enrichment", "GO enrichment"],
    ["Browse a genome", "Move along any assembly and jump to a gene or region.", "/tools/genome-browser", "Genome browser"],
    ["Download data or use the API", "Bulk FASTA and GFF3 downloads, plus a JSON API for programmatic access.", "/tools/downloads", "Downloads"],
  ].map(([h, b, href, label], i) => `<li class="start-step"><span class="start-step-n">${i + 1}</span><div><strong>${h}</strong><p>${b} <a class="text-link" href="${href}">${label}</a></p></div></li>`).join("");

  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Guide</p>
        <h2>Getting around dictyBase</h2>
        <p>dictyBase is the community resource for <em>Dictyostelium</em> genes, genomes, strains, and tools, rebuilt as a modern, faster site now hosted at Duke University. It is currently in beta while we validate the data. This page is a quick orientation to what is here and where to find it.</p>
      </div></header>
      <div class="record-body">
        <h3 id="whats-here">What's here</h3>
        <div class="start-why">${here}</div>

        <h3 id="find" style="margin-top:28px">Finding your way around</h3>
        <ol class="start-steps">${tasks}</ol>

        <h3 id="beta" style="margin-top:28px">This is a beta</h3>
        <p style="font-size:.9rem">We are still validating data, so some records may be incomplete or need correction. If something looks wrong, missing, or confusing, please tell us: use <a class="text-link" href="/community/corrections">Submit corrections</a> or email <a class="text-link" href="mailto:matt.scaglione@duke.edu">matt.scaglione@duke.edu</a>. Your feedback directly shapes what launches.</p>
      </div>
    </article>`;
}

// "Site guide" pill beside the search bar for new visitors. It shows on the home
// view for up to GUIDE_SHOW_LIMIT visits, or until the visitor opens the guide or
// dismisses it — whichever comes first (all persisted per browser).
const GUIDE_SEEN_KEY = "dictybase:guideSeen";        // opened or dismissed -> hide for good
const GUIDE_COUNT_KEY = "dictybase:guideShownCount"; // how many home visits we've shown it on
const GUIDE_SHOW_LIMIT = 3;
function guideSeen() { try { return localStorage.getItem(GUIDE_SEEN_KEY) === "1"; } catch { return false; } }
function guideShownCount() { try { return parseInt(localStorage.getItem(GUIDE_COUNT_KEY) || "0", 10) || 0; } catch { return 0; } }
function bumpGuideShownCount() { try { localStorage.setItem(GUIDE_COUNT_KEY, String(guideShownCount() + 1)); } catch { /* private mode */ } }
function markGuideSeen() {
  try { localStorage.setItem(GUIDE_SEEN_KEY, "1"); } catch { /* private mode: just hide */ }
  const g = document.getElementById("search-guide");
  if (g) g.hidden = true;
}

function openGuide(updateRoute = true) {
  markGuideSeen();
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/guide");
  if (!researchShell) return;
  researchShell.innerHTML = renderGuidePage();
  researchShell.removeAttribute("hidden");
  scrollToEl(researchShell);
}

// Install-the-app help (/install): dictyBase is a PWA, which people don't think
// of as an "app", so this spells out the browser-based install per device.
function renderInstallPage() {
  const note = (t) => `<p style="font-size:.9rem;color:var(--muted,#6b7280);margin:0 0 8px">${t}</p>`;
  const step = (n, html) => `<li class="start-step"><span class="start-step-n">${n}</span><div><p>${html}</p></div></li>`;
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Install the app</p>
        <h2>Add dictyBase to your device</h2>
        <p>dictyBase is a <strong>web app</strong>. You install it straight from your browser: there is nothing to download, and it is not in the App Store or Google Play. Once installed it sits as an icon on your home screen or desktop and opens in its own full-screen window, like any other app. It stays up to date automatically, because it is the live site.</p>
      </div></header>
      <div class="record-body">
        <h3 id="iphone">iPhone or iPad</h3>
        ${note("Use <strong>Safari</strong> (Add to Home Screen is not available in Chrome on iOS). The buttons below belong to Safari itself, not to the dictyBase page.")}
        <ol class="start-steps">
          ${step(1, "Open <strong>dicty.org</strong> in Safari.")}
          ${step(2, "In <strong>Safari's toolbar</strong> (not on the web page), tap the <strong>Share</strong> button: a square with an arrow pointing up. It is in the bar at the <strong>bottom</strong> of the screen on iPhone, or the <strong>top right</strong> on iPad. If you do not see the toolbar, tap once near the bottom edge of the screen to bring it back.")}
          ${step(3, "Scroll down the list and tap <strong>Add to Home Screen</strong>.")}
          ${step(4, "Tap <strong>Add</strong> in the top right. The dictyBase icon is now on your home screen.")}
        </ol>

        <h3 id="android" style="margin-top:28px">Android phone or tablet</h3>
        ${note("Use <strong>Chrome</strong>.")}
        <ol class="start-steps">
          ${step(1, "Open <strong>dicty.org</strong> in Chrome.")}
          ${step(2, "Tap the <strong>&#8942;</strong> menu in the top right.")}
          ${step(3, "Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>, then confirm. The icon appears on your home screen.")}
        </ol>

        <h3 id="desktop" style="margin-top:28px">Windows or Mac computer</h3>
        ${note("Use <strong>Chrome</strong> or <strong>Edge</strong>.")}
        <ol class="start-steps">
          ${step(1, "Open <strong>dicty.org</strong> in Chrome or Edge.")}
          ${step(2, "In the <strong>address bar</strong>, click the small <strong>install icon</strong> (a monitor with a down arrow). If you do not see it, open the <strong>&#8942;</strong> menu and choose <strong>Install dictyBase&hellip;</strong> (Chrome) or <strong>Apps &rarr; Install this site as an app</strong> (Edge).")}
          ${step(3, "Click <strong>Install</strong>. It opens in its own window and is added to your applications.")}
        </ol>

        <h3 style="margin-top:28px">Removing it</h3>
        <p style="font-size:.9rem">Delete the icon like any app: long-press on a phone, or right-click and uninstall on a computer.</p>
      </div>
    </article>`;
}

function openInstall(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/install");
  if (!researchShell) return;
  researchShell.innerHTML = renderInstallPage();
  researchShell.removeAttribute("hidden");
  scrollToEl(researchShell);
}

// "Is Dictyostelium right for my question?" — the research-areas map.
// Each area links the fields Dicty excels in to verified marker genes (gene
// records on this site), relevant protocols, and a scoped literature search.
// Gene symbols below were checked against assets/gene_index.json so the
// /gene/<symbol> links resolve; protocol slugs exist under /research/techniques.
const RESEARCH_AREAS = [
  {
    id: "chemotaxis",
    icon: "🧭",
    title: "Chemotaxis & cell migration",
    question: "How do cells sense gradients and move?",
    blurb: "Starving cells chemotax toward cAMP with textbook precision, making the amoeba the premier model for eukaryotic gradient sensing, directed motility, and the PI3K/PTEN and Ras/Rac signaling that steers a crawling cell — the same machinery that drives neutrophil chasing and metastasis.",
    genes: ["carA-1", "gpaB", "acaA", "pikA", "pten", "pkbA", "rasC", "racE"],
    protocols: [["Grow & starve cells", "growth"], ["Develop on agar", "development"]],
    pubmed: 'chemotaxis OR "cell migration"',
  },
  {
    id: "development",
    icon: "🍄",
    title: "Development & multicellularity",
    question: "How do single cells build a body?",
    blurb: "When food runs out, up to ~100,000 cells aggregate, sort, and culminate into a fruiting body in 24 hours — a self-organizing program of cell–cell signaling, stalk-vs-spore differentiation, and pattern formation that models the origins of multicellularity.",
    genes: ["acaA", "csaA", "gbpC", "ecmA", "ecmB", "pspA", "cudA", "gtaC"],
    protocols: [["Methods for development", "development"], ["Whole-mount in situ", "wmish"]],
    pubmed: "development OR multicellular OR morphogenesis",
  },
  {
    id: "social-evolution",
    icon: "🤝",
    title: "Social evolution & ecology",
    question: "How do amoebae cooperate, cheat, and farm?",
    blurb: "A wild fruiting body is built from unrelated cells, so cooperation carries a conflict of interest, and Dictyostelium has become a premier model for the evolution of social behavior: kin recognition through the tgr allorecognition genes, cheater mutants that grab more than their share of the spore mass, and even primitive farming of bacteria carried between generations (Strassmann, Queller, Shaulsky and others).",
    genes: ["tgrB1", "tgrC1", "csaA", "fbxA", "dimA", "rtoA", "chtB", "comH"],
    protocols: [["Grow & starve cells", "growth"], ["Develop on agar", "development"]],
    pubmed: '"social evolution" OR cheating OR altruism OR "kin recognition" OR cooperation OR farming',
  },
  {
    id: "autophagy",
    icon: "♻️",
    title: "Autophagy & lysosomal biology",
    question: "How do cells recycle themselves?",
    blurb: "Development is fuelled by autophagy, and the conserved ATG machinery is intact yet non-essential in the haploid genome — so clean autophagy nulls are easy to make. A leading model for autophagy, lysosomal storage disease (Batten disease / NCL), and neurodegeneration.",
    genes: ["atg1", "atg5", "atg7", "atg8", "atg9", "atg12", "vmp1"],
    protocols: [["Transformation protocols", "transformation-protocols"], ["RNAi knockdown", "rnai-procedure"]],
    pubmed: "autophagy",
  },
  {
    id: "host-pathogen",
    icon: "🦠",
    title: "Phagocytosis & host–pathogen",
    question: "How do cells eat — and fight infection?",
    blurb: "As a professional phagocyte that hunts bacteria, Dictyostelium shares its eating-and-killing machinery with macrophages, and is a tractable host for human pathogens such as Legionella, Mycobacterium, and Pseudomonas — innate immunity without the animal.",
    genes: ["myoB", "sibA", "talA", "corA", "kil1", "vatA", "phg1a", "nramp1"],
    protocols: [["Grow on bacteria", "growth"], ["Feed heat-killed bacteria", "addheatkilledbac"]],
    pubmed: "phagocytosis OR Legionella OR Mycobacterium",
  },
  {
    id: "cytokinesis",
    icon: "🔬",
    title: "Cytokinesis & the cytoskeleton",
    question: "How does a cell divide and hold its shape?",
    blurb: "Foundational work on non-muscle myosin II, actin dynamics, and the contractile ring was done here — cells lacking myosin II survive on a surface, letting you dissect cytokinesis genetically in ways animal cells won't allow.",
    genes: ["mhcA", "mlcE", "racE", "dynA", "clcA", "abpA", "forA"],
    protocols: [["Isolate the cytoskeleton", "cytoisol"], ["Myosin ATPase assay", "atpasemyoassay"]],
    pubmed: "cytokinesis OR myosin",
  },
  {
    id: "disease-models",
    icon: "🧬",
    title: "Human disease models",
    question: "Is my disease gene conserved here?",
    blurb: "About two-thirds of Dictyostelium genes have human orthologs, many tied to disease — mitochondrial disorders, neurodegeneration, Batten disease, and immune deficiency. Browse the ortholog–disease map to see if your gene of interest has a tractable amoeba counterpart.",
    genes: ["cln5", "cln3", "ppt1", "tpp1", "ndufs4", "sodA", "nramp1", "mfeB"],
    protocols: [["Transformation protocols", "transformation-protocols"], ["REMI mutagenesis", "remi-mutagenesis"]],
    pubmed: '"disease model" OR ortholog OR neurodegeneration',
    more: ["/community/disease-models", "Browse the disease-model table →"],
  },
];

function areaPubMedUrl(area) {
  return `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(`Dictyostelium AND (${area.pubmed})`)}`;
}

function openResearchAreas(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/research-areas");
  if (!researchShell) return;
  researchShell.innerHTML = renderResearchAreasPage();
  researchShell.removeAttribute("hidden");
  scrollToEl(researchShell);
}

function renderResearchAreasPage() {
  const cards = RESEARCH_AREAS.map((a) => {
    const genes = a.genes.map((g) =>
      `<a class="ra-gene" href="/gene/${encodeURIComponent(g)}">${escapeHtml(g)}</a>`).join("");
    const protocols = a.protocols.map(([label, slug]) =>
      `<a class="text-link" href="/research/techniques/${encodeURIComponent(slug)}">${escapeHtml(label)}</a>`).join(" · ");
    const lit = `<a class="text-link" href="${areaPubMedUrl(a)}" target="_blank" rel="noopener">Key literature ↗</a>`;
    const more = a.more
      ? ` · <a class="text-link" href="${escapeHtml(a.more[0])}">${escapeHtml(a.more[1])}</a>`
      : "";
    return `
      <section class="ra-card" id="area-${a.id}">
        <h3 class="ra-title"><span class="ra-icon" aria-hidden="true">${a.icon}</span> ${escapeHtml(a.title)}</h3>
        <p class="ra-q">${escapeHtml(a.question)}</p>
        <p class="ra-blurb">${escapeHtml(a.blurb)}</p>
        <p class="ra-label">Marker genes</p>
        <div class="ra-genes">${genes}</div>
        <p class="ra-foot">Protocols: ${protocols} &nbsp;·&nbsp; ${lit}${more}</p>
      </section>`;
  }).join("");
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Research areas</p>
        <h2>Is <em>Dictyostelium</em> right for my question?</h2>
        <p>The amoeba is a powerhouse in a handful of fields. Find yours below — each links to the <strong>marker genes</strong> to study, the <strong>protocols</strong> to run, and the <strong>literature</strong> to read. If your question maps onto one of these, Dicty is likely a strong, fast, and cheap model for it.</p>
      </div></header>
      <div class="record-body">
        <div class="ra-grid">${cards}</div>
        <p class="ra-note">Marker genes link to records on this site; gene picks and protocols are starting points, not an exhaustive list. New to the organism? Start with <a class="text-link" href="/start">Why Dictyostelium</a>, or order strains from the <a class="text-link" href="/stock-center">Dicty Stock Center</a>.</p>
      </div>
    </article>`;
}

function openEducation(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/education");
  if (!researchShell) return;
  researchShell.innerHTML = renderEducationPage();
  researchShell.removeAttribute("hidden");
  scrollToEl(researchShell);
  initEducation();
}

function renderEducationPage() {
  const steps = LIFE_CYCLE.map((s, i) =>
    `<button type="button" class="lc-stage${i === 0 ? " active" : ""}" data-stage="${i}">
       <span class="lc-num">${i + 1}</span><span class="lc-name">${escapeHtml(s.name)}</span><span class="lc-time">${escapeHtml(s.time)}</span>
     </button>`).join('<span class="lc-arrow" aria-hidden="true">→</span>');
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Education</p>
        <h2>Learn <em>Dictyostelium</em></h2>
        <p><em>Dictyostelium discoideum</em> is a social amoeba and a premier teaching organism: cheap and safe to grow, with a dramatic 24-hour life cycle that takes single cells through chemotaxis, cooperation, and multicellular development — and a genome full of human-disease orthologs. Use the interactive life cycle, glossary, and quiz below with your students.</p>
      </div></header>
      <div class="record-body">
        <h3 id="life-cycle">The life cycle <span style="font-size:.75rem;font-weight:500;color:var(--muted,#6b7280)">— click a stage</span></h3>
        <div class="lc-stepper">${steps}</div>
        <div class="lc-detail" data-stage-detail></div>

        <h3 id="glossary" style="margin-top:26px">Glossary</h3>
        <input id="glossary-filter" type="search" placeholder="Filter terms…" aria-label="Filter glossary" style="${FIELD};width:100%;max-width:340px;margin-bottom:10px">
        <div data-glossary><p class="notice muted">Loading glossary…</p></div>

        <h3 id="quiz" style="margin-top:26px">Concept self-quiz</h3>
        <div data-quiz><p class="notice muted">Loading quiz…</p></div>
        <div class="quiz-print-area" data-quiz-print-area aria-hidden="true"></div>

        <h3 id="figures" style="margin-top:26px">Teaching figures <span style="font-size:.75rem;font-weight:500;color:var(--muted,#6b7280)">— free to use in your slides</span></h3>
        <p style="font-size:.875rem">Original schematic diagrams you can download and drop straight into lecture slides or handouts. These are copyright-free — use and adapt them freely, no attribution required.</p>
        <div class="edu-figures">${TEACHING_FIGURES.map((f) => `
          <figure class="edu-figure">
            <div class="edu-figure-art">${f.svg}</div>
            <figcaption><strong>${escapeHtml(f.title)}</strong><span>${escapeHtml(f.caption)}</span></figcaption>
            <button type="button" class="ghost-btn edu-fig-dl" data-fig="${f.id}">Download SVG</button>
          </figure>`).join("")}</div>

        <h3 style="margin-top:26px">Classroom lab materials</h3>
        <p style="font-size:.875rem">Ready-to-use undergraduate lab protocols (chemotaxis, cell migration, the life cycle, and more) are on the <a class="text-link" href="/research/teaching-labs">Teaching labs</a> page.</p>
      </div>
    </article>`;
}

function renderLifeCycleDetail(i) {
  const el = document.querySelector("[data-stage-detail]");
  if (!el) return;
  const s = LIFE_CYCLE[i];
  el.innerHTML = `
    <h4 style="margin:0 0 6px">${escapeHtml(s.name)} <span style="font-weight:500;color:var(--muted,#6b7280)">· ${escapeHtml(s.time)}</span></h4>
    <p style="margin:0 0 8px">${escapeHtml(s.summary)}</p>
    <p style="margin:0;font-size:.8125rem"><strong>Marker genes:</strong> ${s.markers.map((m) => `<a class="text-link" href="/gene/${encodeURIComponent(m)}">${escapeHtml(m)}</a>`).join(", ")}</p>`;
}

async function initEducation() {
  renderLifeCycleDetail(0);
  document.querySelectorAll(".lc-stage").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".lc-stage").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderLifeCycleDetail(parseInt(btn.dataset.stage, 10));
    });
  });
  // Glossary
  const gEl = document.querySelector("[data-glossary]");
  if (gEl) {
    try {
      const terms = ((await (await fetch("/assets/glossary.json")).json()).terms || [])
        .sort((a, b) => a.term.localeCompare(b.term));
      const render = (f) => {
        const q = (f || "").trim().toLowerCase();
        const shown = q ? terms.filter((t) => t.term.toLowerCase().includes(q) || t.def.toLowerCase().includes(q)) : terms;
        gEl.innerHTML = `<dl class="glossary">${shown.map((t) => `<dt>${escapeHtml(t.term)}</dt><dd>${escapeHtml(t.def)}</dd>`).join("")}</dl>`;
      };
      render("");
      const inp = document.getElementById("glossary-filter");
      if (inp) inp.addEventListener("input", () => render(inp.value));
    } catch { gEl.innerHTML = `<p class="notice muted">Glossary unavailable.</p>`; }
  }
  // Quiz (scored, resettable, printable)
  const qEl = document.querySelector("[data-quiz]");
  const printArea = document.querySelector("[data-quiz-print-area]");
  if (qEl) {
    try {
      const questions = (await (await fetch("/assets/quiz.json")).json()).questions || [];
      const total = questions.length;
      const state = new Map(); // qi -> chosen choice index

      const countCorrect = () => [...state.entries()].filter(([qi, ci]) => ci === questions[qi].answer).length;
      const updateScore = () => {
        const el = qEl.querySelector("[data-score]");
        if (!el) return;
        const done = state.size, correct = countCorrect();
        const pct = done ? Math.round((correct / done) * 100) : 0;
        el.textContent = done === total
          ? `Quiz complete — ${correct} / ${total} correct (${pct}%)`
          : `Answered ${done} / ${total} · ${correct} correct`;
        el.classList.toggle("done", done === total);
      };

      const mount = () => {
        state.clear();
        qEl.innerHTML = `
          <div class="quiz-scorebar">
            <span class="quiz-score" data-score>Answered 0 / ${total}</span>
            <span class="quiz-actions">
              <button type="button" class="ghost-btn" data-quiz-reset>Reset</button>
              <button type="button" class="ghost-btn" data-quiz-print>Print / save results</button>
            </span>
          </div>
          ${questions.map((q, i) => `
            <div class="quiz-q" data-qi="${i}">
              <p class="quiz-prompt"><strong>${i + 1}.</strong> ${escapeHtml(q.q)}</p>
              <div class="quiz-choices">${q.choices.map((c, ci) => `<button type="button" class="quiz-choice" data-qi="${i}" data-ci="${ci}">${escapeHtml(c)}</button>`).join("")}</div>
              <p class="quiz-feedback" data-feedback="${i}" hidden></p>
            </div>`).join("")}`;
        updateScore();
      };

      const printResults = () => {
        if (printArea) {
          const done = state.size, correct = countCorrect();
          const pct = done ? Math.round((correct / done) * 100) : 0;
          const rows = questions.map((q, i) => {
            const chosen = state.has(i) ? state.get(i) : null;
            const choices = q.choices.map((c, ci) => {
              const isAns = ci === q.answer, isPick = ci === chosen;
              const mark = isAns ? " ✓" : (isPick ? " ✗ (your answer)" : "");
              return `<li class="${isAns ? "pa-correct" : (isPick ? "pa-wrong" : "")}">${escapeHtml(c)}${mark}</li>`;
            }).join("");
            return `<div class="pa-q"><p class="pa-prompt"><strong>${i + 1}. ${escapeHtml(q.q)}</strong></p><ul>${choices}</ul><p class="pa-explain">${escapeHtml(q.explain)}</p></div>`;
          }).join("");
          printArea.innerHTML = `
            <h2>dictyBase — Concept self-quiz</h2>
            <p class="pa-score">Score: ${correct} / ${total} correct${done < total ? ` (${done} of ${total} answered)` : ""} · ${pct}%</p>
            ${rows}
            <p class="pa-foot">dictyBase · Learn Dictyostelium · /education</p>`;
          document.body.classList.add("print-quiz");
          const cleanup = () => { document.body.classList.remove("print-quiz"); window.removeEventListener("afterprint", cleanup); };
          window.addEventListener("afterprint", cleanup);
          setTimeout(cleanup, 1500);
        }
        window.print();
      };

      mount();
      qEl.addEventListener("click", (e) => {
        if (e.target.closest("[data-quiz-reset]")) { mount(); return; }
        if (e.target.closest("[data-quiz-print]")) { printResults(); return; }
        const b = e.target.closest(".quiz-choice");
        if (!b) return;
        const qi = +b.dataset.qi, ci = +b.dataset.ci, q = questions[qi];
        if (state.has(qi)) return; // lock each question after first answer
        state.set(qi, ci);
        const wrap = qEl.querySelector(`.quiz-q[data-qi="${qi}"]`);
        wrap.querySelectorAll(".quiz-choice").forEach((c, idx) => {
          c.disabled = true;
          if (idx === q.answer) c.classList.add("correct");
          else if (idx === ci) c.classList.add("wrong");
        });
        const fb = qEl.querySelector(`[data-feedback="${qi}"]`);
        fb.hidden = false;
        fb.innerHTML = `${ci === q.answer ? "✓ Correct. " : "✗ "}${escapeHtml(q.explain)}`;
        fb.className = `quiz-feedback ${ci === q.answer ? "ok" : "no"}`;
        updateScore();
      });
    } catch { qEl.innerHTML = `<p class="notice muted">Quiz unavailable.</p>`; }
  }

  // Teaching figures: download the inline SVG as a file
  document.querySelectorAll(".edu-fig-dl").forEach((btn) => {
    btn.addEventListener("click", () => {
      const svg = btn.closest(".edu-figure")?.querySelector("svg");
      if (!svg) return;
      const src = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' + svg.outerHTML;
      const url = URL.createObjectURL(new Blob([src], { type: "image/svg+xml" }));
      const a = document.createElement("a");
      a.href = url; a.download = `${btn.dataset.fig || "dicty-figure"}.svg`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });
}

function hideContentSections() {
  showHomeChrome(false);
  [recordShell, toolsShell, organismShell, communityShell, researchShell].forEach((shell) => {
    if (shell) {
      shell.innerHTML = "";
      shell.setAttribute("hidden", "");
    }
  });
}

function openOrganism(id, updateRoute = true) {
  hideContentSections();
  const org = organisms.find((o) => o.id === id);
  if (!org) return;
  if (updateRoute) history.pushState(null, "", `/organisms/${encodeURIComponent(id)}`);
  if (organismShell) {
    organismShell.innerHTML = renderOrganismPage(org);
    organismShell.removeAttribute("hidden");
  }
  const shell = document.querySelector("#organism");
  if (shell) scrollToY(shell.offsetTop - 60);
}

function renderOrganismPage(org) {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Organism · ${escapeHtml(org.group)}</p>
          <h2><em>${escapeHtml(org.name)}</em></h2>
          <p>${escapeHtml(org.description)}</p>
        </div>
        <a class="button primary" href="${escapeHtml(org.ncbiUrl)}" target="_blank" rel="noopener">NCBI Assembly</a>
      </header>
      <div class="record-body">
        <div class="section-grid">
          <section class="data-block">
            <h3>Assembly</h3>
            <div class="kv">
              <span>Accession</span><strong><a class="text-link" href="${escapeHtml(org.ncbiUrl)}" target="_blank" rel="noopener">${escapeHtml(org.assembly)}</a></strong>
              <span>Assembly name</span><strong>${escapeHtml(org.assemblyName)}</strong>
              <span>Genome size</span><strong>${escapeHtml(org.genomeSize)}</strong>
              <span>Chromosomes</span><strong>${escapeHtml(org.chromosomes)}</strong>
              <span>Genes</span><strong>${escapeHtml(org.genes)}</strong>
            </div>
          </section>
          <section class="data-block">
            <h3>External resources</h3>
            <div class="kv">
              <span>NCBI</span><strong><a class="text-link" href="${escapeHtml(org.ncbiUrl)}" target="_blank" rel="noopener">${escapeHtml(org.assembly)}</a></strong>
              ${org.amoebaDbUrl ? `<span>AmoebaDB</span><strong><a class="text-link" href="${escapeHtml(org.amoebaDbUrl)}" target="_blank" rel="noopener">AmoebaDB record</a></strong>` : ""}
            </div>
          </section>
        </div>

        <section class="data-block">
          <h3>Genome download</h3>
          <p>Genome sequence archived locally from NCBI (${escapeHtml(org.assembly)}). Gzipped FASTA format.</p>
          <a class="button primary" href="${escapeHtml(org.genomeFile)}" download>Download genome FASTA (.fna.gz)</a>
        </section>

        <section class="data-block">
          <h3>Source publications</h3>
          <ul class="list">
            ${org.papers.map((p) => `
              <li>
                <strong><a href="${escapeHtml(p.url)}" target="_blank" rel="noopener">${escapeHtml(p.title)}</a></strong>
                <span>${escapeHtml(p.journal)} · PMID ${escapeHtml(p.pmid)}</span>
              </li>
            `).join("")}
          </ul>
        </section>
      </div>
    </article>
  `;
}

function openCommunity(section, updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", `/community/${encodeURIComponent(section)}`);
  renderCommunity(section);
  const shell = document.querySelector("#community");
  // Carry the gene context from a per-gene "Report an error" link into the form
  // so the reporter (and the curator) know which page it is about.
  if (section === "corrections") {
    const g = new URLSearchParams(location.search).get("gene");
    if (g) {
      const pageEl = document.getElementById("corr-page");
      if (pageEl && !pageEl.value) pageEl.value = `/gene/${g}`;
      const descEl = document.getElementById("corr-description");
      if (descEl) requestAnimationFrame(() => descEl.focus());
    }
  }
  const pi = section === "labs" ? new URLSearchParams(location.search).get("pi") : null;
  const target = pi ? document.getElementById(`lab-${slugify(pi)}`) : null;
  if (target) {
    highlightElement(target);
    // Jump straight to the PI (instant, not smooth) and clear the ~89px
    // sticky header plus a small gap so the name is visible.
    window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - 100), behavior: "instant" });
  } else if (shell) {
    scrollToY(shell.offsetTop - 60);
  }
}

function renderCommunity(section) {
  if (!communityShell) return;
  if (section === "meetings") {
    communityShell.innerHTML = renderMeetingsPage();
    communityShell.removeAttribute("hidden");
    loadMeetingMedia();
  } else if (section === "labs") {
    communityShell.innerHTML = renderLabsPage();
    communityShell.removeAttribute("hidden");
    initLabsFilter();
  } else if (section === "annotations") {
    communityShell.innerHTML = renderAnnotationsPage();
    communityShell.removeAttribute("hidden");
    initCurationWizard();
  } else if (section === "upload-data") {
    communityShell.innerHTML = renderUploadDataPage();
    communityShell.removeAttribute("hidden");
  } else if (section === "corrections") {
    communityShell.innerHTML = renderCorrectionsPage();
    communityShell.removeAttribute("hidden");
  } else if (section === "suggestions") {
    communityShell.innerHTML = renderSuggestionsPage();
    communityShell.removeAttribute("hidden");
  } else if (section === "award-recipients") {
    communityShell.innerHTML = renderAwardRecipientsPage();
    communityShell.removeAttribute("hidden");
  } else if (section === "disease-models") {
    communityShell.innerHTML = renderDiseaseModelsPage();
    communityShell.removeAttribute("hidden");
    loadDiseaseModels();
  } else if (section === "jobs") {
    communityShell.innerHTML = renderJobsPage();
    communityShell.removeAttribute("hidden");
    loadJobs();
  } else if (section === "listserv") {
    communityShell.innerHTML = renderListservPage();
    communityShell.removeAttribute("hidden");
    loadListservArchive();
  } else if (section === "news") {
    communityShell.innerHTML = renderDictyNewsPage();
    communityShell.removeAttribute("hidden");
  } else if (section === "directory") {
    communityShell.innerHTML = renderColleagueDirectoryPage();
    communityShell.removeAttribute("hidden");
    initColleagueDirectory();
  } else {
    communityShell.innerHTML = "";
    communityShell.setAttribute("hidden", "");
  }
}

// group: "dicty" = about Dictyostelium (the cellular slime mould this database
// covers); "other" = myxomycetes / Physarum and general "slime mould" coverage,
// a distinct group of acellular slime moulds often confused with Dictyostelium.
const DICTY_NEWS = [
  { group: "dicty", title: "Professor Bonner and the slime moulds (Horizon)", source: "BBC Horizon documentary",
    note: "The documentary featuring John Bonner, the pioneer of Dictyostelium research.",
    url: "https://video.alexanderstreet.com/watch/professor-bonner-and-the-slime-moulds" },
  { group: "dicty", title: "The amoeba that farms its own bacteria", source: "WIRED, 2011",
    note: "Dictyostelium farming, covered by WIRED.",
    url: "https://www.wired.com/2011/01/bacteria-farming-amoeba/" },
  { group: "dicty", title: "The Social Amoebae", source: "Scientific American, John Bonner (1949)",
    note: "The classic popular account of the Dictyostelium life cycle, by the founder of the field.",
    url: "https://www.scientificamerican.com/article/the-social-amoebae/" },
  { group: "dicty", title: "Bonner's time-lapse films of the cellular slime mould", source: "ASU Embryo Project",
    note: "The famous mid-century films of Dictyostelium aggregation, migration, and fruiting.",
    url: "https://embryo.asu.edu/pages/slime-mold-video" },
  { group: "dicty", title: "Cheating is easy for the social amoeba", source: "ScienceDaily / Baylor College of Medicine, 2008",
    note: "How some Dictyostelium cells make more than their share of spores, and the genes behind it.",
    url: "https://www.sciencedaily.com/releases/2008/02/080213133350.htm" },
  { group: "other", title: "What is a slime mould? — an educational video", source: "YouTube",
    note: "A general explainer of slime moulds.",
    url: "https://www.youtube.com/watch?v=vlANF-v9lb0" },
  { group: "other", title: "Barry Webb's slime mould macro photography", source: "Barry Webb Images",
    note: "Award-winning close-up photographs of myxomycetes and their fruiting bodies.",
    url: "https://www.barrywebbimages.co.uk/Images/Macro/Slime-Moulds-Myxomycetes" },
  { group: "other", title: "The wonder of slime moulds (with photographs)", source: "BBC News",
    note: "A feature with striking pictures.",
    url: "https://www.bbc.co.uk/news/articles/c9d9409p76qo" },
  { group: "other", title: "Slime mould, dark matter, and transport networks", source: "The Guardian, 2025",
    note: "What slime moulds reveal about networks, from cosmology to cities.",
    url: "https://www.theguardian.com/commentisfree/2025/jan/08/slime-mould-dark-matter-transport-networks" },
  { group: "other", title: "Slime mould recreates the Tokyo rail network", source: "National Geographic",
    note: "The classic Physarum network-building result.",
    url: "https://www.nationalgeographic.com/science/article/slime-mould-attacks-simulates-tokyo-rail-network" },
  { group: "other", title: "The surprising “intelligence” of slime mould", source: "The New York Times, 2010",
    note: "Physarum problem-solving.",
    url: "https://www.nytimes.com/2010/01/26/science/26obmold.html" },
  { group: "other", title: "Slime mould versus the people", source: "Engelsberg Ideas",
    note: "An essay comparing slime moulds to human social phenomena.",
    url: "https://engelsbergideas.com/essays/slime-mould-versus-the-people/" },
  { group: "other", title: "Slime moulds on the radio", source: "BBC Radio",
    note: "A radio programme on slime mould biology.",
    url: "https://www.bbc.co.uk/programmes/m002691y" },
  { group: "other", title: "Slime moulds in The New York Times", source: "The New York Times, 2011",
    note: "A feature on slime mould biology.",
    url: "https://www.nytimes.com/2011/10/04/science/04slime.html" },
];

function renderDictyNewsPage() {
  const item = (n) => `
    <li style="margin:0 0 14px;padding:0 0 14px;border-bottom:1px solid var(--line,#eef2f3)">
      <a class="text-link" href="${escapeHtml(n.url)}" target="_blank" rel="noopener noreferrer" style="font-weight:600;font-size:1rem">${escapeHtml(n.title)}</a>
      <div style="font-size:.72rem;color:var(--muted,#9ca3af);margin:2px 0 0">${escapeHtml(n.source)}</div>
      ${n.note ? `<p style="font-size:.875rem;color:var(--muted,#6b7280);margin:3px 0 0">${escapeHtml(n.note)}</p>` : ""}
    </li>`;
  const list = (g) => `<ul style="list-style:none;padding:0;margin:0">${DICTY_NEWS.filter((n) => n.group === g).map(item).join("")}</ul>`;
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Dicty in the news</h2>
          <p>Slime moulds in the popular press, radio, and film — articles and videos for the curious and for outreach. External links open in a new tab.</p>
        </div>
      </header>
      <div class="record-body">
        <h3 style="margin:0 0 10px">Dictyostelium</h3>
        ${list("dicty")}
        <h3 style="margin:22px 0 4px">Other slime moulds</h3>
        <p style="font-size:.875rem;color:var(--muted,#6b7280);margin:0 0 12px">Myxomycetes and <em>Physarum</em> are acellular (plasmodial) slime moulds. They are a different group from the cellular slime mould <em>Dictyostelium</em> this database covers, and the two are often confused. Included here for interest and outreach.</p>
        ${list("other")}
      </div>
    </article>`;
}

// --- Community colleague directory --------------------------------------
function renderColleagueDirectoryPage() {
  const f = (id, label, opts = {}) => `
    <div class="form-field" style="margin:0 0 10px">
      <label for="${id}" style="display:block;font-weight:600;font-size:.8125rem;margin:0 0 3px">${label}${opts.req ? ' <span style="color:var(--red,#c0392b)">*</span>' : ""}</label>
      ${opts.textarea
        ? `<textarea id="${id}" rows="2" style="width:100%;${FIELD}"></textarea>`
        : `<input id="${id}" type="${opts.type || "text"}" style="width:100%;${FIELD}">`}
    </div>`;
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Community</p>
        <h2>Colleague directory</h2>
        <p>The <em>Dictyostelium</em> community directory. Search for colleagues and reveal their email, or add and update your own entry to be listed here and to join the dictyNews mailing list. Only people who have opted in are listed, and no contact details other than email are shown.</p>
      </div></header>
      <div class="record-body">
        <div style="margin-bottom:16px">
          <input id="colleague-q" type="search" autocomplete="off" placeholder="Search by name, institution, research interest, or gene…" aria-label="Search the colleague directory" style="width:100%;${FIELD}">
        </div>
        <div data-colleague-results><p class="notice muted">Start typing to search the directory.</p></div>

        <details class="data-block" style="margin-top:22px;border:1px solid var(--line,#e5e9ee);border-radius:8px;padding:10px 14px">
          <summary style="cursor:pointer;font-weight:700">Add or update your entry, and join the dictyNews mailing list</summary>
          <p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:10px 0 12px">Fill this in to be listed in the directory and to receive the dictyNews mailing list. Your entry appears right away. Fields marked * are required.</p>
          <form id="colleague-form" novalidate>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">${f("cd-fname", "First name")}${f("cd-lname", "Last name", { req: true })}</div>
            ${f("cd-institution", "Institution", { req: true })}
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">${f("cd-jobtitle", "Role / title")}${f("cd-email", "Email", { req: true, type: "email" })}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px">${f("cd-city", "City")}${f("cd-region", "State / region")}${f("cd-country", "Country")}</div>
            ${f("cd-interests", "Research interests", { textarea: true })}
            ${f("cd-genes", "Genes you work on (separate with |)")}
            <label style="display:flex;align-items:center;gap:8px;font-size:.8125rem;margin:4px 0"><input type="checkbox" id="cd-pi"> I lead a lab (PI)</label>
            <div style="position:absolute;left:-9999px" aria-hidden="true"><label>Leave this field blank<input id="cd-website" tabindex="-1" autocomplete="off"></label></div>
            <div class="form-actions" style="margin-top:8px"><button type="submit" class="button primary">Submit my entry</button></div>
            <div id="cd-status" aria-live="polite" style="margin-top:8px"></div>
          </form>
        </details>
      </div>
    </article>`;
}

function colleagueCard(c) {
  const meta = [c.institution, c.location].filter(Boolean).map(escapeHtml).join(" · ");
  const role = c.pi ? "PI" : (c.role || "");
  const email = c.email_b64
    ? `<button type="button" class="text-link" data-reveal-email="${escapeHtml(c.email_b64)}" style="background:none;border:none;padding:0;cursor:pointer;font:inherit">Show email</button>`
    : `<span class="muted">no email on file</span>`;
  const genes = (c.genes || []).length
    ? `<div style="font-size:.75rem;margin:3px 0 0"><span class="muted">Genes:</span> ${c.genes.slice(0, 15).map((g) => `<a class="text-link" href="/gene/${encodeURIComponent(g.symbol || g.ddb)}">${escapeHtml(g.symbol || g.ddb)}</a>`).join(", ")}${c.genes.length > 15 ? ` <span class="muted">+${c.genes.length - 15} more</span>` : ""}</div>` : "";
  return `<div class="data-block" style="margin:0 0 10px;padding:10px 12px">
    <strong>${escapeHtml(c.name)}</strong>${role ? ` <span class="muted" style="font-weight:400;font-size:.8em">${escapeHtml(role)}</span>` : ""}
    ${meta ? `<div style="font-size:.8125rem;color:var(--muted,#6b7280);margin:2px 0 0">${meta}</div>` : ""}
    ${c.interests ? `<div style="font-size:.8125rem;margin:3px 0 0">${escapeHtml(c.interests)}</div>` : ""}
    ${genes}
    <div style="margin:5px 0 0">${email}</div>
  </div>`;
}

let colleagueSearchTimer = null;
function initColleagueDirectory() {
  const q = document.getElementById("colleague-q");
  const out = document.querySelector("[data-colleague-results]");
  const err = (m) => `<p class="notice" style="color:var(--red,#c0392b)">${escapeHtml(m)}</p>`;
  const run = async () => {
    const term = q.value.trim();
    if (term.length < 2) { out.innerHTML = `<p class="notice muted">Type at least two characters to search.</p>`; return; }
    try {
      const d = await (await fetch(`/api/colleagues?q=${encodeURIComponent(term)}`)).json();
      const rows = d.colleagues || [];
      out.innerHTML = rows.length
        ? `<p class="notice muted" style="margin:0 0 10px">${d.count}${d.count >= 300 ? "+" : ""} of ${d.total} people</p>` + rows.map(colleagueCard).join("")
        : `<p class="notice">No one in the directory matches “${escapeHtml(term)}”.</p>`;
    } catch { out.innerHTML = `<p class="notice">Directory search is unavailable right now.</p>`; }
  };
  q?.addEventListener("input", () => { clearTimeout(colleagueSearchTimer); colleagueSearchTimer = setTimeout(run, 220); });
  out?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-reveal-email]");
    if (!btn) return;
    let email = "";
    try { email = atob(btn.dataset.revealEmail); } catch { /* malformed */ }
    if (email) btn.outerHTML = `<a class="text-link" href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`;
  });
  const form = document.getElementById("colleague-form");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = document.getElementById("cd-status");
    const val = (id) => (document.getElementById(id)?.value || "").trim();
    const payload = {
      fname: val("cd-fname"), lname: val("cd-lname"), institution: val("cd-institution"),
      jobtitle: val("cd-jobtitle"), email: val("cd-email"), city: val("cd-city"),
      region: val("cd-region"), country: val("cd-country"), interests: val("cd-interests"),
      associated_loci: val("cd-genes"), pi: document.getElementById("cd-pi")?.checked,
      website: val("cd-website"),
    };
    if (!payload.fname && !payload.lname) { status.innerHTML = err("Please enter your name."); return; }
    if (!payload.institution || !payload.email) { status.innerHTML = err("Name, institution, and email are required."); return; }
    status.innerHTML = `<p class="notice muted">Submitting…</p>`;
    try {
      const r = await fetch("/api/colleagues", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const d = await r.json();
      if (r.ok && d.ok) {
        status.innerHTML = `<p class="notice" style="color:var(--teal-dark)">Thank you. Your entry is now in the directory and on the dictyNews list. Search your name above to see it.</p>`;
        form.reset();
      } else { status.innerHTML = err(d.error || "Something went wrong. Please try again."); }
    } catch { status.innerHTML = err("Could not submit right now. Please try again."); }
  });
}

function renderDiseaseModelsPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Human disease</p>
          <h2>Dictyostelium disease models</h2>
          <p>Dictyostelium genes whose human orthologs are linked to disease — a starting point for using the amoeba as a model system. Orthologs from OMA and InParanoid (each pair tagged with its supporting method); disease associations from OMIM and Orphanet (via the Human Phenotype Ontology). These are computational predictions; confirm against the primary literature.</p>
        </div>
      </header>
      <div class="record-body">
        <input id="disease-filter" type="search" placeholder="Filter by Dicty gene, human ortholog, or disease…" aria-label="Filter disease models" style="width:100%;max-width:440px;padding:8px 10px;border:1px solid var(--line,#d7dee0);border-radius:8px;margin-bottom:12px">
        <div data-disease-results>${loadingHTML("Loading disease models…")}</div>
      </div>
    </article>`;
}

async function loadDiseaseModels() {
  const container = document.querySelector("[data-disease-results]");
  if (!container) return;
  try { await ensureOrthologDisease(); } catch { container.innerHTML = `<p class="notice">Disease data is unavailable right now.</p>`; return; }
  const rows = [];
  for (const [ddb, v] of Object.entries(orthologDiseaseData)) {
    if (ddb.startsWith("_")) continue;
    for (const o of (v.orthologs || [])) {
      if (!o.diseases || !o.diseases.length) continue;
      rows.push({ symbol: v.symbol || ddb, human: o.human_symbol, rel: o.relationship, sources: o.sources || [], diseases: o.diseases });
    }
  }
  rows.sort((a, b) => a.symbol.localeCompare(b.symbol));
  const PAGE = 50;
  let page = 1;
  const inp = document.getElementById("disease-filter");
  const toTop = () => scrollToY(Math.max(0, container.getBoundingClientRect().top + window.scrollY - 130));
  const render = () => {
    const f = (inp?.value || "").trim().toLowerCase();
    const shown = !f ? rows : rows.filter((r) =>
      r.symbol.toLowerCase().includes(f) || r.human.toLowerCase().includes(f) ||
      (r.sources || []).some((s) => s.toLowerCase().includes(f)) ||
      r.diseases.some((d) => (d.name || "").toLowerCase().includes(f) || d.id.toLowerCase().includes(f)));
    const totalPages = Math.max(1, Math.ceil(shown.length / PAGE));
    if (page > totalPages) page = totalPages;
    if (page < 1) page = 1;
    const visible = shown.slice((page - 1) * PAGE, page * PAGE);
    container.innerHTML = `
      <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 8px">${shown.length.toLocaleString()} of ${rows.length.toLocaleString()} disease-linked gene–ortholog pairs</p>
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.8125rem">
        <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
          <th style="padding:6px 8px">Dicty gene</th><th style="padding:6px 8px">Human ortholog</th><th style="padding:6px 8px">Support</th><th style="padding:6px 8px">Disease(s)</th>
        </tr></thead>
        <tbody>
          ${visible.map((r) => `
            <tr style="border-bottom:1px solid var(--line,#eef2f3);vertical-align:top">
              <td style="padding:6px 8px"><a class="text-link" href="/gene/${encodeURIComponent(r.symbol)}">${escapeHtml(r.symbol)}</a></td>
              <td style="padding:6px 8px"><strong>${escapeHtml(r.human)}</strong>${r.rel ? ` <span style="color:var(--muted,#6b7280)">${escapeHtml(r.rel)}</span>` : ""}</td>
              <td style="padding:6px 8px">${orthoSourceTag(r.sources)}</td>
              <td style="padding:6px 8px">${r.diseases.map((d) => { const h = diseaseHref(d.id); const lab = escapeHtml(d.name || d.id); return h ? `<a class="text-link" href="${h}" target="_blank" rel="noopener">${lab}</a>` : lab; }).join("<br>")}</td>
            </tr>`).join("")}
        </tbody>
      </table></div>
      ${paginationHTML(page, totalPages, "disease")}`;
  };
  render();
  if (inp) inp.addEventListener("input", () => { page = 1; render(); });
  container.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-disease-page]");
    if (!nav) return;
    page += nav.dataset.diseasePage === "next" ? 1 : -1;
    render(); toTop();
  });
  container.addEventListener("change", (e) => {
    if (!e.target.closest("[data-disease-page-input]")) return;
    const v = parseInt(e.target.value, 10);
    if (Number.isFinite(v)) { page = v; render(); toTop(); }
  });
}

// ---- Dicty ListServ Archive (migrated from dictybase.org/ListServ_archive) ---
let listservData = null;

function renderListservPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Dicty ListServ Archive</h2>
          <p>Questions and answers sent to the <code>dicty@listserv</code> mailing list since 1997, curated by topic. Migrated from dictyBase and preserved here in full. To ask a new question, email <a class="text-link" href="mailto:dicty@listserv.it.northwestern.edu">dicty@listserv.it.northwestern.edu</a> (you must be a <a class="text-link" href="/community/labs">dictyBase colleague</a> to receive replies).</p>
        </div>
      </header>
      <div class="record-body">
        <div class="lit-searchbar">
          <input type="search" class="listserv-search" placeholder="Search all questions and answers…" aria-label="Search the ListServ archive">
        </div>
        <div data-listserv><p class="notice muted">Loading the archive…</p></div>
      </div>
    </article>
  `;
}

async function ensureListservData() {
  if (listservData) return listservData;
  const res = await fetch("/assets/listserv/archive.json");
  if (!res.ok) throw new Error("archive fetch failed");
  listservData = await res.json();
  return listservData;
}

function listservQaHtml(q) {
  const date = q.date ? `<span class="listserv-date">${escapeHtml(q.date)}</span>` : "";
  // answersHtml is sanitised at build time (allow-listed tags only).
  return `<details class="listserv-qa" id="${escapeHtml(q.id || "")}">
    <summary>${escapeHtml(q.q)}${date}</summary>
    <div class="listserv-answer">${q.answersHtml || `<p class="muted">No answer was recorded for this question.</p>`}</div>
  </details>`;
}

async function loadListservArchive() {
  const container = document.querySelector("[data-listserv]");
  if (!container) return;
  let data;
  try { data = await ensureListservData(); }
  catch { container.innerHTML = `<p class="notice">The ListServ archive could not be loaded right now.</p>`; return; }
  if (!document.querySelector("[data-listserv]")) return; // navigated away mid-fetch

  const sections = data.sections || [];
  const nav = `<nav class="listserv-nav">${sections
    .map((s) => `<a href="#sec-${escapeHtml(s.id)}">${escapeHtml(s.title)} <span>${s.questions.length}</span></a>`)
    .join("")}</nav>`;
  const body = sections.map((s) => `
    <section class="listserv-section" id="sec-${escapeHtml(s.id)}" data-section-title="${escapeHtml(s.title.toLowerCase())}">
      <h3>${escapeHtml(s.title)} <span class="listserv-count">${s.questions.length}</span></h3>
      ${s.questions.map(listservQaHtml).join("")}
    </section>`).join("");
  const unanswered = (data.unanswered && data.unanswered.length) ? `
    <section class="listserv-section" id="sec-unanswered" data-section-title="unanswered questions">
      <h3>Unanswered questions <span class="listserv-count">${data.unanswered.length}</span></h3>
      <p class="muted" style="margin:0 0 10px">These were asked on the list but never got a recorded reply.</p>
      <ul class="list">${data.unanswered.map((u) =>
        `<li><span>${escapeHtml(u.q)}${u.by ? ` — <em>${escapeHtml(u.by)}</em>` : ""}</span></li>`).join("")}
    </section>` : "";

  container.innerHTML = `
    <p class="oma-count">${(data.counts?.questions || 0).toLocaleString()} questions across ${sections.length} topics${data.unanswered?.length ? ` · ${data.unanswered.length} unanswered` : ""}</p>
    ${nav}
    <div class="listserv-results">${body}${unanswered}</div>`;

  // One search box filters every Q&A card and hides emptied sections.
  const inp = document.querySelector(".listserv-search");
  const results = container.querySelector(".listserv-results");
  const apply = () => {
    const q = (inp?.value || "").trim().toLowerCase();
    container.querySelectorAll(".listserv-section").forEach((sec) => {
      let shown = 0;
      sec.querySelectorAll(".listserv-qa").forEach((d) => {
        const hit = !q || d.textContent.toLowerCase().includes(q);
        d.style.display = hit ? "" : "none";
        if (hit) { shown++; if (q) d.open = true; else d.open = false; }
      });
      // Unanswered list items (no <details>)
      const li = sec.querySelectorAll("ul.list li");
      if (li.length) {
        li.forEach((it) => {
          const hit = !q || it.textContent.toLowerCase().includes(q);
          it.style.display = hit ? "" : "none";
          if (hit) shown++;
        });
      }
      const titleHit = !q || (sec.dataset.sectionTitle || "").includes(q);
      sec.style.display = (shown > 0 || titleHit) ? "" : "none";
    });
  };
  if (inp) inp.addEventListener("input", apply);
}

function renderAnnotationsPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Curate a gene</h2>
          <p>Add expert, evidence-backed annotations to dictyBase. This short guided form walks you through the same standard steps professional curators follow — modeled on <a class="text-link" href="https://pombase.github.io/canto_tutorial/" target="_blank" rel="noopener">PomBase's Canto</a>, kept deliberately lightweight. Work through one paper, one gene, and one finding at a time.</p>
        </div>
      </header>
      <div class="record-body">
        <section class="data-block" id="curation-resources">
          <h3>Before you start</h3>
          <p>Curation captures a single experimental result from a publication as a standardized annotation. The best annotation is <strong>specific</strong> (the most precise term that fits), <strong>evidenced</strong> (tied to an experiment in the paper), and <strong>attributed</strong> (linked to its PMID). These resources help you choose well:</p>
          <ul class="resource-links">
            <li><a class="text-link" href="https://pombase.github.io/canto_tutorial/" target="_blank" rel="noopener">Canto curation tutorial</a> — the community-curation workflow this form is based on.</li>
            <li><a class="text-link" href="https://www.ebi.ac.uk/QuickGO/" target="_blank" rel="noopener">QuickGO</a> — search the Gene Ontology and copy the most specific term (its name and <code>GO:</code> id).</li>
            <li><a class="text-link" href="https://geneontology.org/docs/guide-go-evidence-codes/" target="_blank" rel="noopener">GO evidence codes</a> — how to describe the experiment that supports an annotation.</li>
            <li><a class="text-link" href="https://geneontology.org/docs/go-annotations/" target="_blank" rel="noopener">What makes a good GO annotation</a> — the annotation best-practice guide.</li>
          </ul>
        </section>

        <section class="data-block" id="annotation-form-section">
          <div id="curation-wizard">
            <ol class="wizard-progress" aria-hidden="true">
              <li data-step="0"><span>1</span> Publication</li>
              <li data-step="1"><span>2</span> Gene</li>
              <li data-step="2"><span>3</span> Annotation</li>
              <li data-step="3"><span>4</span> Review</li>
            </ol>

            <form class="annotation-form" id="annotation-form" novalidate>

              <fieldset class="wizard-step" data-step="0">
                <legend>Step 1 · Start with the publication</legend>
                <p class="wizard-help">Curate one paper at a time — usually your own. Everything you submit should be supported by a result reported in this publication.</p>
                <div class="form-field">
                  <label for="ann-pmid">PubMed ID (PMID) <span class="required">*</span></label>
                  <input type="text" id="ann-pmid" name="pmid" required inputmode="numeric" placeholder="e.g. 34291044">
                  <small>The number from the paper's <a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/" target="_blank" rel="noopener">PubMed</a> page — digits only.</small>
                </div>
                <div class="form-field">
                  <label for="ann-submitter-name">Your name <span class="required">*</span></label>
                  <input type="text" id="ann-submitter-name" name="submitter_name" autocomplete="name" required placeholder="Jane Smith">
                </div>
                <div class="form-field">
                  <label for="ann-submitter-email">Email address <span class="required">*</span></label>
                  <input type="email" id="ann-submitter-email" name="submitter_email" autocomplete="email" required placeholder="you@institution.edu">
                  <small>So a curator can credit you and follow up if there's a question.</small>
                </div>
                <div class="wizard-nav">
                  <span></span>
                  <button type="button" class="button primary" data-wiz-next>Next: the gene →</button>
                </div>
              </fieldset>

              <fieldset class="wizard-step" data-step="1" hidden>
                <legend>Step 2 · Which gene?</legend>
                <p class="wizard-help">One gene per submission. Use its dictyBase symbol or DDB_G id — if you're unsure of the exact id, look it up with gene search first.</p>
                <div class="form-field">
                  <label for="ann-gene">Gene symbol or DDB_G id <span class="required">*</span></label>
                  <input type="text" id="ann-gene" name="gene" required placeholder="e.g. cln5, DDB_G0275299">
                </div>
                <div class="wizard-nav">
                  <button type="button" class="button" data-wiz-back>← Back</button>
                  <button type="button" class="button primary" data-wiz-next>Next: the annotation →</button>
                </div>
              </fieldset>

              <fieldset class="wizard-step" data-step="2" hidden>
                <legend>Step 3 · Describe the finding</legend>
                <p class="wizard-help">Capture one experimental result. Pick the kind of annotation, name the most specific term, and say how it was shown.</p>
                <div class="form-field">
                  <label for="ann-type">Annotation type <span class="required">*</span></label>
                  <select id="ann-type" name="annotation_type" required>
                    <option value="">Select…</option>
                    <optgroup label="Gene Ontology">
                      <option value="GO molecular function">GO · molecular function (what the product does)</option>
                      <option value="GO biological process">GO · biological process (what it's part of)</option>
                      <option value="GO cellular component">GO · cellular component (where it acts)</option>
                    </optgroup>
                    <option value="Phenotype">Phenotype (mutant / knockout / over-expression)</option>
                    <option value="Physical or genetic interaction">Physical or genetic interaction</option>
                    <option value="Literature">Literature link only</option>
                    <option value="Nomenclature correction">Nomenclature correction</option>
                  </select>
                </div>
                <div class="form-field" data-when-go hidden>
                  <label for="ann-goid">GO term id (recommended)</label>
                  <input type="text" id="ann-goid" name="go_id" placeholder="e.g. GO:0016301">
                  <small>Find the most specific term at <a class="text-link" href="https://www.ebi.ac.uk/QuickGO/" target="_blank" rel="noopener">QuickGO</a> and paste its id.</small>
                </div>
                <div class="form-field">
                  <label for="ann-term"><span data-term-text>Term or finding</span> <span class="required">*</span></label>
                  <input type="text" id="ann-term" name="term" required placeholder="e.g. protein kinase activity">
                </div>
                <div class="form-field">
                  <label for="ann-evidence">How was it shown? <span class="required">*</span></label>
                  <select id="ann-evidence" name="evidence" required>
                    <option value="">Select the experiment type…</option>
                    <option value="Direct assay">Direct assay (e.g. enzyme or binding assay)</option>
                    <option value="Mutant or knockout phenotype">Mutant or knockout phenotype</option>
                    <option value="Genetic interaction">Genetic interaction</option>
                    <option value="Physical interaction">Physical interaction (e.g. co-IP, pull-down)</option>
                    <option value="Expression pattern">Expression pattern</option>
                    <option value="Sequence or structural similarity">Sequence or structural similarity</option>
                    <option value="Author statement / review">Author statement / review</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div class="form-field">
                  <label for="ann-figure">Figure or table (optional)</label>
                  <input type="text" id="ann-figure" name="figure" placeholder="e.g. Fig 3B, Table 1">
                </div>
                <div class="form-field">
                  <label for="ann-notes">Anything else for the curator? (optional)</label>
                  <textarea id="ann-notes" name="notes" rows="3" placeholder="Extra context, caveats, or a second annotation to note."></textarea>
                </div>
                <div class="form-field">
                  <label for="ann-file">Attach a file (optional)</label>
                  <input type="file" id="ann-file" name="annotation_file" accept=".csv,.tsv,.xlsx,.txt,.pdf,.docx">
                  <small>CSV, TSV, XLSX, TXT, PDF, or DOCX · max 10 MB. Useful for submitting several annotations at once.</small>
                </div>
                <div class="wizard-nav">
                  <button type="button" class="button" data-wiz-back>← Back</button>
                  <button type="button" class="button primary" data-wiz-next>Review →</button>
                </div>
              </fieldset>

              <fieldset class="wizard-step" data-step="3" hidden>
                <legend>Step 4 · Review &amp; submit</legend>
                <p class="wizard-help">Check your annotation below. A dictyBase curator verifies each submission against the paper before it's added to the database.</p>
                <div class="wizard-review kv" id="wizard-review"></div>
                <div class="wizard-nav">
                  <button type="button" class="button" data-wiz-back>← Back</button>
                  <button type="submit" class="button primary">Submit annotation</button>
                </div>
              </fieldset>

              <div id="annotation-form-status" aria-live="polite"></div>
            </form>
          </div>
        </section>

        <section class="data-block">
          <h3>What happens next</h3>
          <div class="kv">
            <span>Review</span><strong>A curator checks your annotation against the cited paper before it is added — usually within a few days.</strong>
            <span>Credit</span><strong>Accepted annotations are attributed to you as the community curator.</strong>
            <span>More to add?</span><strong>Submit the form again for each additional finding, or attach a file with several at once.</strong>
            <span>Questions</span><strong>Email <a class="text-link" href="mailto:matt.scaglione@duke.edu">matt.scaglione@duke.edu</a>.</strong>
          </div>
        </section>
      </div>
    </article>
  `;
}

// Guided "Canto-lite" curation wizard: step navigation, per-step validation,
// type-aware fields, and a review summary. Submit is handled by the shared
// annotation-form submit handler.
function initCurationWizard() {
  const wiz = document.getElementById("curation-wizard");
  if (!wiz) return;
  const steps = Array.from(wiz.querySelectorAll(".wizard-step"));
  const dots = Array.from(wiz.querySelectorAll(".wizard-progress li"));
  const status = document.getElementById("annotation-form-status");
  let current = 0;

  const show = (i) => {
    steps.forEach((s, idx) => { s.hidden = idx !== i; });
    dots.forEach((d, idx) => {
      d.classList.toggle("active", idx === i);
      d.classList.toggle("done", idx < i);
    });
    current = i;
    if (status) status.innerHTML = "";
    const focusable = steps[i].querySelector("input:not([type=file]), select, textarea");
    if (focusable) focusable.focus({ preventScroll: true });
    wiz.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const flagError = (el) => { const f = el.closest(".form-field"); if (f) f.classList.add("field-error"); };
  const clearErrors = (i) => {
    steps[i].querySelectorAll(".form-field.field-error").forEach((f) => f.classList.remove("field-error"));
    if (status) status.innerHTML = "";
  };
  const say = (msg) => { if (status) status.innerHTML = `<p class="notice" style="color:var(--red,#c0392b)">${msg}</p>`; };

  const validateStep = (i) => {
    clearErrors(i);
    // Every required field in a step is always visible (the only toggled field,
    // the GO id, is optional), so a plain non-empty check is enough.
    const req = Array.from(steps[i].querySelectorAll("[required]"));
    const missing = req.filter((el) => !el.value.trim());
    if (missing.length) {
      missing.forEach(flagError);
      say("Please fill in the highlighted field" + (missing.length > 1 ? "s" : "") + " before continuing.");
      missing[0].focus();
      return false;
    }
    const pmid = steps[i].querySelector("#ann-pmid");
    if (pmid && !/^\d{4,9}$/.test(pmid.value.trim())) {
      flagError(pmid);
      say("Enter a numeric PubMed ID — just the digits from the paper's PubMed page.");
      pmid.focus();
      return false;
    }
    return true;
  };

  const buildReview = () => {
    const d = new FormData(document.getElementById("annotation-form"));
    const rows = [
      ["Publication", "PMID:" + (d.get("pmid") || "")],
      ["Submitter", `${d.get("submitter_name") || ""} <${d.get("submitter_email") || ""}>`],
      ["Gene", d.get("gene") || ""],
      ["Annotation type", d.get("annotation_type") || ""],
      d.get("go_id") ? ["GO id", d.get("go_id")] : null,
      ["Term / finding", d.get("term") || ""],
      ["Evidence", d.get("evidence") || ""],
      d.get("figure") ? ["Figure / table", d.get("figure")] : null,
      d.get("notes") ? ["Notes", d.get("notes")] : null
    ].filter(Boolean);
    const file = d.get("annotation_file");
    if (file && file.size > 0) rows.push(["Attached file", file.name]);
    const review = document.getElementById("wizard-review");
    if (review) review.innerHTML = rows.map(([k, v]) => `<span>${escapeHtml(k)}</span><strong>${escapeHtml(String(v))}</strong>`).join("");
  };

  wiz.addEventListener("click", (e) => {
    const next = e.target.closest("[data-wiz-next]");
    const back = e.target.closest("[data-wiz-back]");
    if (next) {
      e.preventDefault();
      if (!validateStep(current)) return;
      const to = current + 1;
      if (to === steps.length - 1) buildReview();
      show(to);
    } else if (back) {
      e.preventDefault();
      show(Math.max(0, current - 1));
    }
  });

  // Adapt the annotation step to the chosen type.
  const typeSel = document.getElementById("ann-type");
  const goIdField = wiz.querySelector("[data-when-go]");
  const termText = wiz.querySelector("[data-term-text]");
  const termInput = document.getElementById("ann-term");
  if (typeSel) {
    typeSel.addEventListener("change", () => {
      const v = typeSel.value || "";
      const isGO = v.indexOf("GO ") === 0;
      if (goIdField) goIdField.hidden = !isGO;
      if (termText && termInput) {
        if (isGO) { termText.textContent = "GO term name"; termInput.placeholder = "e.g. protein kinase activity"; }
        else if (v === "Phenotype") { termText.textContent = "Phenotype"; termInput.placeholder = "e.g. reduced fruiting-body formation"; }
        else if (v.indexOf("interaction") > -1) { termText.textContent = "Interacting gene / partner"; termInput.placeholder = "e.g. interacts with gskA"; }
        else if (v === "Nomenclature correction") { termText.textContent = "Proposed correction"; termInput.placeholder = "e.g. rename to ppkA"; }
        else { termText.textContent = "Term or finding"; termInput.placeholder = "Describe the finding"; }
      }
    });
  }

  show(0);
}

function renderUploadDataPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Upload data</h2>
          <p>Submit genome sequences, RNAseq, or proteomic datasets for inclusion in dictyBase. Fill in the form for your data type and a curator will follow up with transfer instructions. Large files are handled outside this form.</p>
        </div>
      </header>
      <div class="record-body">

        <section class="data-block">
          <h3>Genome sequence</h3>
          <form class="annotation-form" id="upload-genome-form" novalidate>
            <div class="form-field">
              <label for="gen-name">Your name <span class="required">*</span></label>
              <input type="text" id="gen-name" name="name" autocomplete="name" required placeholder="Jane Smith">
            </div>
            <div class="form-field">
              <label for="gen-email">Email address <span class="required">*</span></label>
              <input type="email" id="gen-email" name="email" autocomplete="email" required placeholder="you@institution.edu">
            </div>
            <div class="form-field">
              <label for="gen-species">Species / strain <span class="required">*</span></label>
              <input type="text" id="gen-species" name="species" required placeholder="e.g. Dictyostelium discoideum AX4">
            </div>
            <div class="form-field">
              <label for="gen-assembly">Assembly version or accession</label>
              <input type="text" id="gen-assembly" name="assembly" placeholder="e.g. GCA_000004695.1">
            </div>
            <div class="form-field">
              <label for="gen-sequencing">Sequencing technology <span class="required">*</span></label>
              <select id="gen-sequencing" name="sequencing" required>
                <option value="">Select…</option>
                <option value="illumina">Illumina</option>
                <option value="nanopore">Oxford Nanopore</option>
                <option value="pacbio">PacBio</option>
                <option value="hybrid">Hybrid assembly</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div class="form-field">
              <label for="gen-format">File format <span class="required">*</span></label>
              <select id="gen-format" name="format" required>
                <option value="">Select…</option>
                <option value="fasta">FASTA</option>
                <option value="gff">GFF / GFF3</option>
                <option value="genbank">GenBank flat file</option>
                <option value="multiple">Multiple files</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div class="form-field">
              <label for="gen-size">Approximate dataset size</label>
              <input type="text" id="gen-size" name="size" placeholder="e.g. 120 MB, 2 GB">
            </div>
            <div class="form-field">
              <label for="gen-notes">Additional notes</label>
              <textarea id="gen-notes" name="notes" rows="3" placeholder="Annotation status, associated publication, access restrictions, etc."></textarea>
            </div>
            <div class="form-actions">
              <button type="submit" class="button primary">Submit genome dataset</button>
            </div>
            <div id="upload-genome-status" aria-live="polite"></div>
          </form>
        </section>

        <section class="data-block">
          <h3>RNAseq data</h3>
          <form class="annotation-form" id="upload-rnaseq-form" novalidate>
            <div class="form-field">
              <label for="rna-name">Your name <span class="required">*</span></label>
              <input type="text" id="rna-name" name="name" autocomplete="name" required placeholder="Jane Smith">
            </div>
            <div class="form-field">
              <label for="rna-email">Email address <span class="required">*</span></label>
              <input type="email" id="rna-email" name="email" autocomplete="email" required placeholder="you@institution.edu">
            </div>
            <div class="form-field">
              <label for="rna-species">Species / strain <span class="required">*</span></label>
              <input type="text" id="rna-species" name="species" required placeholder="e.g. Dictyostelium discoideum AX4">
            </div>
            <div class="form-field">
              <label for="rna-condition">Experimental condition <span class="required">*</span></label>
              <input type="text" id="rna-condition" name="condition" required placeholder="e.g. starvation time course, 0–24h">
            </div>
            <div class="form-field">
              <label for="rna-replicates">Number of replicates</label>
              <input type="number" id="rna-replicates" name="replicates" min="1" placeholder="e.g. 3">
            </div>
            <div class="form-field">
              <label for="rna-platform">Sequencing platform <span class="required">*</span></label>
              <select id="rna-platform" name="platform" required>
                <option value="">Select…</option>
                <option value="illumina-bulk">Illumina bulk RNA-seq</option>
                <option value="illumina-scrna">Illumina single-cell RNA-seq</option>
                <option value="nanopore">Oxford Nanopore</option>
                <option value="pacbio">PacBio</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div class="form-field">
              <label for="rna-accession">GEO or SRA accession (if deposited)</label>
              <input type="text" id="rna-accession" name="accession" placeholder="e.g. GSE123456 or SRP123456">
            </div>
            <div class="form-field">
              <label for="rna-size">Approximate dataset size</label>
              <input type="text" id="rna-size" name="size" placeholder="e.g. 40 GB">
            </div>
            <div class="form-field">
              <label for="rna-notes">Additional notes</label>
              <textarea id="rna-notes" name="notes" rows="3" placeholder="Alignment reference, pipeline used, associated publication, etc."></textarea>
            </div>
            <div class="form-actions">
              <button type="submit" class="button primary">Submit RNAseq dataset</button>
            </div>
            <div id="upload-rnaseq-status" aria-live="polite"></div>
          </form>
        </section>

        <section class="data-block">
          <h3>Proteomic data</h3>
          <form class="annotation-form" id="upload-proteomics-form" novalidate>
            <div class="form-field">
              <label for="pro-name">Your name <span class="required">*</span></label>
              <input type="text" id="pro-name" name="name" autocomplete="name" required placeholder="Jane Smith">
            </div>
            <div class="form-field">
              <label for="pro-email">Email address <span class="required">*</span></label>
              <input type="email" id="pro-email" name="email" autocomplete="email" required placeholder="you@institution.edu">
            </div>
            <div class="form-field">
              <label for="pro-species">Species / strain <span class="required">*</span></label>
              <input type="text" id="pro-species" name="species" required placeholder="e.g. Dictyostelium discoideum AX4">
            </div>
            <div class="form-field">
              <label for="pro-type">Data type <span class="required">*</span></label>
              <select id="pro-type" name="data_type" required>
                <option value="">Select…</option>
                <option value="mass-spec">Mass spectrometry (LC-MS/MS)</option>
                <option value="phospho">Phosphoproteomics</option>
                <option value="ubiquitin">Ubiquitinomics</option>
                <option value="interaction">Protein interaction (AP-MS, BioID)</option>
                <option value="abundance">Protein abundance (TMT, iTRAQ, SILAC)</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div class="form-field">
              <label for="pro-condition">Experimental condition <span class="required">*</span></label>
              <input type="text" id="pro-condition" name="condition" required placeholder="e.g. aggregation stage, wild type vs. cln5 null">
            </div>
            <div class="form-field">
              <label for="pro-repository">ProteomeXchange / PRIDE accession (if deposited)</label>
              <input type="text" id="pro-repository" name="repository" placeholder="e.g. PXD012345">
            </div>
            <div class="form-field">
              <label for="pro-format">File format</label>
              <select id="pro-format" name="format">
                <option value="">Select…</option>
                <option value="raw">Vendor raw files</option>
                <option value="mzml">mzML</option>
                <option value="txt">Tab-delimited results table</option>
                <option value="multiple">Multiple formats</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div class="form-field">
              <label for="pro-size">Approximate dataset size</label>
              <input type="text" id="pro-size" name="size" placeholder="e.g. 15 GB">
            </div>
            <div class="form-field">
              <label for="pro-notes">Additional notes</label>
              <textarea id="pro-notes" name="notes" rows="3" placeholder="Search database, software pipeline, associated publication, etc."></textarea>
            </div>
            <div class="form-actions">
              <button type="submit" class="button primary">Submit proteomics dataset</button>
            </div>
            <div id="upload-proteomics-status" aria-live="polite"></div>
          </form>
        </section>

        <section class="data-block">
          <h3>Data transfer</h3>
          <div class="kv">
            <span>Large files</span><strong>After submitting a form, curators will follow up with secure transfer instructions (Globus, SFTP, or shared drive).</strong>
            <span>Accessions</span><strong>If your data is already deposited in GEO, SRA, PRIDE, or another repository, providing the accession is sufficient.</strong>
            <span>Contact</span><strong>Email <a class="text-link" href="mailto:matt.scaglione@duke.edu">matt.scaglione@duke.edu</a> with any questions.</strong>
          </div>
        </section>

      </div>
    </article>
  `;
}

// --- Community award recipients (by year, newest first) ---
const AWARD_RECIPIENTS = [
  { year: "2026", awards: [
    { stage: "Graduate Student", names: ["Lu Ma"] },
    { stage: "Postdoctoral Researcher", names: ["Fei Liu", "Mélanie Foulon"], coWinners: true },
    { stage: "Research Scientist", names: ["Xuehua Xu"] },
    { stage: "Junior Faculty", names: ["Jordi van Gestel", "Elizabeth Ostrowski"], coWinners: true },
  ] },
  { year: "2025", awards: [
    { stage: "Graduate Student", names: ["Sarena Banu", "Mark Jacob"], coWinners: true },
    { stage: "Postdoctoral Researcher", names: ["Pavani Hathi"] },
    { stage: "Research Scientist", names: ["Pundrik Jaiswal"] },
    { stage: "Junior Faculty", names: ["Otmane Lamrabet", "Tera Levin"], coWinners: true },
  ] },
  { year: "2024", awards: [
    { stage: "Graduate Student", names: ["William Kim"] },
    { stage: "Postdoctoral Researcher", names: ["Tyler Larsen"] },
    { stage: "Junior Faculty", names: ["Longfei Shu", "Mariko Katoh-Kurasawa"], coWinners: true },
  ] },
  { year: "2023", awards: [
    { stage: "Graduate Student", names: ["Sarah Körber"] },
    { stage: "Postdoctoral Researcher", names: ["Simona Burraco"] },
    { stage: "Research Scientist", names: ["Peter Thomason"] },
    { stage: "Junior Faculty", names: ["Caroline Barisch"] },
  ] },
  { year: "2022", awards: [
    { stage: "Graduate Student", names: ["Hui Tu"] },
    { stage: "Postdoctoral Researcher", names: ["Hugh Ford"] },
    { stage: "Research Scientist", names: ["Debra Brock"] },
    { stage: "Junior Faculty", names: ["Huaqing Cai"] },
  ] },
  { year: "2021", awards: [
    { stage: "Graduate Student", names: ["Megan Aoki"] },
    { stage: "Postdoctoral Researcher", names: ["Peggy Paschke", "Otmane Lamrabet", "Shashi Singh"], coWinners: true },
    { stage: "Junior Faculty", names: ["Pierre Stallforth"] },
  ] },
  { year: "2020", awards: [
    { stage: "Graduate Student", names: ["Eleanor Warren", "Joe Oddy"], coWinners: true },
    { stage: "Postdoctoral Researcher", names: ["Luke Tweedy"] },
    { stage: "Junior Faculty", names: ["Matt Scaglione"] },
  ] },
  { year: "2019", awards: [
    { stage: "Postdoctoral Researcher", names: ["Santosh Sathe", "Ramesh Rijal"], coWinners: true },
    { stage: "Junior Faculty", names: ["Robert Huber", "Allyson Sgro"], coWinners: true },
  ] },
];

function joinAwardNames(names) {
  if (!names || !names.length) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

function renderAwardRecipientsPage() {
  const years = AWARD_RECIPIENTS.map((y) => `
    <section class="data-block">
      <h3>${escapeHtml(y.year)}</h3>
      <div class="ontology-term-list">
        ${y.awards.map((a) => `
          <div class="ontology-term" style="align-items:flex-start">
            <div>
              <strong>${escapeHtml(joinAwardNames(a.names))}</strong>
              <span>${escapeHtml(a.stage)}${a.coWinners ? " · co-winners" : ""}</span>
            </div>
          </div>`).join("")}
      </div>
    </section>`).join("");
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Award Recipients</h2>
          <p>Annual <em>Dictyostelium</em> community award recipients, by year and career stage.</p>
        </div>
      </header>
      <div class="record-body">${years}</div>
    </article>`;
}

// Emails are stored base64-of-reversed in labs-content.js so the static
// file holds no scrapeable address; reconstruct only at render time.
function decodeEmail(enc) {
  try { return atob(enc).split("").reverse().join(""); } catch { return ""; }
}

function renderLabsPage() {
  const labs = window.dictyLabs || [];
  const active = labs.filter((l) => !l.emeritus).sort((a, b) => a.pi.split(" ").pop().localeCompare(b.pi.split(" ").pop()));
  const emeriti = labs.filter((l) => l.emeritus).sort((a, b) => a.pi.split(" ").pop().localeCompare(b.pi.split(" ").pop()));

  const renderCards = (list) => list.map((lab) => `
    <div class="ontology-term" id="lab-${slugify(lab.pi)}" data-lab-search="${escapeHtml([lab.pi, lab.institution, lab.location].filter(Boolean).join(" ").toLowerCase())}" style="align-items:flex-start">
      <div>
        <strong>
          ${lab.url
            ? `<a href="${escapeHtml(lab.url)}" target="_blank" rel="noopener" class="text-link">${escapeHtml(lab.pi)}</a>`
            : escapeHtml(lab.pi)}
        </strong>
        <span>${escapeHtml(lab.institution)}</span>
      </div>
      ${lab.email ? `<p style="margin:0 0 3px;font-size:0.8125rem">${decodeEmail(lab.email).split(/,\s*/).map((e) => `<a class="text-link" href="mailto:${escapeHtml(e)}">${escapeHtml(e)}</a>`).join(", ")}</p>` : ""}
      <p style="margin:0;color:var(--muted,#6b7280);font-size:0.8125rem">${escapeHtml(lab.location)}</p>
    </div>`).join("");

  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Dictyostelium labs</h2>
          <p>${active.length} active labs worldwide using <em>Dictyostelium</em> as a model organism. PI names link to lab websites.</p>
        </div>
      </header>
      <div class="record-body">
        <input id="lab-filter" type="search" class="lab-filter" placeholder="Filter labs by name, institution, or country…" aria-label="Filter labs">
        <p id="lab-filter-count" class="research-note" hidden></p>
        <section class="data-block">
          <h3>Active labs</h3>
          <div class="ontology-term-list">${renderCards(active)}</div>
        </section>
        ${emeriti.length ? `
        <section class="data-block">
          <h3>Emeritus researchers</h3>
          <div class="ontology-term-list">${renderCards(emeriti)}</div>
        </section>` : ""}
        <p class="research-note">To add your lab, use <a class="text-link" href="/community/corrections">Submit corrections</a> or email <a class="text-link" href="mailto:matt.scaglione@duke.edu">matt.scaglione@duke.edu</a>.</p>
      </div>
    </article>
  `;
}

// Live filter for the labs directory — hides non-matching cards (and any
// section left empty) and shows a match count.
function initLabsFilter() {
  const inp = document.getElementById("lab-filter");
  if (!inp || !communityShell) return;
  const cards = [...communityShell.querySelectorAll("[data-lab-search]")];
  const sections = [...communityShell.querySelectorAll(".data-block")].filter((s) => s.querySelector("[data-lab-search]"));
  const countEl = document.getElementById("lab-filter-count");
  inp.addEventListener("input", () => {
    const q = inp.value.trim().toLowerCase();
    let shown = 0;
    cards.forEach((c) => {
      const on = !q || c.dataset.labSearch.includes(q);
      c.style.display = on ? "" : "none";
      if (on) shown++;
    });
    sections.forEach((sec) => {
      const anyVisible = [...sec.querySelectorAll("[data-lab-search]")].some((c) => c.style.display !== "none");
      sec.style.display = anyVisible ? "" : "none";
    });
    if (countEl) {
      countEl.hidden = !q;
      countEl.textContent = q ? `${shown} lab${shown === 1 ? "" : "s"} match “${inp.value.trim()}”.` : "";
    }
  });
}

function renderCorrectionsPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Submit corrections</h2>
          <p>Found an error on dictyBase? Use this form to report incorrect gene names, wrong links, outdated information, or any other mistake. Curators review all submissions.</p>
        </div>
      </header>
      <div class="record-body">
        <section class="data-block">
          <h3>Correction report</h3>
          <form class="annotation-form" id="corrections-form" novalidate>
            <div class="form-field">
              <label for="corr-name">Your name <span class="required">*</span></label>
              <input type="text" id="corr-name" name="name" autocomplete="name" required placeholder="Jane Smith">
            </div>
            <div class="form-field">
              <label for="corr-email">Email address <span class="required">*</span></label>
              <input type="email" id="corr-email" name="email" autocomplete="email" required placeholder="you@institution.edu">
            </div>
            <div class="form-field">
              <label for="corr-page">Page or URL where the error appears <span class="required">*</span></label>
              <input type="text" id="corr-page" name="page" required placeholder="e.g. /gene/cln5 or Research > Techniques">
            </div>
            <div class="form-field">
              <label for="corr-type">Type of error <span class="required">*</span></label>
              <select id="corr-type" name="error_type" required>
                <option value="">Select a type…</option>
                <option value="wrong-data">Incorrect data (gene name, ID, sequence, etc.)</option>
                <option value="broken-link">Broken or wrong link</option>
                <option value="outdated">Outdated information</option>
                <option value="typo">Typo or formatting issue</option>
                <option value="missing">Missing information</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div class="form-field">
              <label for="corr-description">Describe the error <span class="required">*</span></label>
              <textarea id="corr-description" name="description" required rows="4" placeholder="What is wrong, and what should it say instead?"></textarea>
            </div>
            <div class="form-field">
              <label for="corr-source">Source or evidence (optional)</label>
              <input type="text" id="corr-source" name="source" placeholder="e.g. PMID, external URL, or database record">
            </div>
            <div class="form-actions">
              <button type="submit" class="button primary">Submit correction</button>
            </div>
            <div id="corrections-form-status" aria-live="polite"></div>
          </form>
        </section>
      </div>
    </article>
  `;
}

function renderSuggestionsPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Suggestions</h2>
          <p>Have an idea to improve dictyBase? We welcome suggestions for new features, content, tools, or anything else that would make the site more useful for the community.</p>
        </div>
      </header>
      <div class="record-body">
        <section class="data-block">
          <h3>Share your idea</h3>
          <form class="annotation-form" id="suggestions-form" novalidate>
            <div class="form-field">
              <label for="sug-name">Your name <span class="required">*</span></label>
              <input type="text" id="sug-name" name="name" autocomplete="name" required placeholder="Jane Smith">
            </div>
            <div class="form-field">
              <label for="sug-email">Email address <span class="required">*</span></label>
              <input type="email" id="sug-email" name="email" autocomplete="email" required placeholder="you@institution.edu">
            </div>
            <div class="form-field">
              <label for="sug-category">Category <span class="required">*</span></label>
              <select id="sug-category" name="category" required>
                <option value="">Select a category…</option>
                <option value="new-feature">New feature or tool</option>
                <option value="content">New content or data</option>
                <option value="design">Design or usability</option>
                <option value="search">Search improvements</option>
                <option value="integration">External resource integration</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div class="form-field">
              <label for="sug-title">Suggestion title <span class="required">*</span></label>
              <input type="text" id="sug-title" name="title" required placeholder="Brief title for your idea">
            </div>
            <div class="form-field">
              <label for="sug-description">Description <span class="required">*</span></label>
              <textarea id="sug-description" name="description" required rows="5" placeholder="Describe your suggestion in as much detail as you like. What problem would it solve? How should it work?"></textarea>
            </div>
            <div class="form-field">
              <label for="sug-priority">How important is this to you?</label>
              <select id="sug-priority" name="priority">
                <option value="">No preference</option>
                <option value="nice-to-have">Nice to have</option>
                <option value="would-use-often">I would use it often</option>
                <option value="essential">Essential for my work</option>
              </select>
            </div>
            <div class="form-actions">
              <button type="submit" class="button primary">Submit suggestion</button>
            </div>
            <div id="suggestions-form-status" aria-live="polite"></div>
          </form>
        </section>
      </div>
    </article>
  `;
}

const JOB_TYPE_LABEL = { phd: "PhD", postdoc: "Postdoc", staff: "Staff / technician", faculty: "Faculty", other: "Position" };

function renderJobsPage() {
  const subject = encodeURIComponent("Dicty job board posting");
  const bodyTxt = encodeURIComponent("Please include: position title, lab / PI, institution, location, type (PhD / postdoc / staff / faculty), a link or how to apply, and a one-line summary. Attach or paste the full ad if you have one.");
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Jobs &amp; positions</h2>
          <p>Open positions across the <em>Dictyostelium</em> community: PhD studentships, postdocs, staff, and faculty roles. To list a position, email us the details and a curator will post it.</p>
        </div>
      </header>
      <div class="record-body">
        <p style="margin:0 0 14px"><a class="button primary" href="mailto:matt.scaglione@duke.edu?subject=${subject}&body=${bodyTxt}">Post a position →</a></p>
        <div data-jobs-list>${loadingHTML("Loading positions…")}</div>
      </div>
    </article>`;
}

function loadJobs() {
  const host = document.querySelector("[data-jobs-list]");
  if (!host) return;
  fetch("/assets/jobs.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      const today = new Date().toISOString().slice(0, 10);
      const open = (d && Array.isArray(d.positions) ? d.positions : [])
        .filter((p) => p && p.title && (!p.closes || p.closes >= today))
        .sort((a, b) => String(b.posted || "").localeCompare(String(a.posted || "")));
      if (!open.length) {
        host.innerHTML = `<p class="research-note">No open positions are listed right now. Check back soon, or use “Post a position” above to add one.</p>`;
        return;
      }
      host.innerHTML = `<div class="ontology-term-list jobs-list">${open.map(jobItemHTML).join("")}</div>`;
    })
    .catch(() => { host.innerHTML = `<p class="research-note">Could not load positions right now.</p>`; });
}

// Italicize species names in already-escaped text (job postings arrive as plain text).
function italicizeSpecies(html) {
  return html.replace(/\b(Dictyostelium(?: discoideum)?|D\. discoideum)\b/g, "<em>$1</em>");
}

function jobItemHTML(p) {
  const where = [p.lab, p.institution, p.location].filter(Boolean).map(escapeHtml).join(" · ");
  const type = JOB_TYPE_LABEL[p.type] || (p.type ? escapeHtml(p.type) : "");
  const dates = [p.posted ? `Posted ${escapeHtml(p.posted)}` : "", p.closes ? `Closes ${escapeHtml(p.closes)}` : ""].filter(Boolean).join(" · ");
  const apply = p.url
    ? `<a class="text-link" href="${escapeHtml(p.url)}" target="_blank" rel="noopener">Details &amp; apply →</a>`
    : (p.contact ? `<a class="text-link" href="mailto:${escapeHtml(p.contact)}">Contact →</a>` : "");
  return `
    <article class="ontology-term">
      <div>
        <strong>${italicizeSpecies(escapeHtml(p.title))}${type ? ` <span class="tag" style="font-weight:400">${type}</span>` : ""}</strong>
        ${where ? `<div style="color:var(--muted,#6b7280);font-size:0.875rem;margin-top:2px">${where}</div>` : ""}
        ${p.summary ? `<p style="margin:6px 0 0">${italicizeSpecies(escapeHtml(p.summary))}</p>` : ""}
        <div style="margin-top:6px;font-size:0.8125rem;color:var(--muted,#9ca3af)">${dates}${dates && apply ? " · " : ""}${apply}</div>
      </div>
    </article>`;
}

function renderMeetingsPage() {
  const data = window.meetingsContent;
  if (!data) return "";
  const upcoming = data.conferences.filter((c) => c.upcoming);
  const past = data.conferences.filter((c) => !c.upcoming);
  return `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Annual International Dictyostelium Conferences</h2>
          <p>${escapeHtml(data.intro)}</p>
        </div>
      </header>
      <div class="record-body">
        ${upcoming.length ? `
          <section class="data-block" style="border:2px solid var(--teal-dark,#0b746a);border-radius:10px;padding:18px 20px;margin-bottom:18px;text-align:center;background:var(--soft,#eef4f3)">
            <p class="eyebrow" style="color:var(--teal-dark,#0b746a);margin:0">Next meeting</p>
            <h2 style="font-size:1.7rem;line-height:1.2;margin:6px 0 4px">${escapeHtml([upcoming[0].year, upcoming[0].location].filter(Boolean).join(" — "))}</h2>
            ${upcoming[0].dates ? `<p style="font-weight:700;margin:2px 0">${escapeHtml(upcoming[0].dates)}</p>` : ""}
            ${(upcoming[0].organizers || []).length ? `<p style="color:var(--muted,#6b7280);margin:2px 0">Organized by ${escapeHtml(upcoming[0].organizers.join(", "))}</p>` : ""}
            ${(upcoming[0].links || []).length ? `<p style="margin:8px 0 0">${upcoming[0].links.map((l) => `<a class="text-link" href="${escapeHtml(l.url || l)}" target="_blank" rel="noopener">${escapeHtml(l.label || "Meeting website")} ↗</a>`).join(" · ")}</p>` : ""}
          </section>
          ${upcoming.length > 1 ? `
          <section class="data-block">
            <h3>Also upcoming</h3>
            <div class="ontology-term-list">
              ${upcoming.slice(1).map(renderConferenceItem).join("")}
            </div>
          </section>` : ""}
        ` : ""}
        <section class="data-block">
          <h3>Previous meetings</h3>
          <div class="ontology-term-list">
            ${past.map(renderConferenceItem).join("")}
          </div>
        </section>
        <p class="research-note">${escapeHtml(data.acknowledgment)}</p>
      </div>
    </article>
  `;
}

function renderConferenceItem(conf) {
  const organizers = conf.organizers.join(", ");
  const title = [conf.year, conf.location].filter(Boolean).join(" — ");
  return `
    <article class="ontology-term" data-meeting-year="${escapeHtml(String(conf.year))}">
      <div>
        <strong>${escapeHtml(title)}</strong>
        ${conf.local ? `<span>local meeting</span>` : ""}
      </div>
      ${organizers ? `<p>Organized by ${escapeHtml(organizers)}</p>` : ""}
      <div class="meeting-media" data-meeting-media></div>
    </article>
  `;
}

// Attach preserved abstract books + photo galleries (assets/meetings/media.json,
// mirrored from dictybase.org) to each meeting on the page, matched by year.
async function loadMeetingMedia() {
  let media;
  try { media = await fetch("/assets/meetings/media.json").then((r) => r.json()); }
  catch { return; }
  document.querySelectorAll("[data-meeting-year]").forEach((el) => {
    const m = media[el.dataset.meetingYear];
    const box = el.querySelector("[data-meeting-media]");
    if (!m || !box) return;
    const parts = [];
    if (m.abstract) parts.push(`<a class="meeting-link" href="/assets/${escapeHtml(m.abstract)}" target="_blank" rel="noopener">Abstract book (PDF)</a>`);
    if (m.pictures && m.pictures.length) parts.push(`<button type="button" class="meeting-link" data-meeting-photos>${m.pictures.length} photo${m.pictures.length === 1 ? "" : "s"}</button>`);
    if (m.external_photos) parts.push(`<a class="meeting-link" href="${escapeHtml(m.external_photos)}" target="_blank" rel="noopener" title="Photos hosted off-site">Photos →</a>`);
    if (!parts.length) return;
    box.innerHTML = parts.join("");
    const btn = box.querySelector("[data-meeting-photos]");
    if (btn) btn.addEventListener("click", () => {
      const open = box.querySelector(".meeting-gallery");
      if (open) { open.remove(); return; }
      const g = document.createElement("div");
      g.className = "meeting-gallery";
      g.innerHTML = m.pictures.map((p, i) => {
        const thumb = (m.thumbs && m.thumbs[i]) || p;
        return `<a href="/assets/${escapeHtml(p)}" target="_blank" rel="noopener"><img loading="lazy" src="/assets/${escapeHtml(thumb)}" alt="Photo from the ${escapeHtml(el.dataset.meetingYear)} meeting"></a>`;
      }).join("");
      box.appendChild(g);
    });
  });
}

function renderResearch() {
  const resource = findResearchByToken(state.activeResearch);
  if (!researchShell || !resource) return;
  researchShell.removeAttribute("hidden");
  researchShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Research</p>
          <h2>${escapeHtml(resource.label)}</h2>
          <p>${escapeHtml(resource.dek || "Content for this research section will be added from the source document you provide.")}</p>
        </div>
      </header>

      ${renderResearchDropdown(resource)}

      <div class="record-body">
        ${renderResearchContent(resource)}
      </div>
    </article>
  `;
}

function renderTechnique(technique) {
  if (!researchShell) return;
  researchShell.removeAttribute("hidden");
  const hasArchivedContent = Boolean(technique.contentHtml);
  researchShell.innerHTML = `
    <article class="record-card research-card technique-detail-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Technique</p>
          <h2>${escapeHtml(technique.label)}</h2>
          <p>${escapeHtml(technique.category)} resource preserved as a local v2 route.</p>
        </div>
      </header>

      ${renderResearchDropdown(findResearchByToken("techniques"))}

      <div class="record-body">
        <div class="technique-detail-layout">
          <section class="data-block technique-archive-block">
            <a class="text-link" href="/research/techniques" data-research-tab="techniques">Back to all techniques</a>
            ${hasArchivedContent ? `
              <h3>${escapeHtml(technique.title || technique.label)}</h3>
              <div class="technique-archive-content">
                ${stripLeadingTechniqueHeading(technique.contentHtml)}
              </div>
            ` : `
              <h3>${escapeHtml(technique.label)}</h3>
              <p>This page now lives inside dictyBase, so the technique directory can keep routing even if the old dictyBase page is removed.</p>
              <p>This record points to an external file or publication rather than a dictyBase editor page. We can mirror the file itself in a later preservation pass.</p>
            `}
          </section>
          <aside class="data-block technique-source-block">
            <h3>Source record</h3>
            <div class="kv">
              <span>Category</span><strong>${escapeHtml(technique.category)}</strong>
              <span>Local path</span><strong>/research/techniques/${escapeHtml(technique.slug)}</strong>
              <span>Source</span><strong>${technique.contentHtml
                ? "Preserved from dictyBase"
                : `<a href="${escapeHtml(technique.sourceUrl)}" target="_blank" rel="noreferrer">${escapeHtml((() => { try { return new URL(technique.sourceUrl).hostname.replace(/^www\\./, ""); } catch { return "source"; } })())}</a>`}</strong>
            </div>
          </aside>
        </div>
      </div>
    </article>
  `;
}

function renderResearchDropdown(activeResource) {
  return `
    <div class="research-dropdown" aria-label="Research sections">
      <button class="research-dropdown-trigger" type="button" aria-expanded="false" data-research-dropdown-trigger>
        <span>${escapeHtml(activeResource.label)}</span>
      </button>
      <div class="research-dropdown-menu">
        ${researchResources.map((item) => renderResearchDropdownOption(item, activeResource)).join("")}
      </div>
    </div>
  `;
}

function renderResearchDropdownOption(item, activeResource) {
  const content = `
    <strong>${escapeHtml(item.label)}</strong>
    <span>${escapeHtml(researchOptionSummary(item))}</span>
  `;
  return `<a class="research-dropdown-option ${item.id === activeResource.id ? "active" : ""}" href="/research/${escapeHtml(item.id)}">${content}</a>`;
}

function researchOptionSummary(resource) {
  if (resource.id === "techniques") return "Methods, protocols, assays, and preparations.";
  if (resource.id === "nomenclature-guidelines") return "Gene, strain, allele, and plasmid naming standards.";
  if (resource.id === "anatomy-ontology") return "Controlled terms for structures, stages, and cell types.";
  if (resource.id === "teaching-labs") return "Classroom-ready exercises and teaching resources.";
  return resource.dek || "";
}

function renderResearchContent(resource) {
  return `
    <div class="research-intro">
      ${(resource.paragraphs || []).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}
      ${resource.note ? `<p class="research-note">${escapeHtml(resource.note)}</p>` : ""}
    </div>
    ${renderResearchLinkSections(resource.linkSections || [])}
    ${resource.htmlContent ? `<section class="archived-page-content">${resource.htmlContent}</section>` : ""}
    <div class="ontology-groups">
      ${(resource.sections || []).map((section) => `
        <section class="data-block ontology-group">
          <div class="ontology-group-header">
            <h3>${escapeHtml(section.title)}</h3>
            ${section.id ? `<span>${escapeHtml(section.id)}</span>` : ""}
          </div>
          <p>${escapeHtml(section.definition || "")}</p>
          <div class="ontology-term-list">
            ${(section.terms || []).map(([term, id, definition]) => `
              <article class="ontology-term">
                <div>
                  <strong>${escapeHtml(term)}</strong>
                  ${id ? `<span>${escapeHtml(id)}</span>` : ""}
                </div>
                <p>${escapeHtml(definition)}</p>
              </article>
            `).join("")}
          </div>
        </section>
      `).join("")}
    </div>
  `;
}

function renderResearchLinkSections(sections) {
  if (!sections.length) {
    return "";
  }

  return `
    <div class="technique-link-groups">
      ${sections.map((section) => `
        <section class="data-block technique-link-group">
          <h3>${escapeHtml(section.title)}</h3>
          <div class="technique-links">
            ${(section.links || []).map(([label, href]) => `
              <a class="technique-link" href="${escapeHtml(localTechniqueHref(label, href))}">
                <span>${escapeHtml(label)}</span>
              </a>
            `).join("")}
          </div>
        </section>
      `).join("")}
    </div>
  `;
}

function stripLeadingTechniqueHeading(html) {
  return String(html || "").replace(/^<h[1-3]>.*?<\/h[1-3]>/i, "").trim();
}

// Lazily fetch technique-content.js (~310KB of protocol bodies). Resolves
// immediately if already present; injects the script once otherwise and
// rebuilds techniqueRecords (so contentHtml is populated) before resolving.
// Fails open — on network error, pages still render without protocol bodies.
let _techniqueContentPromise = null;
function ensureTechniqueContent() {
  if (window.techniqueContent) return Promise.resolve(window.techniqueContent);
  if (!_techniqueContentPromise) {
    _techniqueContentPromise = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "/technique-content.js";
      s.onload = () => { techniqueRecords = buildTechniqueRecords(); resolve(window.techniqueContent || null); };
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  }
  return _techniqueContentPromise;
}

function buildTechniqueRecords() {
  const techniques = researchResources.find((resource) => resource.id === "techniques");
  return (techniques?.linkSections || []).flatMap((section) => (
    (section.links || []).map(([label, sourceUrl]) => {
      const slug = techniqueSlugFromUrl(label, sourceUrl);
      const archived = window.techniqueContent?.[slug] || {};
      return {
        label,
        sourceUrl,
        category: section.title,
        slug,
        title: archived.title,
        contentHtml: archived.contentHtml || ""
      };
    })
  ));
}

function techniqueSlugFromUrl(label, href) {
  try {
    const url = new URL(href);
    const parts = url.pathname.split("/").filter(Boolean);
    const lastPart = parts[parts.length - 1] || "";
    if (url.hostname.includes("dictybase.dev") && lastPart && lastPart !== "show") {
      return slugify(lastPart);
    }
  } catch (error) {
    // Fall through to the label-derived slug.
  }
  return slugify(label);
}

function slugify(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

function localTechniqueHref(label, href) {
  return `/research/techniques/${encodeURIComponent(techniqueSlugFromUrl(label, href))}`;
}

function findTechniqueByToken(token) {
  const q = slugify(decodeURIComponent(token || ""));
  return techniqueRecords.find((item) => item.slug === q);
}

function renderTab(gene, tab) {
  if (tab === "GO") {
    return `
      <div class="data-block" data-dicty-goslim></div>
      <div class="data-block">
        <h3>Gene Ontology</h3>
        <div data-go-results="${gene.id}">
          ${loadingHTML(`Loading GO annotations for ${gene.symbol}…`)}
        </div>
      </div>
    `;
  }
  if (tab === "Phenotypes") {
    return `
      <div class="data-block">
        <h3>Phenotypes</h3>
        <div data-phenotype-results="${escapeHtml(gene.id)}">
          ${loadingHTML(`Loading phenotypes for ${gene.symbol}…`)}
        </div>
      </div>`;
  }
  if (tab === "Literature") {
    return `
      <div class="data-block">
        <h3>Literature</h3>
        <input type="search" class="lit-search" placeholder="Filter all papers by title, journal, or author…" aria-label="Filter literature">
        <details class="lit-section">
          <summary>Researchers who study <em>${escapeHtml(gene.symbol)}</em></summary>
          <div class="gene-researchers" data-gene-researchers="${escapeHtml(gene.id)}">
            ${loadingHTML(`Finding researchers who study ${escapeHtml(gene.symbol)}…`)}
          </div>
        </details>
        <details class="lit-section">
          <summary>Key references <span class="lit-sub">the main papers cited for this gene</span></summary>
          <div class="curated-refs" data-curated-refs="${escapeHtml(gene.id)}">
            ${loadingHTML("Loading key references…")}
          </div>
        </details>
        <details class="lit-section">
          <summary>Full publication list <span class="lit-sub">every paper dictyBase links to this gene</span></summary>
          <div data-dicty-lit><p class="notice muted">Loading…</p></div>
        </details>
        <details class="lit-section">
          <summary>PubMed search results</summary>
          <a class="literature-search" href="${pubMedSearchUrl(gene)}" target="_blank" rel="noopener">Search PubMed for all ${escapeHtml(gene.symbol)} papers ↗</a>
          <div class="pubmed-results" data-pubmed-results="${gene.id}">
            ${loadingHTML(`Loading recent PubMed matches for ${gene.symbol}…`)}
          </div>
        </details>
        ${gene.literature && gene.literature.length ? `
        <details class="lit-section">
          <summary>Seeded literature links</summary>
          ${list(gene.literature, ([pmid, title, journal]) => [`PMID ${pmid}`, `${title} ${journal}`], true)}
        </details>` : ""}
      </div>
    `;
  }
  if (tab === "Interactions") {
    return `
      <div class="data-block" data-curated-interactions></div>
      <div class="data-block">
        <h3>Predicted associations <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— STRING (computational, not curated)</span></h3>
        <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 10px">These are <strong>computational predictions</strong> from STRING, inferred from coexpression, text mining, genomic context, and homology. They are <strong>not</strong> experimental evidence, and many associations rest on indirect or weak support (a shared abstract, a conserved neighbor). Treat them as hypotheses to test, not established interactions. The experimentally supported physical and genetic interactions are shown in the curated section above. See the per-edge evidence and confidence scores on <a class="text-link" href="https://string-db.org/cgi/network?species_text=Dictyostelium+discoideum&identifiers=${encodeURIComponent(gene.symbol)}" target="_blank" rel="noopener">STRING</a> before relying on any association.</p>
        <div id="string-network-img" style="text-align:center">
          ${loadingHTML("Loading network image…")}
        </div>
        <div data-string-results="${escapeHtml(gene.id)}" style="margin-top:12px">
          ${loadingHTML(`Loading STRING partners for ${gene.symbol}…`)}
        </div>
      </div>`;
  }

  if (tab === "Genome") {
    const placed = canViewInBrowser(gene);
    return `
      <div class="data-block">
        <h3>Genome browser <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— this gene on the AX4 assembly</span></h3>
        ${placed
          ? `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 10px">Open the interactive browser centered on <em>${escapeHtml(gene.symbol)}</em>, with the RNA-seq overlay and neighboring genes in view.</p>
             <button type="button" class="button" data-view-browser>View in genome browser →</button>`
          : `<p class="notice muted">This gene isn't placed on the browser assembly.</p>`}
      </div>
      <div class="data-block" data-neighborhood></div>
      <div class="data-block" data-promoter-block hidden>
        <h3>Promoter sequence <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— 5' flanking to the next gene (dictyBase, 2006)</span></h3>
        <button type="button" class="button" data-promoter-btn>Retrieve 5' flanking sequence</button>
        <div data-promoter-out style="margin-top:10px"></div>
      </div>
      <div class="data-block" data-restriction-block hidden>
        <h3>Restriction sites <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— common cloning enzymes across this gene and its flanks</span></h3>
        <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 10px">Scan the gene's genomic DNA, plus flanking sequence on each side, for the recognition sites of common cloning enzymes. Useful for planning a knockout construct or picking a cloning strategy.</p>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 4px">
          <label style="font-size:.8125rem;color:var(--muted,#6b7280)">Flanking sequence each side
            <select data-re-flank style="${FIELD};margin-left:4px">
              <option value="0">none (gene only)</option>
              <option value="500">500 bp</option>
              <option value="1000" selected>1 kb</option>
              <option value="2000">2 kb</option>
            </select></label>
          <button type="button" class="button" data-re-gene-btn>Map restriction sites →</button>
        </div>
        <div data-re-gene-out style="margin-top:10px"></div>
      </div>`;
  }

  if (tab === "Orthologs") {
    return `
      <div data-human-disease></div>
      <div class="data-block" data-curated-orthologs></div>
      <div class="data-block" data-paralogs></div>
      <div class="data-block" data-dicty-comparative></div>
      <div class="data-block" data-variation></div>
      <div class="data-block" data-dicty-orthologs></div>
      <div class="data-block">
        <h3>Orthologs <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— OMA Browser</span></h3>
        <div data-oma-results="${escapeHtml(gene.id)}">
          ${loadingHTML(`Loading orthologs for ${gene.symbol}…`)}
        </div>
      </div>`;
  }

  if (tab === "PTMs") {
    return `
      <div class="data-block">
        <h3>Post-translational modifications <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— UniProt</span></h3>
        <div data-ptm-results="${escapeHtml(gene.id)}">
          ${loadingHTML(`Loading PTMs for ${gene.symbol}…`)}
        </div>
      </div>
      <div class="data-block" data-dicty-mods></div>`;
  }

  if (tab === "Structures") {
    const structureItems = gene.structures.map(([source, id, detail]) => {
      const href = source === "AlphaFold" && gene.uniprot
        ? `https://alphafold.ebi.ac.uk/entry/${gene.uniprot}`
        : source === "AlphaFold search"
          ? `https://alphafold.ebi.ac.uk/search/text/${encodeURIComponent(id)}`
          : null;
      const label = href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">${escapeHtml(source)}</a>` : escapeHtml(source);
      return `<li><strong>${label}</strong><span>${escapeHtml(id)} · ${escapeHtml(detail)}</span></li>`;
    }).join("");
    const viewerBlock = gene.uniprot ? `
      <div class="data-block">
        <h3>Predicted 3D structure <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— AlphaFold, colored by model confidence (pLDDT)</span></h3>
        <div class="structure-viewer-large" id="af-viewer-large" data-uniprot="${escapeHtml(gene.uniprot)}"></div>
        <div class="af-legend">
          <span>Low confidence</span>
          <span class="af-legend-bar" aria-hidden="true"></span>
          <span>High confidence</span>
        </div>
        <p class="af-caption">Drag to rotate · scroll to zoom · <a href="https://alphafold.ebi.ac.uk/entry/${escapeHtml(gene.uniprot)}" target="_blank" rel="noopener">Open in AlphaFold DB →</a></p>
      </div>` : "";
    return `
      ${viewerBlock}
      <div class="data-block" data-protein-props></div>
      <div class="data-block">
        <h3>Domain architecture <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— InterPro / Pfam</span></h3>
        <div data-domains>${gene.uniprot ? `<p class="notice muted">Loading domains for ${escapeHtml(gene.uniprot)}…</p>` : `<p class="notice muted">No UniProt accession for this gene.</p>`}</div>
      </div>
      <div class="data-block" data-conservation></div>
      <div class="data-block">
        <h3>Structure resources</h3>
        <ul class="list">${structureItems}</ul>
      </div>
      <div class="data-block">
        <h3>RCSB PDB — experimental structures</h3>
        <div class="pubmed-results" data-pdb-results="${gene.id}">
          <p class="notice muted">Searching PDB for ${gene.uniprot}…</p>
        </div>
      </div>
    `;
  }
  return `
    <section class="data-block" data-gene-model hidden></section>
    <div class="section-grid">
      <div style="display:grid;gap:14px;align-content:start">
        <section class="data-block">
          <h3>RNA-seq expression <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— Rosengarten et al. 2015 development time course</span></h3>
          <div id="rnaseq-inline-chart" data-gene-ddb="${escapeHtml(gene.veupath || '')}" style="position:relative;height:180px">
            <p class="notice muted" style="padding:8px">Loading expression data…</p>
          </div>
          <p id="rnaseq-dup-note" style="font-size:0.72rem;color:var(--amber,#8a5b16);margin:6px 0 0" hidden></p>
          <a class="text-link" href="https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE61914" target="_blank" rel="noopener" style="font-size:0.8125rem;margin-top:6px;display:block">Source data: Rosengarten et al. 2015, GEO GSE61914 →</a>
          ${dictyExpressUrl(gene) ? `<a class="text-link" href="${escapeHtml(dictyExpressUrl(gene))}" target="_blank" rel="noopener" style="font-size:0.8125rem;margin-top:4px;display:block">All time courses and single-cell expression in dictyExpress →</a>` : ""}
        </section>
        <section class="data-block" data-coexpression hidden></section>
        <section class="data-block" data-kegg hidden></section>
        <section class="data-block">
          <h3>Record coverage</h3>
          <div class="kv">
            <span>GO rows</span><strong>${gene._annot ? (gene._annot.go.F.length + gene._annot.go.P.length + gene._annot.go.C.length) : (gene.go ? gene.go.length : 0)}</strong>
            <span>Phenotypes</span><strong>${gene.phenotypes ? gene.phenotypes.length : 0}</strong>
            <span>Literature</span><strong>${gene._annot && gene._annot.literature ? gene._annot.literature.length : (gene.literature ? gene.literature.length : 0)}</strong>
            <span>Structures</span><strong>${gene.structures ? gene.structures.length : 0}</strong>
          </div>
        </section>
      </div>
      <div style="display:grid;gap:14px;align-content:start">
        <section class="data-block">
          <h3>Identifiers</h3>
          <div class="kv">
            <span>Symbol</span><strong>${gene.symbol}</strong>
            <span>Name</span><strong>${gene.name}</strong>
            <span>Organism</span><strong>${gene.organism}</strong>
            <span>Location</span><strong>${escapeHtml(formatLocation(gene.location))}</strong>
            <span>NCBI Gene</span><strong>${gene.ncbiGene}</strong>
            <span>UniProt</span><strong>${gene.uniprot}</strong>
            <span>VEuPathDB</span><strong>AmoebaDB:${gene.veupath}</strong>
            <span data-ddb0-label hidden>dictyBase feature ID</span><strong data-ddb0 hidden></strong>
            <span data-dicty-transcripts-label hidden>Alt transcripts</span><strong data-dicty-transcripts hidden></strong>
          </div>
        </section>
        <section class="data-block" data-strains hidden></section>
        ${/^DDB_G\d+$/.test(gene.veupath || "") ? `
        <section class="data-block">
          <h3>Sequences <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— view or download FASTA</span></h3>
          <ul class="list">
            <li><strong>Genomic DNA</strong><span>Gene region including introns · ${seqActions(gene, "genomic", "")}</span></li>
            <li><strong>Genomic + 1 kb flanks</strong><span>Gene plus 1000 bp up- and downstream (promoter / terminator) · ${seqActions(gene, "genomic", "1000")}</span></li>
            <li><strong>cDNA</strong><span>Spliced transcript (exons) · ${seqActions(gene, "cdna", "")}</span></li>
            <li><strong>Protein</strong><span>Translated coding sequence · ${seqActions(gene, "protein", "")}</span></li>
          </ul>
          <div data-seq-view style="margin-top:10px"></div>
        </section>
        <section class="data-block">
          <h3>Lab reagents <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— design on demand</span></h3>
          <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 8px">CRISPR guides and qPCR primers for <strong>${escapeHtml(gene.symbol)}</strong>. Computational suggestions — validate before use.</p>
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:8px">
            <div><button type="button" data-record-crispr-run>Design CRISPR guides</button></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <button type="button" data-record-primer-run>Design qPCR primers</button>
              <label style="font-size:.78rem;color:var(--muted,#6b7280)">product size
                <input type="number" id="record-pmin" min="50" max="1000" value="90" aria-label="Minimum qPCR product size (bp)" style="${FIELD};width:64px">–<input type="number" id="record-pmax" min="50" max="2000" value="200" aria-label="Maximum qPCR product size (bp)" style="${FIELD};width:64px"> bp</label>
            </div>
          </div>
          <div data-record-crispr-results style="margin-bottom:8px"></div>
          <div data-record-primer-results></div>
          <a class="text-link" href="/tools/lab" style="font-size:0.8125rem;display:inline-block;margin-top:6px">More lab tools (codon optimizer) →</a>
        </section>` : ""}
      </div>
    </div>
  `;
}

function list(rows, mapRow, linkPubMed = false) {
  return `<ul class="list">${rows.map((row) => {
    const [title, detail] = mapRow(row);
    const href = linkPubMed ? `https://pubmed.ncbi.nlm.nih.gov/${row[0]}/` : "";
    return `<li><strong>${href ? `<a href="${href}" target="_blank" rel="noopener">${title}</a>` : title}</strong><span>${detail}</span></li>`;
  }).join("")}</ul>`;
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

// Loading state with an animated spinner. `label` is plain text (escaped).
// `cls` lets callers add modifiers (e.g. "muted") to the .notice element.
function loadingHTML(label, cls = "muted") {
  return `<p class="notice ${cls}"><span class="spinner" aria-hidden="true"></span>${escapeHtml(label)}</p>`;
}

// Render a dictyBase curated summary, converting its wiki-style markup into
// safe HTML: [target label] links (gene cross-refs, GO terms, PubMed),
// ''italics'', and <br /> line breaks. Plain text is escaped.
function renderCuratedText(text) {
  if (!text) return "";
  const s = String(text);
  const re = /\[(\S+)\s+([^\]]*)\]|''(.+?)''|<br\s*\/?>/g;
  let out = "", last = 0, m;
  while ((m = re.exec(s)) !== null) {
    out += escapeHtml(s.slice(last, m.index));
    last = re.lastIndex;
    if (m[1] !== undefined) out += curatedLink(m[1], (m[2] || "").trim());
    else if (m[3] !== undefined) out += `<em>${escapeHtml(m[3])}</em>`;
    else out += "<br>";
  }
  out += escapeHtml(s.slice(last));
  return out;
}

function curatedLink(target, label) {
  const text = escapeHtml(label || target);
  if (/^https?:/i.test(target)) {
    const pm = target.match(/pubmed\/(\d+)/i);
    const href = pm ? `https://pubmed.ncbi.nlm.nih.gov/${pm[1]}/` : target;
    return `<a class="text-link" href="${escapeHtml(href)}" target="_blank" rel="noopener">${text}</a>`;
  }
  if (target.startsWith("/gene/")) {
    const ddb = target.slice(6).split(/[/?#]/)[0];
    return `<a class="text-link curated-xref" href="/gene/${encodeURIComponent(label || ddb)}" data-ddb-ref="${escapeHtml(ddb)}">${text}</a>`;
  }
  if (target.startsWith("/ontology/go/")) {
    const go = target.split("/ontology/go/")[1].split(/[/?#]/)[0];
    const goId = "GO:" + go.padStart(7, "0");
    return `<a class="text-link" href="/go/${escapeHtml(goId)}">${text}</a>`;
  }
  return text;
}

const pubMedPromise = new Map();  // in-flight de-dupe so concurrent callers share one fetch

async function fetchPubMedResults(gene) {
  if (pubMedCache.has(gene.id)) return pubMedCache.get(gene.id);
  if (pubMedPromise.has(gene.id)) return pubMedPromise.get(gene.id);
  const p = fetchPubMedResultsRaw(gene);
  pubMedPromise.set(gene.id, p);
  p.catch(() => {}).finally(() => pubMedPromise.delete(gene.id));
  return p;
}

async function fetchPubMedResultsRaw(gene) {
  if (pubMedCache.has(gene.id)) return pubMedCache.get(gene.id);

  const baseUrl = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
  const searchParams = new URLSearchParams({
    db: "pubmed",
    retmax: "40", // fetch a pool so the on-page filter has something to search; show 10 by default
    retmode: "json",
    sort: "pub date",
    tool: "dictyatduke",
    term: pubMedQuery(gene)
  });
  const searchResponse = await fetch(`${baseUrl}esearch.fcgi?${searchParams.toString()}`);
  if (!searchResponse.ok) throw new Error("PubMed search failed");
  const searchData = await searchResponse.json();
  const ids = searchData.esearchresult?.idlist || [];
  if (!ids.length) {
    pubMedCache.set(gene.id, []);
    return [];
  }

  const summaryParams = new URLSearchParams({
    db: "pubmed",
    id: ids.join(","),
    retmode: "json",
    tool: "dictyatduke"
  });
  const summaryResponse = await fetch(`${baseUrl}esummary.fcgi?${summaryParams.toString()}`);
  if (!summaryResponse.ok) throw new Error("PubMed summary failed");
  const summaryData = await summaryResponse.json();
  const papers = (summaryData.result?.uids || ids)
    .map((pmid) => summaryData.result?.[pmid])
    .filter(Boolean)
    .map((item) => ({
      pmid: item.uid,
      title: item.title || "Untitled PubMed record",
      journal: item.fulljournalname || item.source || "PubMed",
      date: item.pubdate || "",
      // PubMed's normalized sort date ("YYYY/MM/DD …"); lexically sortable.
      sortDate: item.sortpubdate || item.epubdate || item.pubdate || "",
      authors: (item.authors || []).slice(0, 3).map((author) => author.name).filter(Boolean).join(", "),
      senior: seniorAuthorOf(item)
    }));
  // Strictly most-recent first (PubMed's own pub-date sort doesn't always match
  // the human-readable pubdate, which can leave a few entries out of order).
  papers.sort((a, b) => (b.sortDate || "").localeCompare(a.sortDate || ""));
  pubMedCache.set(gene.id, papers);
  return papers;
}

// One filter box drives every list on the Literature tab. Each loader registers
// its section (curated refs, PubMed feed); typing filters all of them at once,
// so a search hides the default papers everywhere and clearing brings them back.
let litQuery = "";
let litSections = [];

function initLiteratureSearch() {
  litQuery = "";
  litSections = [];
  const inp = document.querySelector(".lit-search");
  if (inp) inp.addEventListener("input", () => { litQuery = inp.value; litPaint(); });
}

function litPaperHtml(p) {
  return `<li>
    <strong><a href="https://pubmed.ncbi.nlm.nih.gov/${escapeHtml(p.pmid)}/" target="_blank" rel="noopener">${escapeHtml(p.title)}</a></strong>
    <span>${escapeHtml([p.authors, p.journal, p.date].filter(Boolean).join(" · ")) || `PMID ${escapeHtml(p.pmid)}`}</span>
  </li>`;
}

function renderLitSection(s) {
  const q = litQuery.trim().toLowerCase();
  if (q) {
    const hits = s.papers.filter((p) => `${p.title} ${p.journal} ${p.authors}`.toLowerCase().includes(q));
    s.el.innerHTML = s.headerHtml + (hits.length
      ? `<p class="oma-count">${hits.length} match${hits.length === 1 ? "" : "es"}</p><ul class="list pubmed-list">${hits.map(litPaperHtml).join("")}</ul>`
      : `<p class="notice muted">No ${s.noun} match “${escapeHtml(litQuery.trim())}”.</p>`);
  } else {
    const total = s.papers.length;
    const limit = s._expanded ? total : s.defaultShown;
    let note = "";
    if (total > s.defaultShown) {
      note = s._expanded
        ? `<p class="oma-count">Showing all ${total}. <button type="button" class="text-link lit-toggle">Show fewer ↑</button></p>`
        : `<p class="oma-count">Showing the ${s.defaultShown} most recent of ${total}. <button type="button" class="text-link lit-toggle">Show all ${total} ↓</button></p>`;
    }
    s.el.innerHTML = s.headerHtml + note + `<ul class="list pubmed-list">${s.papers.slice(0, limit).map(litPaperHtml).join("")}</ul>`;
  }
}

// Expand/collapse a literature section's full list (the "Show all N" toggle).
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".lit-toggle");
  if (!btn) return;
  const s = litSections.find((sec) => sec.el.contains(btn));
  if (s) { s._expanded = !s._expanded; renderLitSection(s); }
});

function litPaint() {
  litSections.forEach(renderLitSection);
  const q = litQuery.trim();
  // While filtering, open every section so matches aren't hidden inside a collapsed
  // one; restore each section's default open/closed state when the filter is cleared.
  document.querySelectorAll(".lit-section").forEach((d) => {
    if (q) {
      if (d.dataset.defOpen == null) d.dataset.defOpen = d.open ? "1" : "0";
      d.open = true;
    } else if (d.dataset.defOpen != null) {
      d.open = d.dataset.defOpen === "1";
      delete d.dataset.defOpen;
    }
  });
}

function litRegister(section) {
  litSections = litSections.filter((s) => s.el !== section.el); // replace on reload
  litSections.push(section);
  renderLitSection(section);
}

async function loadPubMedResults(gene) {
  const container = document.querySelector("[data-pubmed-results]");
  if (!container) return;

  try {
    const papers = await fetchPubMedResults(gene);
    if (state.activeGene !== gene || state.activeTab !== "Literature") return;
    if (!papers.length) {
      container.innerHTML = `<p class="notice">No PubMed results returned for this gene query. Use the PubMed search link above to broaden the search.</p>`;
      return;
    }

    litRegister({ el: container, headerHtml: "", papers, noun: "papers", defaultShown: 10 });
  } catch (error) {
    container.innerHTML = `<p class="notice">PubMed results could not be loaded right now. The seeded literature links below are still available.</p>`;
  }
}

// --- Researchers studying a gene (literature-derived) --------------------
// Mimics dictyBase's "gene researchers" link, but computed from the literature
// instead of a self-reported registry: the senior (last) author of a paper is
// its PI, so we rank the senior authors across a gene's papers by how many they
// have. This refreshes on its own as PubMed indexes new papers — no upkeep.
const geneResearcherCache = new Map();

function seniorAuthorOf(item) {
  // PubMed lists authors in order; the last real author (not a collective/group
  // name) is the senior author / PI.
  const authors = (item.authors || []).filter((a) => a.authtype === "Author" && a.name);
  return authors.length ? authors[authors.length - 1].name : "";
}

function researcherSearchUrl(gene, name) {
  const term = `${name}[Author] AND ${gene.symbol} AND Dictyostelium`;
  return `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(term)}`;
}

// Curator-approved, self-reported researchers (for PIs who are not a paper's
// last author). Curated by hand in assets/gene_researchers.json; loaded once.
let researcherClaimsData = null;
async function fetchResearcherClaims() {
  if (researcherClaimsData) return researcherClaimsData;
  try {
    const res = await fetch("/assets/gene_researchers.json");
    researcherClaimsData = res.ok ? await res.json() : { genes: {} };
  } catch { researcherClaimsData = { genes: {} }; }
  return researcherClaimsData;
}

// Merge the hand-curated self-reported researchers for a gene into a
// literature-derived list. A claim that matches an existing (last-author) name
// just flags it self-reported; a new name is appended.
async function mergeResearcherClaims(gene, list) {
  let data;
  try { data = await fetchResearcherClaims(); } catch { return list; }
  const genes = data.genes || {};
  const keys = [gene.symbol, (geneDdb(gene) || "")].filter(Boolean)
    .flatMap((k) => [k, k.toLowerCase()]);
  const claims = [];
  const seenKey = new Set();
  for (const k of keys) {
    if (seenKey.has(k) || !genes[k]) continue;
    seenKey.add(k);
    for (const c of genes[k]) if (c && c.name) claims.push(c);
  }
  if (!claims.length) return list;
  const byName = new Map(list.map((r) => [r.name.toLowerCase(), { ...r }]));
  for (const c of claims) {
    const key = c.name.toLowerCase();
    const e = byName.get(key);
    if (e) {
      e.self = true;
      e.lab = c.lab || e.lab;
    } else {
      byName.set(key, { name: c.name, count: c.pmid ? 1 : 0, latest: "", self: true, lab: c.lab || "", pmid: c.pmid || "" });
    }
  }
  return [...byName.values()].sort((a, b) =>
    b.count - a.count || (b.latest || "").localeCompare(a.latest || "") || a.name.localeCompare(b.name));
}

async function computeGeneResearchers(gene) {
  if (geneResearcherCache.has(gene.id)) return geneResearcherCache.get(gene.id);
  // Reuse the papers the curated-references and PubMed loaders already fetch —
  // no extra NCBI call (a 3rd concurrent esummary trips rate-limiting).
  const [curated, pubmed] = await Promise.all([
    fetchCuratedPapers(gene).catch(() => []),
    fetchPubMedResults(gene).catch(() => [])
  ]);
  const byPmid = new Map();
  [...curated, ...pubmed].forEach((p) => { if (p && p.pmid) byPmid.set(String(p.pmid), p); });
  const by = new Map();
  for (const p of byPmid.values()) {
    if (!p.senior) continue;
    const e = by.get(p.senior) || { name: p.senior, count: 0, latest: "" };
    e.count += 1;
    if ((p.sortDate || "") > e.latest) e.latest = p.sortDate || "";
    by.set(p.senior, e);
  }
  let list = [...by.values()].sort((a, b) =>
    b.count - a.count || (b.latest || "").localeCompare(a.latest || "") || a.name.localeCompare(b.name));
  list = await mergeResearcherClaims(gene, list);
  geneResearcherCache.set(gene.id, list);
  return list;
}

async function loadGeneResearchers(gene) {
  const container = document.querySelector("[data-gene-researchers]");
  if (!container) return;
  let list;
  try { list = await computeGeneResearchers(gene); }
  catch { if (container) container.innerHTML = ""; return; }
  if (state.activeGene !== gene || state.activeTab !== "Literature") return;
  const shown = list.slice(0, 25);
  const more = list.length > shown.length ? ` (top ${shown.length})` : "";
  const badge = `<span style="margin-left:6px;padding:1px 6px;border:1px solid #cfe0d8;border-radius:999px;background:var(--soft,#eef5f1);color:var(--teal-dark,#1f6f5c);font-size:11px;font-weight:600" title="Self-reported by the group, reviewed by a curator">self-reported</span>`;
  const rows = shown.map((r) => {
    const meta = r.count
      ? `${r.count} paper${r.count === 1 ? "" : "s"}${r.latest ? ` · most recent ${escapeHtml(String(r.latest).slice(0, 4))}` : ""}${r.lab ? ` · ${escapeHtml(r.lab)}` : ""}`
      : (r.lab ? escapeHtml(r.lab) : "listed by the group");
    return `<li>
      <strong><a href="${researcherSearchUrl(gene, r.name)}" target="_blank" rel="noopener">${escapeHtml(r.name)}</a></strong>${r.self ? badge : ""}
      <span>${meta}</span>
    </li>`;
  }).join("");
  const subject = `Researcher listing for ${gene.symbol}`;
  const body = `I am a PI whose group has published on ${gene.symbol} (${geneDdb(gene) || gene.symbol}). Please add me to the researchers list for this gene.\n\nName (as it should appear):\nLab / institution:\nPMID of the paper from my group:\nMy role on the paper (e.g. corresponding author):\n`;
  const addLink = `<a class="text-link" href="mailto:matt.scaglione@duke.edu?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}">add your lab</a>`;
  container.innerHTML = `
    ${list.length
      ? `<p class="oma-count">${list.length} researcher${list.length === 1 ? "" : "s"}${more}, ranked by number of ${escapeHtml(gene.symbol)} papers. Derived from the literature (senior/last author). Published a ${escapeHtml(gene.symbol)} paper from your group but not listed? ${addLink}.</p>
         <ul class="list researcher-list">${rows}</ul>`
      : `<p class="oma-count">No researchers are listed for ${escapeHtml(gene.symbol)} yet. This list is built from the senior authors of the gene's papers. Work on ${escapeHtml(gene.symbol)}? ${addLink}.</p>`}`;
}

// Papers cited in the dictyBase curated summary (PMIDs embedded in the markup).
const curatedRefCache = new Map();
const curatedRefPromise = new Map();  // in-flight de-dupe so concurrent callers share one fetch

// Fetch (and cache) PubMed summaries for an arbitrary set of PMIDs, each with a
// `senior` last author, newest first. Cached by the PMID set itself (not by gene
// id), so it is safe to call during the pre-enrichment render and again once the
// gene's references are known, and is reused across sections and genes.
const pmidPaperCache = new Map();
const pmidPaperPromise = new Map();
function fetchPmidPapers(pmids) {
  const ids = [...new Set((pmids || []).map(String).filter((x) => /^\d+$/.test(x)))].slice(0, 200);
  if (!ids.length) return Promise.resolve([]);
  const key = ids.join(",");
  if (pmidPaperCache.has(key)) return Promise.resolve(pmidPaperCache.get(key));
  if (pmidPaperPromise.has(key)) return pmidPaperPromise.get(key);
  const p = (async () => {
    const params = new URLSearchParams({ db: "pubmed", id: key, retmode: "json", tool: "dictyatduke" });
    const res = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?${params.toString()}`);
    if (!res.ok) throw new Error("esummary failed");
    const data = await res.json();
    const papers = ids.map((pmid) => {
      const item = data.result?.[pmid];
      return {
        pmid,
        title: item?.title || `PMID ${pmid}`,
        journal: item?.fulljournalname || item?.source || "",
        date: item?.pubdate || "",
        sortDate: item?.sortpubdate || item?.epubdate || item?.pubdate || "",
        authors: (item?.authors || []).slice(0, 3).map((a) => a.name).filter(Boolean).join(", "),
        senior: item ? seniorAuthorOf(item) : ""
      };
    });
    papers.sort((a, b) => (b.sortDate || "").localeCompare(a.sortDate || ""));
    pmidPaperCache.set(key, papers);
    return papers;
  })();
  pmidPaperPromise.set(key, p);
  p.catch(() => {}).finally(() => pmidPaperPromise.delete(key));
  return p;
}

// Curated references for a gene: the PMIDs cited for it, resolved to full papers.
// Shared by the curated-references list and the researchers view.
function fetchCuratedPapers(gene) {
  return fetchPmidPapers(curatedPmids(gene).slice(0, 60));
}

function curatedPmids(gene) {
  const out = [];
  const seen = new Set();
  const add = (raw) => {
    const id = String(raw).replace(/^PMID:/i, "").trim();
    if (/^\d+$/.test(id) && !seen.has(id)) { seen.add(id); out.push(id); }
  };
  // PMIDs linked inline in the curated summary text, when present.
  const re = /pubmed\/(\d+)/gi;
  let m;
  while ((m = re.exec(String(gene.summary || ""))) !== null) add(m[1]);
  // The record's curated reference list (the citations behind the summary; the
  // inline links are stripped from the served summary text, so this is where
  // they actually live).
  for (const id of (gene.references || [])) add(id);
  for (const ref of (gene._annot && gene._annot.literature ? gene._annot.literature : [])) add(ref);
  return out;
}

async function loadCuratedReferences(gene) {
  const container = document.querySelector("[data-curated-refs]");
  if (!container) return;
  const pmids = curatedPmids(gene).slice(0, 60);
  if (!pmids.length) {
    container.innerHTML = `<p class="notice muted">No key references curated for ${escapeHtml(gene.symbol)} yet.</p>`;
    return;
  }
  let papers;
  try { papers = await fetchCuratedPapers(gene); }
  catch { papers = pmids.map((pmid) => ({ pmid, title: `PMID ${pmid}`, journal: "", authors: "", date: "", sortDate: "" })); }
  if (state.activeGene !== gene || state.activeTab !== "Literature") return;
  litRegister({ el: container, headerHtml: "", papers, noun: "references", defaultShown: 10 });
}

document.addEventListener("change", (event) => {
  if (event.target.id === "lblast-program") syncLocalBlastDb();
});

document.addEventListener("submit", (event) => {
  if (event.target.id === "local-blast-form") {
    event.preventDefault();
    runLocalBlast(event.target);
    return;
  }
  if (event.target.id === "blast-form") {
    event.preventDefault();
    const f = event.target;
    const query = f.querySelector("#blast-query")?.value.trim();
    const status = document.getElementById("blast-status");
    if (!query) {
      if (status) status.innerHTML = `<p class="notice" style="color:var(--red,#c0392b)">Please paste a sequence before running BLAST.</p>`;
      return;
    }
    const program = f.querySelector("#blast-program")?.value || "blastn";
    const database = f.querySelector("#blast-db")?.value || "nr";
    const organism = f.querySelector("#blast-organism")?.value || "";
    const blastForm = document.createElement("form");
    blastForm.method = "POST";
    blastForm.action = "https://blast.ncbi.nlm.nih.gov/blast/Blast.cgi";
    blastForm.target = "_blank";
    blastForm.style.display = "none";
    const params = {
      QUERY: query,
      PROGRAM: program,
      DATABASE: database,
      CMD: "Put",
      FORMAT_TYPE: "HTML",
      SHOW_OVERVIEW: "yes",
      ...(organism ? { EQ_MENU: organism } : {})
    };
    Object.entries(params).forEach(([k, v]) => {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = k;
      input.value = v;
      blastForm.appendChild(input);
    });
    document.body.appendChild(blastForm);
    blastForm.submit();
    document.body.removeChild(blastForm);
    if (status) status.innerHTML = `<p class="notice" style="color:green">BLAST submitted — results are opening on NCBI in a new tab.</p>`;
    return;
  }

  if (event.target.id === "annotation-form") {
    event.preventDefault();
    const form = event.target;
    const required = Array.from(form.querySelectorAll("[required]"));
    const missing = required.filter((el) => !el.value.trim());
    const status = document.querySelector("#annotation-form-status");
    if (missing.length) {
      missing[0].focus();
      if (status) status.innerHTML = `<p class="notice" style="color:var(--red,#c0392b)">Please fill in all required fields.</p>`;
      return;
    }
    const data = new FormData(form);
    const summary = [
      `Submitter: ${data.get("submitter_name")} <${data.get("submitter_email")}>`,
      `Publication: PMID:${data.get("pmid")}`,
      `Gene: ${data.get("gene")}`,
      `Annotation type: ${data.get("annotation_type")}`,
      data.get("go_id") ? `GO id: ${data.get("go_id")}` : null,
      `Term / finding: ${data.get("term")}`,
      `Evidence: ${data.get("evidence")}`,
      data.get("figure") ? `Figure / table: ${data.get("figure")}` : null,
      data.get("notes") ? `Notes: ${data.get("notes")}` : null
    ].filter(Boolean).join("\n");
    const file = data.get("annotation_file");
    const hasFile = file && file.size > 0;
    window.location.href = `mailto:matt.scaglione@duke.edu?subject=${encodeURIComponent("Gene annotation submission: " + data.get("gene"))}&body=${encodeURIComponent(summary + (hasFile ? "\n\n[File attached: " + file.name + " — please attach it manually to this email]" : ""))}`;
    if (status) status.innerHTML = `<p class="notice">Your email client should have opened. If not, send your annotation directly to <a href="mailto:matt.scaglione@duke.edu">matt.scaglione@duke.edu</a>.</p>`;
    return;
  }

  const uploadForms = { "upload-genome-form": "Genome submission", "upload-rnaseq-form": "RNAseq submission", "upload-proteomics-form": "Proteomics submission" };
  if (uploadForms[event.target.id]) {
    event.preventDefault();
    const f = event.target;
    const missing = Array.from(f.querySelectorAll("[required]")).filter((el) => !el.value.trim());
    const statusId = f.id.replace("-form", "-status");
    const status = document.querySelector(`#${statusId}`);
    if (missing.length) { missing[0].focus(); if (status) status.innerHTML = `<p class="notice" style="color:var(--red,#c0392b)">Please fill in all required fields.</p>`; return; }
    const d = new FormData(f);
    const lines = Array.from(d.entries()).map(([k, v]) => v ? `${k}: ${v}` : null).filter(Boolean);
    window.location.href = `mailto:matt.scaglione@duke.edu?subject=${encodeURIComponent(uploadForms[f.id] + ": " + (d.get("species") || ""))}&body=${encodeURIComponent(lines.join("\n"))}`;
    if (status) status.innerHTML = `<p class="notice">Your email client should have opened. A curator will follow up with data transfer instructions.</p>`;
    return;
  }

  if (event.target.id === "corrections-form") {
    event.preventDefault();
    const f = event.target;
    const missing = Array.from(f.querySelectorAll("[required]")).filter((el) => !el.value.trim());
    const status = document.querySelector("#corrections-form-status");
    if (missing.length) { missing[0].focus(); if (status) status.innerHTML = `<p class="notice" style="color:var(--red,#c0392b)">Please fill in all required fields.</p>`; return; }
    const d = new FormData(f);
    const body = [`Page: ${d.get("page")}`, `Error type: ${d.get("error_type")}`, `Description: ${d.get("description")}`, d.get("source") ? `Source: ${d.get("source")}` : null, `From: ${d.get("name")} <${d.get("email")}>`].filter(Boolean).join("\n");
    window.location.href = `mailto:matt.scaglione@duke.edu?subject=${encodeURIComponent("Correction report: " + d.get("page"))}&body=${encodeURIComponent(body)}`;
    if (status) status.innerHTML = `<p class="notice">Your email client should have opened. If not, email <a href="mailto:matt.scaglione@duke.edu">matt.scaglione@duke.edu</a> directly.</p>`;
    return;
  }

  if (event.target.id === "suggestions-form") {
    event.preventDefault();
    const f = event.target;
    const missing = Array.from(f.querySelectorAll("[required]")).filter((el) => !el.value.trim());
    const status = document.querySelector("#suggestions-form-status");
    if (missing.length) { missing[0].focus(); if (status) status.innerHTML = `<p class="notice" style="color:var(--red,#c0392b)">Please fill in all required fields.</p>`; return; }
    const d = new FormData(f);
    const body = [`Category: ${d.get("category")}`, `Title: ${d.get("title")}`, `Description: ${d.get("description")}`, d.get("priority") ? `Priority: ${d.get("priority")}` : null, `From: ${d.get("name")} <${d.get("email")}>`].filter(Boolean).join("\n");
    window.location.href = `mailto:matt.scaglione@duke.edu?subject=${encodeURIComponent("Suggestion: " + d.get("title"))}&body=${encodeURIComponent(body)}`;
    if (status) status.innerHTML = `<p class="notice">Your email client should have opened. If not, email <a href="mailto:matt.scaglione@duke.edu">matt.scaglione@duke.edu</a> directly.</p>`;
    return;
  }
});

const goCache = new Map();

const GO_ASPECT_LABEL = {
  "biological_process": "Biological Process",
  "molecular_function": "Molecular Function",
  "cellular_component": "Cellular Component",
  "P": "Biological Process",
  "F": "Molecular Function",
  "C": "Cellular Component"
};

async function fetchGOResults(gene) {
  if (goCache.has(gene.id)) return goCache.get(gene.id);
  if (!gene.uniprot) { goCache.set(gene.id, []); return []; }

  const response = await fetch(
    `https://www.ebi.ac.uk/QuickGO/services/annotation/search?geneProductId=UniProtKB:${gene.uniprot}&limit=100&includeFields=goName,name`,
    { headers: { Accept: "application/json" } }
  );
  if (!response.ok) throw new Error("QuickGO fetch failed");
  const data = await response.json();

  const seen = new Map();
  for (const ann of data.results || []) {
    const id = ann.goId;
    if (!seen.has(id)) {
      seen.set(id, {
        id,
        name: ann.goName || id,
        aspect: GO_ASPECT_LABEL[ann.goAspect] || ann.goAspect || "Unknown",
        evidence: ann.evidenceCode || ""
      });
    }
  }

  const results = Array.from(seen.values()).sort((a, b) => a.aspect.localeCompare(b.aspect) || a.name.localeCompare(b.name));
  goCache.set(gene.id, results);
  return results;
}

// Per-gene GO/literature annotations. Fetched one gene at a time from
// /api/gene-annotations?ddb= (a few KB) rather than pulling the whole 6.6 MB
// gene_annotations.json into the browser. The whole-file load survives only as
// a fallback if the per-gene endpoint is unavailable (e.g. an old server).
const geneAnnotCache = new Map();   // ddb -> rich annot object or null
let geneAnnotData = null;
async function ensureGeneAnnotations() {            // whole-file fallback only
  if (geneAnnotData) return geneAnnotData;
  const res = await fetch("/assets/gene_annotations.json");
  if (!res.ok) throw new Error("gene annotations unavailable");
  geneAnnotData = await res.json();
  return geneAnnotData;
}
async function fetchGeneAnnot(ddb) {
  if (!ddb) return null;
  if (geneAnnotCache.has(ddb)) return geneAnnotCache.get(ddb);
  let annot = null;
  try {
    const res = await fetch(`/api/gene-annotations?ddb=${encodeURIComponent(ddb)}`);
    if (res.ok) {
      const data = await res.json();
      annot = data && Object.keys(data).length ? data : null;
    } else {
      annot = (await ensureGeneAnnotations())[ddb] || null;
    }
  } catch {
    try { annot = (await ensureGeneAnnotations())[ddb] || null; } catch { annot = null; }
  }
  geneAnnotCache.set(ddb, annot);
  return annot;
}
// Per-gene dictyBase enrichment (literature, curation, domains, orthologs,
// myristoylation, phospho, MW, alt transcripts) from /api/gene-extras.
const geneExtrasCache = new Map();   // ddb -> extras object or null
async function fetchGeneExtras(ddb) {
  if (!ddb || !/^DDB_G\d+$/.test(ddb)) return null;
  if (geneExtrasCache.has(ddb)) return geneExtrasCache.get(ddb);
  let extras = null;
  try {
    const res = await fetch(`/api/gene-extras?ddb=${encodeURIComponent(ddb)}`);
    if (res.ok) {
      const d = await res.json();
      extras = d && Object.keys(d).some((k) => k !== "domains" || (d.domains && d.domains.length)) ? d : null;
    }
  } catch { extras = null; }
  geneExtrasCache.set(ddb, extras);
  return extras;
}

const SUB = "font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)";

let goslimTermsData = null;
async function ensureGoslimTerms() {
  if (goslimTermsData) return goslimTermsData;
  try { goslimTermsData = await fetch("/assets/goslim_terms.json").then((r) => r.json()); }
  catch { goslimTermsData = {}; }
  return goslimTermsData;
}
// Top-level GO roots carry no information as a "summary" — drop them.
const GOSLIM_ROOTS = new Set(["biological_process", "cellular_component", "molecular_function"]);

// Populate whichever dictyBase-enrichment placeholders are on the active tab
// (literature, orthologs, PTMs, curation status, alt transcripts). Cached, so
// calling it from several tab loaders costs one fetch.
async function loadGeneExtras(gene) {
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  const x = await fetchGeneExtras(ddb);
  // Compare by DDB_G, not object identity: corpus enrichment swaps the gene
  // object for a fresh one with the same id while this fetch is in flight.
  const active = (state.activeGene?.veupath || state.activeGene?.ddb || "").toUpperCase();
  if (!x || active !== ddb) return;

  const lit = document.querySelector("[data-dicty-lit]");
  if (lit) {
    const pmids = (x.pmids || []).map(String);
    if (!pmids.length) {
      lit.innerHTML = `<p class="notice muted">No papers linked to this gene at dictyBase yet.</p>`;
    } else {
      // Full references (title, authors, journal) like the key-references list,
      // with a "Show all N" toggle. Falls back to bare PMID links if PubMed is
      // unreachable; both go through litRegister so the filter and toggle work.
      let papers;
      try { papers = await fetchPmidPapers(pmids.slice(0, 200)); }
      catch { papers = pmids.map((pmid) => ({ pmid, title: `PMID ${pmid}`, journal: "", authors: "", date: "", sortDate: "" })); }
      if ((state.activeGene?.veupath || state.activeGene?.ddb || "").toUpperCase() === ddb) {
        litRegister({ el: lit, headerHtml: "", papers, noun: "papers", defaultShown: 10 });
      }
    }
  }

  const orth = document.querySelector("[data-dicty-orthologs]");
  if (orth) orth.innerHTML = (x.orthologs && Object.keys(x.orthologs).length)
    ? `<h3>dictyBase orthologs <span style="${SUB}">— OrthoMCL, InParanoid, and sequencing projects</span></h3>
        ${Object.entries(x.orthologs).map(([src, list]) => `<p style="font-size:.8125rem;margin:6px 0"><strong>${escapeHtml(src)}</strong> · ${list.map(escapeHtml).join(", ")}</p>`).join("")}`
    : "";

  const mods = document.querySelector("[data-dicty-mods]");
  if (mods) {
    const parts = [];
    if (x.myristoylation)
      parts.push(`<p style="font-size:.8125rem;margin:4px 0"><strong>N-terminal myristoylation</strong> · ${escapeHtml(x.myristoylation.reliability)} (NMT score ${escapeHtml(x.myristoylation.score)})</p>`);
    if (x.phospho)
      parts.push(`<p style="font-size:.8125rem;margin:4px 0"><strong>AX2 phosphoproteome</strong> · ${x.phospho.count} phosphopeptide${x.phospho.count === 1 ? "" : "s"} detected${x.phospho.peptides && x.phospho.peptides.length ? ` (e.g. ${x.phospho.peptides.slice(0, 3).map(escapeHtml).join(", ")})` : ""}</p>`);
    mods.innerHTML = parts.length
      ? `<h3>dictyBase protein modifications <span style="${SUB}">— myristoylation prediction · AX2 phosphoproteome (Charest &amp; Firtel)</span></h3>${parts.join("")}`
      : "";
  }

  const gs = document.querySelector("[data-dicty-goslim]");
  if (gs && x.goslim && x.goslim.length) {
    const names = await ensureGoslimTerms();
    if ((state.activeGene?.veupath || state.activeGene?.ddb || "").toUpperCase() === ddb) {
      const label = { P: "Biological process", F: "Molecular function", C: "Cellular component" };
      const byAspect = { P: [], F: [], C: [] };
      const seen = new Set();
      x.goslim.forEach(([g, a]) => {
        const nm = names[g];
        if (nm && !GOSLIM_ROOTS.has(nm) && !seen.has(a + nm)) { seen.add(a + nm); (byAspect[a] || (byAspect[a] = [])).push(nm); }
      });
      const aspects = ["P", "F", "C"].filter((a) => byAspect[a] && byAspect[a].length);
      gs.innerHTML = aspects.length
        ? `<h3>GO-slim summary <span style="${SUB}">— broad functional categories (dictyBase GO-slim)</span></h3>
           ${aspects.map((a) => `<p style="font-size:.8125rem;margin:4px 0"><strong>${label[a]}</strong> · ${byAspect[a].map(escapeHtml).join(", ")}</p>`).join("")}`
        : "";
    }
  } else if (gs) gs.innerHTML = "";

  const cur = document.querySelector("[data-dicty-curation]");
  if (cur) cur.innerHTML = x.curation
    ? `<p style="font-size:.72rem;color:var(--muted,#6b7280);margin:8px 0 0"><strong>Curation status</strong> · ${escapeHtml(x.curation)}</p>` : "";
  const tl = document.querySelector("[data-dicty-transcripts-label]");
  const tv = document.querySelector("[data-dicty-transcripts]");
  if (tl && tv) {
    const has = x.transcripts && x.transcripts.length;
    tl.hidden = tv.hidden = !has;
    if (has) tv.textContent = x.transcripts.join(", ");
  }

  // dictyBase DDB0 feature/model id(s): current model, with any historical ids on hover.
  const d0l = document.querySelector("[data-ddb0-label]");
  const d0v = document.querySelector("[data-ddb0]");
  if (d0l && d0v) {
    const rec = (await ensureDDB0())[ddb];
    const ids = (rec && rec.ids) || [];
    const cur = (rec && rec.current) || ids[0] || "";
    d0l.hidden = d0v.hidden = !cur;
    if (cur) {
      const others = ids.filter((i) => i !== cur);
      d0v.innerHTML = escapeHtml(cur)
        + (others.length ? ` <span class="muted" style="font-weight:400" title="Previous/related feature ids: ${escapeHtml(others.join(", "))}">+${others.length} more</span>` : "");
    }
  }
}

let ddb0Data = null;
async function ensureDDB0() {
  if (ddb0Data) return ddb0Data;
  try { const r = await fetch("/assets/ddb0_ids.json"); ddb0Data = r.ok ? await r.json() : {}; }
  catch { ddb0Data = {}; }
  return ddb0Data;
}

// Genome tab: on-demand 5' flanking (promoter) sequence retrieval.
async function loadPromoter(gene) {
  const block = document.querySelector("[data-promoter-block]");
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  if (!block || !/^DDB_G\d+$/.test(ddb)) return;
  block.hidden = false;
  const btn = block.querySelector("[data-promoter-btn]");
  const out = block.querySelector("[data-promoter-out]");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    btn.textContent = "Retrieving…";
    let d;
    try { d = await fetch(`/api/promoter?ddb=${encodeURIComponent(ddb)}`).then((r) => r.json()); }
    catch {
      out.innerHTML = `<p class="notice">Could not retrieve the promoter sequence.</p>`;
      btn.disabled = false; btn.textContent = "Retrieve 5' flanking sequence";
      return;
    }
    if (!d.sequence) {
      out.innerHTML = `<p class="notice muted">No promoter sequence on file for ${escapeHtml(gene.symbol)}.</p>`;
      btn.style.display = "none";
      return;
    }
    const fasta = `>${gene.symbol}_promoter ${ddb} ${d.length}bp\n${d.sequence.replace(/(.{60})/g, "$1\n")}`;
    out.innerHTML = `<p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">${d.length.toLocaleString()} bp of 5' flanking sequence, up to the neighbouring gene (dictyBase, 2006).</p>
      <textarea readonly style="width:100%;height:160px;font-family:monospace;font-size:.72rem" onclick="this.select()">${escapeHtml(fasta)}</textarea>`;
    btn.style.display = "none";
  }, { once: true });
}

// Genome tab: restriction sites across the gene and its flanks. Reproduces the
// legacy "restriction sites around a gene" view — fetch the genomic DNA (with a
// chosen flank on each side) and scan it with the shared /api/restriction tool.
async function loadGeneRestriction(gene) {
  const block = document.querySelector("[data-restriction-block]");
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  if (!block || !/^DDB_G\d+$/.test(ddb)) return;
  block.hidden = false;
  const btn = block.querySelector("[data-re-gene-btn]");
  const flankSel = block.querySelector("[data-re-flank]");
  const out = block.querySelector("[data-re-gene-out]");
  btn.addEventListener("click", async () => {
    const flank = flankSel.value || "0";
    btn.disabled = true; btn.textContent = "Scanning…";
    out.innerHTML = `<p class="notice muted">Retrieving genomic sequence and scanning…</p>`;
    try {
      const fasta = await fetch(`/api/sequence?ddb=${encodeURIComponent(ddb)}&type=genomic&flank=${encodeURIComponent(flank)}&symbol=${encodeURIComponent(gene.symbol)}`).then((r) => r.text());
      if (!fasta.startsWith(">")) throw new Error("no sequence");
      const seq = fasta.replace(/^>[^\n]*\n/, "").replace(/\s+/g, "");
      if (!seq) throw new Error("empty");
      const r = await fetch("/api/restriction", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ seq }) }).then((res) => res.json());
      if (state.activeGene !== gene || state.activeTab !== "Genome") return;
      if (r.error || !Array.isArray(r.enzymes)) { out.innerHTML = `<p class="notice">${escapeHtml(r.error || "Could not scan the sequence.")}</p>`; return; }
      const cutters = r.enzymes.filter((e) => e.count > 0).sort((a, b) => a.count - b.count);
      const noncut = r.enzymes.filter((e) => e.count === 0).map((e) => e.enzyme);
      const flankLabel = flank === "0" ? "gene only" : `± ${Number(flank).toLocaleString()} bp flanks`;
      const td = "padding:5px 10px;border-bottom:1px solid var(--line,#eef2f3);font-size:.8125rem;vertical-align:top";
      out.innerHTML = `
        <p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:0 0 6px">${r.length.toLocaleString()} bp scanned (${flankLabel}) · ${cutters.length} enzyme${cutters.length === 1 ? "" : "s"} cut · ${noncut.length} don't. Positions are 1-based within the scanned window.</p>
        ${cutters.length ? `<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%">
          <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)"><th style="${td}">Enzyme</th><th style="${td}">Site</th><th style="${td}">Cuts</th><th style="${td}">Positions</th></tr></thead>
          <tbody>${cutters.map((e) => `<tr>
            <td style="${td}"><strong>${escapeHtml(e.enzyme)}</strong></td>
            <td style="${td};font-family:ui-monospace,Menlo,monospace">${escapeHtml(e.site)}</td>
            <td style="${td}">${e.count}</td>
            <td style="${td};font-family:ui-monospace,Menlo,monospace">${e.positions.join(", ")}</td></tr>`).join("")}</tbody></table></div>
          ${noncut.length ? `<p style="font-size:.75rem;color:var(--muted,#9ca3af);margin:8px 0 0"><strong>Do not cut in this window:</strong> ${escapeHtml(noncut.join(", "))}</p>` : ""}`
        : `<p class="notice muted">None of the listed enzymes cut this window.</p>`}`;
    } catch {
      if (state.activeGene === gene && state.activeTab === "Genome") out.innerHTML = `<p class="notice">Could not retrieve or scan the genomic sequence for ${escapeHtml(gene.symbol)}.</p>`;
    } finally {
      btn.disabled = false; btn.textContent = "Map restriction sites →";
    }
  });
}

// Flatten one gene's rich annotation into the GO rows the GO tab renders:
// [GO id, aspect, evidence, pmid, source].
function goRowsFromAnnot(g) {
  const rows = [];
  if (!g || !g.go) return rows;
  for (const aspect of ["F", "P", "C"]) {
    for (const e of (g.go[aspect] || [])) {
      const ref = e[3] || "";
      const pmid = ref.startsWith("PMID:") ? ref.slice(5) : "";
      rows.push([e[0], aspect, e[1], pmid, e[5] || ""]);
    }
  }
  return rows;
}

async function resolveGONames(goIds) {
  const out = {};
  if (!goIds.length) return out;
  try {
    const res = await fetch(`https://www.ebi.ac.uk/QuickGO/services/ontology/go/terms/${goIds.join(",")}`, { headers: { Accept: "application/json" } });
    if (res.ok) {
      const data = await res.json();
      for (const t of data.results || []) if (t.id && t.name) out[t.id] = t.name;
    }
  } catch { /* names fall back to GO IDs */ }
  return out;
}

// --- inferred function summaries (for genes with no real curated prose) ---
// A one-line "what does this protein do?" synthesized from Gene Ontology, built
// by scripts/build_function_summaries.py. Present ONLY for genes that lack a real
// curated dictyBase description, so its mere presence marks a gene as un-curated.
let functionSummaries = null;
async function ensureFunctionSummaries() {
  if (functionSummaries) return functionSummaries;
  try {
    const res = await fetch("/assets/function_summaries.json");
    functionSummaries = res.ok ? await res.json() : {};
  } catch { functionSummaries = {}; }
  return functionSummaries;
}

// --- AI-curation layer (machine-generated; always badged "AI") ---
let aiCurationData = null;
async function ensureAICuration() {
  if (aiCurationData) return aiCurationData;
  try {
    const res = await fetch("/assets/ai_curation.json");
    aiCurationData = res.ok ? await res.json() : {};
  } catch { aiCurationData = {}; }
  return aiCurationData;
}
function aiCurationFor(gene) {
  if (!aiCurationData || !gene) return null;
  return aiCurationData[(gene.symbol || "").toLowerCase()] || null;
}
// A validation-derived accuracy badge for the AI layer: how often the model's GO
// suggestions agree with independent curated GO (scripts/validate_ai_go.py). Tier
// aware — the hand-checked "gene-specific" tier scores higher than "family-level".
function aiAccuracyBadge() {
  const v = aiCurationData && aiCurationData._meta && aiCurationData._meta.validation;
  if (!v) return "";
  const t = v.tiers || {};
  const gs = (t["gene-specific"] || {}).same_lineage_pct;
  const fam = (t["family-level"] || {}).same_lineage_pct;
  const tip = `Overall performance of the AI model, not a score for this particular annotation. Across ${v.n_genes} genes, ${v.same_lineage_pct}% of the model's GO suggestions were identical to, or a direct parent or child of, a curated GO term on the same gene (${v.exact_pct}% identical). By confidence tier: gene-specific ${gs}%, family-level ${fam}%. Reproducible via ${v.method}. Every entry in this layer is an unreviewed suggestion.`;
  return `<span class="ai-accuracy" title="${escapeHtml(tip)}">Model accuracy overall: ${v.same_lineage_pct}% match curated GO</span>`;
}

// --- dictyBase legacy gene-product descriptions (imported fallback; always badged) ---
let legacyDescData = null;
async function ensureLegacyDescriptions() {
  if (legacyDescData) return legacyDescData;
  try {
    const res = await fetch("/assets/legacy_descriptions.json");
    legacyDescData = res.ok ? await res.json() : {};
  } catch { legacyDescData = {}; }
  return legacyDescData;
}
// A bare curator stamp ("Basic annotations have been added…"), not real content.
function isCuratorNote(s) {
  const t = (s || "").trim().toLowerCase();
  if (!t) return true;
  if (t.startsWith("gene has been")) return true;
  return ["basic annotations have been added", "comprehensively annotated",
          "annotations have been added", "gene model has been"].some((p) => t.includes(p));
}

// Human ortholog + disease (assets/ortholog_disease.json, keyed by DDB_G id).
let orthologDiseaseData = null;
async function ensureOrthologDisease() {
  if (orthologDiseaseData) return orthologDiseaseData;
  try {
    const res = await fetch("/assets/ortholog_disease.json");
    orthologDiseaseData = res.ok ? await res.json() : {};
  } catch { orthologDiseaseData = {}; }
  return orthologDiseaseData;
}
function diseaseHref(id) {
  const [src, num] = id.split(":");
  if (src === "OMIM") return `https://omim.org/entry/${num}`;
  // Orphanet's own site sits behind an aggressive Cloudflare bot-check that loops
  // "verifying you are human", so link the disease via EBI's OLS4 (ORDO ontology)
  // instead — reliable, and it surfaces the term plus all its cross-references.
  if (src === "ORPHA") return `https://www.ebi.ac.uk/ols4/ontologies/ordo/classes/${encodeURIComponent(encodeURIComponent("http://www.orpha.net/ORDO/Orphanet_" + num))}`;
  if (src === "DECIPHER") return `https://www.deciphergenomics.org/syndrome/${num}`;
  return "";
}
// Compact badge showing which method(s) predict an ortholog. Supported by both
// OMA and InParanoid = high confidence; a single method reads as weaker.
function orthoSourceTag(sources) {
  const s = sources || [];
  if (!s.length) return "";
  const both = s.length > 1;
  const title = both
    ? "Predicted by both OMA and InParanoid — high confidence"
    : `Predicted by ${s[0]} only`;
  return `<span class="ortho-src${both ? " ortho-src-both" : ""}" title="${escapeHtml(title)}">${escapeHtml(s.join(" + "))}</span>`;
}

async function loadHumanDisease(gene) {
  const el = document.querySelector("[data-human-disease]");
  if (!el) return;
  try { await ensureOrthologDisease(); } catch { return; }
  if (state.activeGene !== gene || state.activeTab !== "Orthologs") return;
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  const entry = ddb && orthologDiseaseData[ddb];
  const orthologs = entry && entry.orthologs || [];
  if (!orthologs.length) { el.innerHTML = ""; return; }
  const withDisease = orthologs.filter((o) => o.diseases && o.diseases.length);
  el.innerHTML = `
    <div class="data-block">
      <h3>Human ortholog${orthologs.length > 1 ? "s" : ""} &amp; disease
        <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— OMA · InParanoid · HPO</span></h3>
      <div class="ortholog-cards">
        ${orthologs.map((o) => {
          const diseases = o.diseases || [];
          const rows = diseases.map((d) => {
            const href = diseaseHref(d.id);
            const name = escapeHtml(d.name || d.id);
            const nameHtml = href ? `<a class="text-link" href="${href}" target="_blank" rel="noopener">${name}</a>` : name;
            // only show the id separately when a real name is the label
            const idHtml = d.name ? `<span class="disease-id">${escapeHtml(d.id)}</span>` : "";
            return `<li class="disease-row"><span class="disease-dot" aria-hidden="true"></span><span class="disease-name">${nameHtml}${idHtml}</span></li>`;
          }).join("");
          return `<div class="ortholog-card">
            <div class="ortholog-head">
              <a class="ortholog-symbol" href="https://www.uniprot.org/uniprotkb?query=${encodeURIComponent(o.human_uniprot)}" target="_blank" rel="noopener">${escapeHtml(o.human_symbol)}</a>
              ${o.relationship ? `<span class="ortholog-rel">${escapeHtml(o.relationship)}</span>` : ""}
              ${orthoSourceTag(o.sources)}
              <span class="ortholog-count">${diseases.length ? diseases.length + " disease" + (diseases.length === 1 ? "" : "s") : "no disease link"}</span>
            </div>
            ${rows ? `<ul class="disease-list">${rows}</ul>` : ""}
          </div>`;
        }).join("")}
      </div>
      <p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:12px">
        Orthologs from OMA and InParanoid (each ortholog tagged with its method); disease associations from the Human Phenotype Ontology (OMIM / Orphanet / DECIPHER).
        ${withDisease.length ? "" : "No curated disease associations for this ortholog."}
        Computational predictions — confirm against primary sources.</p>
    </div>`;
}

// Three curation layers + the automated/electronic bucket. Each annotation is
// tagged by assigned_by; the user can show/hide whole layers (persisted).
const CURATION_LAYERS = [
  { key: "dicty", label: "dictyBase", cls: "src-dicty" },
  { key: "community", label: "Community", cls: "src-curated" },
  { key: "ai", label: "AI", cls: "src-ai" },
  { key: "auto", label: "Automated", cls: "src-auto" },
];
function curationLayerOf(by) {
  if (by === "dictyBase") return "dicty";
  if (by === "curated-here") return "community";
  if (by === "AI") return "ai";
  return "auto";
}
let curationLayerState = null;
function getCurationLayers() {
  if (!curationLayerState) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("dictybase:curationLayers") || "{}"); } catch {}
    curationLayerState = {};
    for (const l of CURATION_LAYERS) curationLayerState[l.key] = saved[l.key] !== false;
  }
  return curationLayerState;
}
function toggleCurationLayer(key) {
  const st = getCurationLayers();
  st[key] = !st[key];
  try { localStorage.setItem("dictybase:curationLayers", JSON.stringify(st)); } catch {}
}
function curationBadge(by) {
  const def = CURATION_LAYERS.find((l) => l.key === curationLayerOf(by));
  const text = by === "curated-here" ? "curated here" : (by === "AI" ? "AI" : by);
  return ` <span class="src-badge ${def.cls}">${escapeHtml(text)}</span>`;
}

async function loadGOResults(gene) {
  const container = document.querySelector("[data-go-results]");
  if (!container) return;
  const ddb = gene.veupath || gene.ddb || "";
  try {
    // Prefer dictyBase curated GO annotations from the GAF
    let curated = null;
    if (ddb) {
      try { curated = goRowsFromAnnot(await fetchGeneAnnot(ddb)); } catch { /* fall through */ }
    }
    // Merge the dictyBase / automated / community rows with the AI layer, then
    // render with a per-layer filter toggle.
    let aiEntry = null;
    try { await ensureAICuration(); aiEntry = aiCurationFor(gene); } catch { /* AI layer optional */ }
    const aiRows = ((aiEntry && aiEntry.go) || []).map(([id, aspect, name]) => [id, aspect, "", "", "AI", name]);
    const allRows = (curated || []).concat(aiRows);
    if (allRows.length) {
      await renderGOTab(container, gene, allRows);
      return;
    }

    // Fallback: live QuickGO/UniProt lookup
    const terms = await fetchGOResults(gene);
    if (state.activeGene !== gene || state.activeTab !== "GO") return;
    if (!terms.length) {
      container.innerHTML = `<p class="notice">No GO annotations found for ${escapeHtml(gene.symbol)}.</p>`;
      return;
    }
    const byAspect = {};
    for (const term of terms) {
      (byAspect[term.aspect] = byAspect[term.aspect] || []).push(term);
    }
    container.innerHTML = Object.entries(byAspect).map(([aspect, items]) => `
      <div style="margin-bottom:20px">
        <h4 style="margin:0 0 8px;font-size:0.875rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted,#6b7280)">${escapeHtml(aspect)}</h4>
        <ul class="list">
          ${items.map((t) => `
            <li>
              <strong><a href="/go/${escapeHtml(t.id)}">${escapeHtml(t.name)}</a></strong>
              <span>${escapeHtml(t.id)}${t.evidence ? " · " + escapeHtml(t.evidence) : ""}</span>
            </li>
          `).join("")}
        </ul>
      </div>
    `).join("") + `<p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:4px">Source: QuickGO / UniProt (no dictyBase curated GO for this gene).</p>`;
  } catch (error) {
    container.innerHTML = `<p class="notice">GO annotations could not be loaded right now.</p>`;
  }
}


let goRenderCtx = null;
let goSearch = "";
let goExpanded = false;
async function renderGOTab(container, gene, allRows) {
  const ids = [...new Set(allRows.filter((r) => !r[5]).map((r) => r[0]))];
  const names = await resolveGONames(ids);
  for (const r of allRows) if (r[5] && !names[r[0]]) names[r[0]] = r[5]; // AI rows carry their own name
  if (state.activeGene !== gene || state.activeTab !== "GO") return;
  goRenderCtx = { container, gene, allRows, names };
  goSearch = "";
  goExpanded = false;
  paintGOTab();
}

function paintGOTab() {
  if (!goRenderCtx) return;
  const { container, allRows } = goRenderCtx;
  const layers = getCurationLayers();
  const counts = { dicty: 0, community: 0, ai: 0, auto: 0 };
  for (const r of allRows) counts[curationLayerOf(r[4])]++;

  const pills = `<div class="layer-toggle" aria-label="Curation layers">${CURATION_LAYERS
    .filter((l) => counts[l.key] > 0)
    .map((l) => `<button type="button" class="layer-pill ${l.cls} ${layers[l.key] ? "on" : "off"}" data-layer="${l.key}" aria-pressed="${layers[l.key]}">${escapeHtml(l.label)} <span class="layer-count">${counts[l.key]}</span></button>`)
    .join("")}</div>`;

  const aiVal = aiCurationData && aiCurationData._meta && aiCurationData._meta.validation;
  const aiAccNote = (counts.ai > 0 && aiVal)
    ? ` In independent validation, ${aiVal.same_lineage_pct}% of the model's GO suggestions matched or were a direct parent or child of a curated GO term (${aiVal.exact_pct}% identical; <a class="text-link" href="https://github.com/kmscaglione/dictyatduke/blob/master/scripts/validate_ai_go.py" target="_blank" rel="noopener">how this is measured</a>).`
    : "";
  const legend = `<p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:8px">Three curation layers — <span class="src-badge src-dicty">dictyBase</span> (official), <span class="src-badge src-curated">curated here</span> (community-submitted), and <span class="src-badge src-ai">AI</span> (machine-generated, unreviewed) — plus <span class="src-badge src-auto">automated</span> electronic inference (UniProt/InterPro/GO_Central). Toggle a layer to show or hide it.${aiAccNote} <a class="text-link" href="http://geneontology.org/docs/guide-go-evidence-codes/" target="_blank" rel="noopener">Evidence codes</a>.</p>`;

  container.innerHTML = `
    ${pills}
    <input type="search" class="go-search" placeholder="Filter GO terms by name or id…" aria-label="Filter GO terms" value="${escapeHtml(goSearch)}">
    <div class="go-body"></div>
    ${legend}`;

  const searchEl = container.querySelector(".go-search");
  const bodyEl = container.querySelector(".go-body");
  searchEl.addEventListener("input", () => { goSearch = searchEl.value; paintGOBody(); });
  bodyEl.addEventListener("click", (e) => {
    if (e.target.closest("[data-go-expand]")) { goExpanded = true; paintGOBody(); }
    else if (e.target.closest("[data-go-collapse]")) { goExpanded = false; paintGOBody(); }
  });
  paintGOBody();
}

function paintGOBody() {
  if (!goRenderCtx) return;
  const { container, allRows, names } = goRenderCtx;
  const bodyEl = container.querySelector(".go-body");
  if (!bodyEl) return;
  const layers = getCurationLayers();
  const q = goSearch.trim().toLowerCase();
  const visible = allRows.filter((r) => layers[curationLayerOf(r[4])]);

  const aspects = { F: new Map(), P: new Map(), C: new Map() };
  for (const r of visible) {
    const [go, aspect, ev, pmid, by] = r;
    if (q && !(String(names[go] || go).toLowerCase().includes(q) || String(go).toLowerCase().includes(q))) continue;
    const m = aspects[aspect] || (aspects[aspect] = new Map());
    if (!m.has(go)) m.set(go, []);
    m.get(go).push({ ev, pmid, by });
  }

  const CAP = 8;
  const aspectList = ["F", "P", "C"].filter((a) => aspects[a] && aspects[a].size);
  const total = aspectList.reduce((n, a) => n + aspects[a].size, 0);
  const anyOver = aspectList.some((a) => aspects[a].size > CAP);
  const collapse = !q && !goExpanded;

  const sections = aspectList.map((a) => {
    let entries = [...aspects[a].entries()];
    if (collapse && entries.length > CAP) entries = entries.slice(0, CAP);
    return `
    <div style="margin-bottom:20px">
      <h4 style="margin:0 0 8px;font-size:0.875rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted,#6b7280)">${escapeHtml(GO_ASPECT_LABEL[a])} <span style="font-weight:500">(${aspects[a].size})</span></h4>
      <ul class="list">
        ${entries.map(([go, evs]) => {
          const refs = [...new Set(evs.map((e) => `${e.ev ? escapeHtml(e.ev) : ""}${e.pmid ? ` <a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/${escapeHtml(e.pmid)}/" target="_blank" rel="noopener">PMID ${escapeHtml(e.pmid)}</a>` : ""}${e.by ? curationBadge(e.by) : ""}`.trim()))];
          return `<li>
            <strong><a class="go-search-link" data-go-ref="${escapeHtml(go)}" href="/go/${escapeHtml(go)}">${escapeHtml(names[go] || go)}</a></strong>
            <span>${escapeHtml(go)}${refs.length ? " · " + refs.join(", ") : ""}</span>
          </li>`;
        }).join("")}
      </ul>
    </div>`;
  }).join("");

  let out;
  if (!total) {
    out = q
      ? `<p class="notice muted">No GO terms match “${escapeHtml(goSearch.trim())}”.</p>`
      : `<p class="notice muted">All curation layers are hidden — re-enable one above.</p>`;
  } else {
    out = sections;
    if (collapse && anyOver) out += `<button type="button" class="oma-toggle" data-go-expand>Show all ${total} GO terms ▾</button>`;
    else if (!q && goExpanded && anyOver) out += `<button type="button" class="oma-toggle" data-go-collapse>Show less ▴</button>`;
  }
  bodyEl.innerHTML = out;
}

// --- GO term browsing: genes annotated to a GO term ---
function openGOTerm(goid, updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", `/go/${encodeURIComponent(goid)}`);
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Gene Ontology</p>
          <h2 id="go-term-name">${escapeHtml(goid)}</h2>
          <p id="go-term-def" style="color:var(--muted,#6b7280);line-height:1.55">Loading term…</p>
        </div>
      </header>
      <div class="record-body">
        <div data-go-term-genes><p class="notice muted">Loading annotated genes…</p></div>
      </div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  loadGOTerm(goid);
}

async function loadGOTerm(goid) {
  const nameEl = document.getElementById("go-term-name");
  const defEl = document.getElementById("go-term-def");
  const genesEl = document.querySelector("[data-go-term-genes]");
  try {
    const r = await fetch(`https://www.ebi.ac.uk/QuickGO/services/ontology/go/terms/${encodeURIComponent(goid)}`, { headers: { Accept: "application/json" } });
    if (r.ok) {
      const t = (await r.json()).results?.[0];
      if (t && nameEl) {
        nameEl.innerHTML = `${escapeHtml(t.name || goid)} <span style="font-size:0.5em;font-weight:500;color:var(--muted,#6b7280)">${escapeHtml(goid)} · ${escapeHtml(GO_ASPECT_LABEL[t.aspect] || t.aspect || "")}</span>`;
        if (defEl) defEl.innerHTML = `${escapeHtml(t.definition?.text || "")} <a class="text-link" href="https://www.ebi.ac.uk/QuickGO/term/${encodeURIComponent(goid)}" target="_blank" rel="noopener">View on QuickGO ↗</a>`;
      }
    }
  } catch { /* term header stays as the GO id */ }
  try {
    const res = await fetch(`/api/go/${encodeURIComponent(goid)}`);
    const data = await res.json();
    if (!genesEl) return;
    if (!data.genes || !data.genes.length) {
      genesEl.innerHTML = `<p class="notice">No <em>D. discoideum</em> genes are annotated to ${escapeHtml(goid)}.</p>`;
      return;
    }
    const byGene = new Map();
    for (const g of data.genes) {
      if (!byGene.has(g.ddb)) byGene.set(g.ddb, { symbol: g.symbol, ddb: g.ddb, evs: new Set() });
      byGene.get(g.ddb).evs.add(g.evidence);
    }
    const genes = [...byGene.values()].sort((a, b) => a.symbol.localeCompare(b.symbol));
    genesEl.innerHTML = `
      <div class="data-block">
        <h3>${genes.length} <em>D. discoideum</em> gene${genes.length === 1 ? "" : "s"} annotated to this term</h3>
        <div class="technique-links">
          ${genes.map((g) => `<a class="technique-link curated-xref" data-ddb-ref="${escapeHtml(g.ddb)}" href="/gene/${encodeURIComponent(g.symbol)}"><span>${escapeHtml(g.symbol)}</span><small>${escapeHtml([...g.evs].join(", "))}</small></a>`).join("")}
        </div>
      </div>`;
  } catch {
    if (genesEl) genesEl.innerHTML = `<p class="notice">Could not load annotated genes.</p>`;
  }
}

// --- Strain pages ---
function openStrain(sid, updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", `/strain/${encodeURIComponent(sid)}`);
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Mutant strain</p>
          <h2>${escapeHtml(sid)}</h2>
          <p id="strain-gene" style="color:var(--muted,#6b7280)">Loading…</p>
        </div>
      </header>
      <div class="record-body">
        <div data-strain-phenos><p class="notice muted">Loading phenotypes…</p></div>
      </div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  loadStrain(sid);
}

// A strain publication is stored as a DOI ("10.1083/..."), a full doi.org URL, or
// a bare id; render whatever we have as a link where possible.
function strainPubLink(p) {
  const s = String(p || "").trim();
  if (!s) return "";
  const url = s.startsWith("http") ? s : (/^10\.\d/.test(s) ? `https://doi.org/${s}` : "");
  const label = s.replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
  return url
    ? `<a class="text-link" href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(label)}</a>`
    : escapeHtml(s);
}

// The Stock Center strain record: descriptor, systematic name, synonyms, genotype,
// genetic modification, mutagenesis method, characteristics, depositor, parent, and
// references (preserved from dictyBase in strain_metadata.json).
function strainDetailBlock(m, sid) {
  if (!m) return "";
  const rows = [];
  const row = (k, v) => { if (v) rows.push(`<div style="display:flex;gap:10px;margin:3px 0"><span style="min-width:148px;color:var(--muted,#6b7280);font-size:.8125rem">${k}</span><span style="font-size:.8125rem">${v}</span></div>`); };
  if (m.label) row("Strain descriptor", escapeHtml(m.label));
  if (m.systematic_name && m.systematic_name !== sid && !/^DBS\d+$/.test(m.systematic_name)) row("Systematic name", escapeHtml(m.systematic_name));
  if (m.names && m.names.length) row("Also known as", m.names.map(escapeHtml).join(", "));
  if (m.genotypes && m.genotypes.length) row("Genotype", m.genotypes.map(escapeHtml).join("<br>"));
  if (m.genetic_modification) row("Genetic modification", escapeHtml(m.genetic_modification));
  if (m.mutagenesis_method) row("Mutagenesis method", escapeHtml(m.mutagenesis_method));
  if (m.characteristics && m.characteristics.length) row("Characteristics", m.characteristics.map(escapeHtml).join(", "));
  if (m.parent) row("Parent strain", `<a class="text-link" href="/strain/${encodeURIComponent(m.parent)}">${escapeHtml(m.parent)}</a>`);
  if (m.depositor) row("Depositor", escapeHtml(m.depositor));
  const refs = (m.publications || []).map(strainPubLink).filter(Boolean);
  if (refs.length) row("References", refs.join(" · "));
  const summary = m.summary ? `<p style="font-size:.875rem;margin:0 0 10px">${escapeHtml(m.summary)}</p>` : "";
  if (!rows.length && !summary) return "";
  const stock = m.in_stock === true ? ` <span class="stock-badge">In&nbsp;stock</span>`
    : (m.in_stock === false ? ` <span style="font-size:.72rem;color:var(--muted,#6b7280);font-weight:500">not currently stocked</span>` : "");
  return `<div class="data-block" style="margin-bottom:14px">
    <h3>Strain details${stock}</h3>
    ${summary}${rows.join("")}
    <p style="font-size:.72rem;color:var(--muted,#6b7280);margin:8px 0 0">${m.in_stock === false
      ? `Not currently stocked. <a class="text-link" href="/stock-center">Browse the Dicty Stock Center</a> for related strains.`
      : `<a class="text-link" href="/stock-center?q=${encodeURIComponent(sid)}">Order this strain from the Dicty Stock Center →</a>`}</p>
  </div>`;
}

async function loadStrain(sid) {
  const geneEl = document.getElementById("strain-gene");
  const phEl = document.querySelector("[data-strain-phenos]");
  try {
    const res = await fetch(`/api/strain/${encodeURIComponent(sid)}`);
    const data = await res.json();
    if (geneEl) {
      const genes = (data.genes && data.genes.length ? data.genes : (data.gene ? [data.gene] : []));
      geneEl.innerHTML = genes.length
        ? "Mutant of " + genes.map((g) =>
            `<a class="text-link curated-xref" data-ddb-ref="${escapeHtml(g.ddb)}" href="/gene/${encodeURIComponent(g.symbol || g.ddb)}">${escapeHtml(g.symbol || g.ddb)}</a>`
          ).join(", ") + (genes.length === 1 ? ` · ${escapeHtml(genes[0].ddb)}` : "")
        : "No associated gene in this dataset.";
    }
    if (!phEl) return;
    // The screen is keyed by V-strain label, not the DBS id used in the URL.
    await ensureScreen();
    const vLabel = (screenData && screenData.strains || []).find((s) => s.dbs_id === sid);
    const screenBlock = vLabel ? screenStrainBlock(vLabel.v_id) : "";
    // The screen carries gene links (via its legacy DDB ids) that the strain
    // record itself lacks. Fall back to those rather than showing "no gene".
    if (geneEl && !data.gene && vLabel && (vLabel.ddb_g || []).length) {
      geneEl.innerHTML = "Mutant of " + vLabel.ddb_g.map((g, i) => {
        const label = (vLabel.gene_names || [])[i] || g;
        return `<a class="text-link" href="/gene/${encodeURIComponent(g)}">${escapeHtml(label)}</a>`;
      }).join(", ") + ' <span class="legacy-badge">from screen</span>';
    }
    const detailBlock = strainDetailBlock(data.metadata, sid);
    const ph = data.phenotypes || [];
    if (!ph.length) {
      phEl.innerHTML = detailBlock + (screenBlock || (detailBlock ? "" : `<p class="notice">No phenotypes recorded for ${escapeHtml(sid)}.</p>`));
      initScreenVideos(phEl);
      return;
    }
    phEl.innerHTML = detailBlock + screenBlock + `
      <div class="data-block">
        <h3>${ph.length} phenotype${ph.length === 1 ? "" : "s"}</h3>
        <ul class="list">
          ${ph.map((p) => {
            const note = String(p.note || "").replace(/\s*\[strain ID:[^\]]*\]/gi, "").trim();
            const detail = [p.condition, note].filter(Boolean).map(escapeHtml).join(" · ");
            const ref = p.pmid ? `<a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/${escapeHtml(p.pmid)}/" target="_blank" rel="noopener">PMID ${escapeHtml(p.pmid)}</a>` : "";
            return `<li><strong>${escapeHtml(p.phenotype)}</strong><span>${[detail, ref].filter(Boolean).join(" · ") || "&nbsp;"}</span></li>`;
          }).join("")}
        </ul>
      </div>`;
    initScreenVideos(phEl);
  } catch {
    if (phEl) phEl.innerHTML = `<p class="notice">Could not load strain ${escapeHtml(sid)}.</p>`;
  }
}

// --- Sawai/Cox 2007 high-throughput developmental screen -------------------
// A time-lapse screen of ~2,257 REMI mutant clones, each scored across six
// developmental stages (Sawai et al., Genome Biol 2007; PMID 17659086). This is
// high-throughput screen data, not dictyBase expert curation, and is badged as
// such everywhere it appears.
const SCREEN_STAGES = ["growth", "wave", "aggregation", "mound", "slug", "culmination"];
const SCREEN_STAGE_LABEL = {
  growth: "Growth", wave: "cAMP waves", aggregation: "Aggregation",
  mound: "Mound", slug: "Slug", culmination: "Culmination",
};
let screenData = null;
async function ensureScreen() {
  if (screenData) return screenData;
  try {
    const res = await fetch("/assets/sawai2007.json");
    screenData = res.ok ? await res.json() : { strains: [], cluster_order: [], _meta: {} };
  } catch { screenData = { strains: [], cluster_order: [], _meta: {} }; }
  screenData._byV = Object.create(null);
  screenData._byGene = Object.create(null);
  for (const s of screenData.strains || []) {
    screenData._byV[s.v_id] = s;
    for (const g of s.ddb_g || []) (screenData._byGene[g] || (screenData._byGene[g] = [])).push(s);
  }
  return screenData;
}

// One cell per stage, shaded by severity. `title` carries the readable call so
// the barcode is not colour-only.
function screenBarcode(strain, small) {
  const cells = SCREEN_STAGES.map((st) => {
    const c = (strain.scores && strain.scores[st]) || {};
    const call = c.call || "none";
    return `<i data-call="${escapeHtml(call)}" title="${escapeHtml(SCREEN_STAGE_LABEL[st])}: ${escapeHtml(call)}"></i>`;
  }).join("");
  const summary = SCREEN_STAGES
    .map((st) => `${SCREEN_STAGE_LABEL[st]} ${(strain.scores[st] || {}).call || "not scored"}`)
    .join(", ");
  return `<span class="pbar${small ? " sm" : ""}" role="img" aria-label="${escapeHtml(summary)}">${cells}</span>`;
}

function screenLegend() {
  return `<div class="screen-legend">
    ${["normal", "slight", "aberrant", "abolished"].map((c) =>
      `<span><i data-call="${c}" style="background:${
        { normal: "#eef4f3", slight: "#9ecfc6", aberrant: "#3f9b8e", abolished: "#0a4f47" }[c]
      }"></i>${c}</span>`).join("")}
    <span style="margin-left:auto">Stage order: ${SCREEN_STAGES.map((s) => SCREEN_STAGE_LABEL[s]).join(" → ")}</span>
  </div>`;
}

function openScreen(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/screens/sawai-2007");
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">High-throughput screen</p>
          <h2>Developmental phenotype screen (Sawai <em>et al.</em>, 2007)</h2>
          <p style="color:var(--muted)">Time-lapse imaging of REMI mutant clones through development, scored across six stages.</p>
        </div>
      </header>
      <div class="record-body"><div data-screen-body></div></div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  renderScreen();
}

async function renderScreen() {
  const el = document.querySelector("[data-screen-body]");
  if (!el) return;
  const d = await ensureScreen();
  const meta = d._meta || {};
  const c = meta.counts || {};
  if (!(d.strains || []).length) {
    el.innerHTML = `<p class="notice">Screen data are not available in this build.</p>`;
    return;
  }
  el.innerHTML = `
    <p>${c.strains} mutant clones were filmed through development and scored across six stages.
    ${c.with_defect} show a defect in at least one stage, and ${c.with_gene_link} are linked to
    ${c.distinct_genes} genes in this build.
    <span class="legacy-badge">high-throughput screen</span></p>
    <p class="muted" style="font-size:.85rem">
      ${escapeHtml(meta.citation || "")}
      ${meta.pmid ? ` · <a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/${escapeHtml(meta.pmid)}/" target="_blank" rel="noopener">PMID ${escapeHtml(meta.pmid)}</a>` : ""}
      · Screen calls are kept separate from dictyBase curated phenotypes.
    </p>
    ${screenLegend()}
    <div class="screen-controls">
      <input type="search" id="screen-q" placeholder="Strain, gene symbol or DDB_G…" style="min-width:230px">
      <select id="screen-stage">
        <option value="">Any stage</option>
        ${SCREEN_STAGES.map((s) => `<option value="${s}">${SCREEN_STAGE_LABEL[s]}</option>`).join("")}
      </select>
      <select id="screen-sev">
        <option value="defect">Any defect</option>
        <option value="abolished">Abolished only</option>
        <option value="aberrant">Aberrant or worse</option>
        <option value="all">Include wild type</option>
      </select>
      <label style="font-size:.85rem;color:var(--muted);display:flex;align-items:center;gap:6px">
        <input type="checkbox" id="screen-genes"> linked to a gene
      </label>
      <span id="screen-count" class="muted" style="font-size:.85rem;margin-left:auto"></span>
      <button type="button" class="button" id="screen-tsv" style="padding:6px 12px;font-size:.85rem">Download table (TSV)</button>
      <button type="button" class="button" id="screen-cart" style="padding:6px 12px;font-size:.85rem">Add orderable to cart</button>
    </div>
    <div class="data-block">
      <h3>Clustered overview</h3>
      <p class="muted" style="font-size:.85rem">Rows in the paper's published cluster order, so strains
      with similar stage profiles sit together. Click a row to open the strain.</p>
      <div class="screen-heat">
        <div class="screen-stagehdr">${SCREEN_STAGES.map((s) => `<span>${SCREEN_STAGE_LABEL[s]}</span>`).join("")}</div>
        <div class="screen-heat-rows" id="screen-heat"></div>
      </div>
    </div>
    <div class="data-block">
      <h3>Strains</h3>
      <div style="overflow-x:auto">
        <table class="screen-table">
          <thead><tr>
            <th>Strain</th><th>Profile</th><th>Gene</th><th>Affected stages</th><th class="num">Runs</th><th>Order</th>
          </tr></thead>
          <tbody id="screen-rows"></tbody>
        </table>
      </div>
      <p id="screen-more" class="muted" style="font-size:.85rem;margin-top:10px"></p>
    </div>`;

  document.getElementById("screen-tsv").addEventListener("click", () => {
    const hits = screenLastHits || [];
    if (!hits.length) return;
    basketDownload(screenTsv(hits), "dicty-sawai2007-screen.tsv", "text/tab-separated-values");
  });
  document.getElementById("screen-cart").addEventListener("click", (ev) => {
    const hits = screenLastHits || [];
    // Already in the cart, plus anything we add during this pass, so a strain
    // shared by several screened clones is only added once.
    const seen = new Set(stockCart().map((i) => i.id));
    const fresh = [];
    for (const s of hits) {
      const info = screenOrderInfo(s);
      const candidates = [];
      if (info.own && info.ownId) candidates.push({ id: info.ownId, label: s.v_id });
      for (const a of info.alts) if (a.in_stock) candidates.push({ id: a.id, label: a.label || a.id });
      for (const c of candidates) {
        if (seen.has(c.id)) continue;
        seen.add(c.id);
        fresh.push(c);
      }
    }
    if (!fresh.length) { ev.target.textContent = "Nothing new to add"; return; }
    if (!confirm(`Add ${fresh.length} orderable strain${fresh.length === 1 ? "" : "s"} to your request cart?`)) return;
    const added = stockCartAdd(fresh.map((a) => ({ type: "strain", id: a.id, label: a.label })));
    ev.target.textContent = `✓ Added ${added}`;
    if (added < fresh.length) alert(`Added ${added} of ${fresh.length}. ${STOCK_CART_FULL_MSG}`);
  });

  const q = document.getElementById("screen-q");
  const stage = document.getElementById("screen-stage");
  const sev = document.getElementById("screen-sev");
  const onlyGenes = document.getElementById("screen-genes");
  const apply = () => screenApply(d);
  [q, stage, sev, onlyGenes].forEach((n) => {
    n.addEventListener("input", apply);
    n.addEventListener("change", apply);
  });
  apply();
}

function screenMatches(s, opts) {
  const { term, stage, sev, onlyGenes } = opts;
  if (onlyGenes && !(s.ddb_g || []).length) return false;
  if (term) {
    const hay = [s.v_id, s.dbs_id, ...(s.gene_names || []), ...(s.ddb_g || [])]
      .join(" ").toLowerCase();
    if (!hay.includes(term)) return false;
  }
  const stages = stage ? [stage] : SCREEN_STAGES;
  if (sev === "all") return true;
  return stages.some((st) => {
    const call = (s.scores[st] || {}).call;
    if (sev === "abolished") return call === "abolished";
    if (sev === "aberrant") return call === "aberrant" || call === "abolished";
    return call && call !== "normal";
  });
}

let screenLastHits = null;

function screenOrderCell(s) {
  const info = screenOrderInfo(s);
  const avail = info.alts.filter((a) => a.in_stock);
  const own = info.own && info.ownId;
  if (!own && !avail.length) return `<span class="muted">—</span>`;
  // Expand in place rather than linking away: ordering is the point of this
  // column, and a per-gene stock-center view does not exist to link to.
  const items = [];
  if (own) items.push({ id: info.ownId, label: s.v_id, tag: "this clone" });
  for (const a of avail.slice(0, 12)) items.push({ id: a.id, label: a.label || a.id, tag: a.coll });
  const more = avail.length - Math.min(avail.length, 12);
  const summary = own
    ? `in stock${avail.length ? ` +${avail.length}` : ""}`
    : `${avail.length} available`;
  return `<details class="screen-order"><summary>${escapeHtml(summary)}</summary>
    <ul class="screen-order-list">${items.map((it) =>
      `<li title="${escapeHtml(it.label)}"><a class="text-link" href="/strain/${encodeURIComponent(it.id)}">${escapeHtml(it.id)}</a>
         <span class="muted">${escapeHtml(it.tag)}</span>
         ${screenCartBtn(it.id, it.label)}</li>`).join("")}</ul>
    ${more > 0 ? `<p class="muted" style="font-size:.75rem;margin:4px 0 0">${more} more in the same gene</p>` : ""}
  </details>`;
}

const SCREEN_PAGE = 200;
function screenApply(d) {
  const opts = {
    term: (document.getElementById("screen-q").value || "").trim().toLowerCase(),
    stage: document.getElementById("screen-stage").value,
    sev: document.getElementById("screen-sev").value,
    onlyGenes: document.getElementById("screen-genes").checked,
  };
  const hits = (d.strains || []).filter((s) => screenMatches(s, opts));
  screenLastHits = hits;
  const hitSet = new Set(hits.map((s) => s.v_id));

  document.getElementById("screen-count").textContent =
    `${hits.length} of ${d.strains.length} strains`;

  // Heatmap follows the published cluster order, filtered to the current hits.
  const order = (d.cluster_order || []).filter((v) => hitSet.has(v));
  const heat = order.length ? order : hits.map((s) => s.v_id);
  document.getElementById("screen-heat").innerHTML = heat.slice(0, 600).map((v) => {
    const s = d._byV[v];
    if (!s) return "";
    const gene = (s.gene_names || [])[0] || "";
    return `<div class="screen-heat-row" data-v="${escapeHtml(v)}">
      <span class="hlabel">${escapeHtml(v)}</span>
      ${screenBarcode(s, true)}
      <span class="hgene">${escapeHtml(gene)}</span>
    </div>`;
  }).join("");
  document.querySelectorAll(".screen-heat-row").forEach((row) => {
    row.addEventListener("click", () => {
      const s = d._byV[row.getAttribute("data-v")];
      // Open in a new tab (like the screen's other result links) so returning
      // to the screen doesn't lose the current search and filters.
      if (s && s.dbs_id) window.open(`/strain/${encodeURIComponent(s.dbs_id)}`, "_blank", "noopener");
    });
  });

  document.getElementById("screen-rows").innerHTML = hits.slice(0, SCREEN_PAGE).map((s) => {
    const genes = (s.ddb_g || []).map((g, i) =>
      `<a class="text-link" href="/gene/${encodeURIComponent(g)}">${escapeHtml((s.gene_names || [])[i] || g)}</a>`
    ).join(", ");
    const strainLink = s.dbs_id
      ? `<a class="text-link" href="/strain/${encodeURIComponent(s.dbs_id)}">${escapeHtml(s.v_id)}</a>`
      : escapeHtml(s.v_id);
    const aff = (s.affected || []).map((a) => SCREEN_STAGE_LABEL[a]).join(", ") || "none";
    return `<tr>
      <td>${strainLink}</td>
      <td>${screenBarcode(s)}</td>
      <td>${genes || '<span class="muted">not mapped</span>'}</td>
      <td class="muted">${escapeHtml(aff)}</td>
      <td class="num">${s.n_runs || ""}</td>
      <td>${screenOrderCell(s)}</td>
    </tr>`;
  }).join("");

  const more = hits.length - SCREEN_PAGE;
  document.getElementById("screen-more").textContent =
    more > 0 ? `Showing the first ${SCREEN_PAGE}. Narrow the filters to see the remaining ${more}.` : "";
}

// Screen block for a strain record. Returns "" when this strain was not in the
// screen, so it can be concatenated unconditionally.
function screenStrainBlock(vId) {
  const d = screenData;
  if (!d || !d._byV) return "";
  const s = d._byV[vId];
  if (!s) return "";
  const rows = SCREEN_STAGES.map((st) => {
    const c = s.scores[st] || {};
    return `<li><strong>${escapeHtml(SCREEN_STAGE_LABEL[st])}</strong><span>${escapeHtml(c.call || "not scored")}</span></li>`;
  }).join("");
  return `
    <div class="data-block">
      <h3>Developmental screen <span class="legacy-badge">high-throughput screen</span></h3>
      <p class="muted" style="font-size:.85rem">
        ${escapeHtml(s.v_id)} · scored from ${s.n_runs || 0} imaging run${s.n_runs === 1 ? "" : "s"} ·
        <a class="text-link" href="/screens/sawai-2007">all screen strains</a>
      </p>
      <p>${screenBarcode(s)}</p>
      <ul class="list">${rows}</ul>
      ${screenRunsBlock(s)}
      ${screenOrderBlock(s)}
      <p class="muted" style="font-size:.8rem">Sawai et al., Genome Biol 2007 ·
        <a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/17659086/" target="_blank" rel="noopener">PMID 17659086</a>.
        Screen calls are separate from dictyBase curated phenotypes.</p>
    </div>`;
}

// Imaging runs for a screened strain, from the Cox lab's `robot` table: the
// movie, the plate/well it came from, and the curators' own notes. Only the
// 2003 dumps survive, so most strains have none of this.
function screenMovieSrc(path) {
  if (!path) return "";
  const base = path.split("/").pop().replace(/\.mov$/i, "");
  return `/assets/media/screen/${encodeURIComponent(base)}.mp4`;
}

// The movie archive on hand is a subset of every clip the screen made, so a
// referenced file may not be served. Rather than leave a dead player, HEAD-check
// each screen video and drop its figure when the file is missing. Same-origin
// fetch, so CSP-safe. Runs after the strain block is inserted.
function initScreenVideos(root) {
  (root || document).querySelectorAll('video[src^="/assets/media/screen/"]').forEach((v) => {
    const drop = () => { (v.closest("figure") || v).remove(); };
    fetch(v.getAttribute("src"), { method: "HEAD" }).then((r) => { if (!r.ok) drop(); }).catch(drop);
  });
}

function screenRunsBlock(strain) {
  const runs = strain.runs || [];
  if (!runs.length) return "";
  const items = runs.map((r, i) => {
    const bits = [];
    if (r.plate_well) bits.push(`plate ${escapeHtml(r.plate_well)}`);
    if (r.quality) bits.push(`${escapeHtml(r.quality)} image quality`);
    const notes = Object.entries(r.notes || {})
      .map(([st, n]) => `<li><strong>${escapeHtml(SCREEN_STAGE_LABEL[st] || st)}</strong><span>${escapeHtml(n)}</span></li>`)
      .join("");
    const vids = [["movie", "Development"], ["slug_movie", "Slug"]]
      .filter(([k]) => r[k])
      .map(([k, label]) => `
        <figure style="margin:0">
          <video controls preload="none" playsinline style="width:100%;max-width:320px;border-radius:8px;background:#000"
                 src="${escapeHtml(screenMovieSrc(r[k]))}"></video>
          <figcaption class="muted" style="font-size:.75rem;margin-top:3px">${label} · run ${escapeHtml(r.run)}</figcaption>
        </figure>`).join("");
    return `
      <li style="list-style:none;padding:10px 0;border-top:${i ? "1px solid var(--line,#e5e9ee)" : "0"}">
        <p style="margin:0 0 6px;font-size:.85rem"><strong>Run ${escapeHtml(r.run)}</strong>
          ${bits.length ? `<span class="muted"> · ${bits.join(" · ")}</span>` : ""}</p>
        ${vids ? `<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:6px">${vids}</div>` : ""}
        ${notes ? `<ul class="list" style="margin:0">${notes}</ul>` : ""}
        ${r.final_note ? `<p class="muted" style="font-size:.8rem;margin:6px 0 0">${escapeHtml(r.final_note)}</p>` : ""}
      </li>`;
  }).join("");
  const nNotes = runs.reduce((n, r) => n + Object.keys(r.notes || {}).length, 0);
  return `
    <div style="margin-top:14px">
      <p style="font-size:.85rem;margin:0 0 4px"><strong>Imaging runs</strong>
        <span class="muted">${runs.length} run${runs.length === 1 ? "" : "s"}${
          nNotes ? `, with the screen curators' own notes` : ""}</span></p>
      <ul style="margin:0;padding:0">${items}</ul>
    </div>`;
}

// Most screened V-strains were never deposited, so the practical route to a
// mutant is a different insertion in the same gene. This gathers those from
// GWDI and the main catalog.
function screenOrderInfo(strain) {
  const d = screenData;
  const idx = (d && d.orderable_by_gene) || {};
  const alts = [];
  let nTotal = 0;
  for (const g of strain.ddb_g || []) {
    const slot = idx[g];
    if (!slot) continue;
    nTotal += (slot.n_gwdi || 0) + (slot.n_dsc || 0);
    for (const it of slot.gwdi || []) alts.push({ ...it, coll: "GWDI", gene: g });
    for (const it of slot.dsc || []) alts.push({ ...it, coll: "DSC", gene: g });
  }
  return { own: !!strain.in_stock, ownId: strain.dbs_id, alts, nTotal };
}

function screenCartBtn(id, label) {
  const inCart = stockCartHas("strain", id);
  return `<button type="button" class="button${inCart ? "" : " primary"}" data-screen-add
    data-id="${escapeHtml(id)}" data-label="${escapeHtml(label)}"
    style="padding:2px 9px;font-size:.78rem">${inCart ? "✓ Added" : "Add"}</button>`;
}

// Ordering panel shared by the strain record and the gene record.
function screenOrderBlock(strain) {
  const info = screenOrderInfo(strain);
  if (!info.own && !info.alts.length) {
    return `<p class="muted" style="font-size:.82rem">This strain is not in stock and no
      insertion in the same gene is currently available.</p>`;
  }
  const ownRow = info.own && info.ownId
    ? `<li><strong>${escapeHtml(strain.v_id)} <span class="stock-badge">this strain</span></strong>
         <span>${screenCartBtn(info.ownId, strain.v_id)}</span></li>`
    : "";
  const shown = info.alts.filter((a) => a.in_stock).slice(0, 8);
  const altRows = shown.map((a) =>
    `<li><strong>${escapeHtml(a.label || a.id)} <span class="muted" style="font-weight:400">${a.coll}</span></strong>
       <span>${screenCartBtn(a.id, a.label || a.id)}</span></li>`).join("");
  const more = info.nTotal - shown.length - (info.own ? 1 : 0);
  return `
    <p style="font-size:.82rem;margin:10px 0 6px"><strong>Order this mutant</strong>${
      info.own ? "" : ` <span class="muted">— the screened clone itself is not in stock, so these are other insertions in the same gene</span>`}</p>
    <ul class="list">${ownRow}${altRows}</ul>
    ${more > 0 ? `<p class="muted" style="font-size:.78rem">${more} more available ·
      <a class="text-link" href="/stock-center">browse the stock center</a></p>` : ""}`;
}

// One delegated handler covers cart buttons on the screen page and on the
// strain/gene blocks, which are rendered outside the stock-center root.
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-screen-add]");
  if (!btn) return;
  const id = btn.dataset.id;
  const exists = stockCartHas("strain", id);
  if (exists) stockCartSave(stockCart().filter((i) => !(i.type === "strain" && i.id === id)));
  else if (!stockCartAdd([{ type: "strain", id, label: btn.dataset.label }])) { alert(STOCK_CART_FULL_MSG); return; }
  btn.textContent = exists ? "Add" : "✓ Added";
  btn.classList.toggle("primary", exists);
});

function screenTsv(hits) {
  const cols = ["v_strain", "dsc_id", "in_stock", "gene_symbol", "ddb_g",
    ...SCREEN_STAGES, "affected_stages", "imaging_runs",
    "orderable_strains", "orderable_ids"];
  const lines = [cols.join("\t")];
  for (const s of hits) {
    const info = screenOrderInfo(s);
    const ids = info.alts.filter((a) => a.in_stock).map((a) => a.id);
    lines.push([
      s.v_id,
      s.dbs_id || "",
      s.in_stock ? "yes" : "no",
      (s.gene_names || []).join(";"),
      (s.ddb_g || []).join(";"),
      ...SCREEN_STAGES.map((st) => (s.scores[st] || {}).call || ""),
      (s.affected || []).join(";"),
      s.n_runs || "",
      info.nTotal,
      ids.join(";"),
    ].map((v) => String(v).replace(/[\t\n\r]/g, " ")).join("\t"));
  }
  return lines.join("\n") + "\n";
}

// Screen block for a gene record. A gene can have several independent REMI
// insertions, so this lists every screened strain that maps to it. Returns ""
// when the gene was not hit in the screen.
function screenGeneBlock(ddbG) {
  const d = screenData;
  if (!d || !d._byGene) return "";
  const hits = d._byGene[ddbG];
  if (!hits || !hits.length) return "";
  const withDefect = hits.filter((s) => (s.affected || []).length);
  const rows = hits.map((s) => {
    const link = s.dbs_id
      ? `<a class="text-link" href="/strain/${encodeURIComponent(s.dbs_id)}">${escapeHtml(s.v_id)}</a>`
      : escapeHtml(s.v_id);
    const aff = (s.affected || []).map((a) => SCREEN_STAGE_LABEL[a]).join(", ") || "no defect scored";
    return `<li><strong>${link} ${screenBarcode(s, true)}</strong><span>${escapeHtml(aff)}</span></li>`;
  }).join("");
  const lead = withDefect.length
    ? `${withDefect.length} of ${hits.length} screened insertion${hits.length === 1 ? "" : "s"} in this gene showed a developmental defect.`
    : `${hits.length} screened insertion${hits.length === 1 ? "" : "s"} in this gene, none scored as defective.`;
  return `
    <details class="pheno-negatives" style="margin-top:16px;border:1px solid var(--line,#e5e9ee);border-radius:8px;padding:8px 12px" open>
      <summary style="cursor:pointer;font-size:0.875rem;font-weight:600">Developmental screen <span class="legacy-badge">high-throughput screen</span></summary>
      <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:8px 0 10px">${escapeHtml(lead)}
        Time-lapse imaging scored six stages per strain (Sawai et al., Genome Biol 2007;
        <a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/17659086/" target="_blank" rel="noopener">PMID 17659086</a>).
        These are screen calls, not dictyBase curated phenotypes.
        <a class="text-link" href="/screens/sawai-2007">Browse the screen</a>.</p>
      ${screenLegend()}
      <ul class="list">${rows}</ul>
      ${screenOrderBlock(hits[0])}
    </details>`;
}

// --- Data & sources (provenance + freshness) ---
// --- Dicty Stock Center: browse strains/plasmids, build a request, email it ---
let stockCenterData = null;
async function ensureStockCenter() {
  if (stockCenterData) return stockCenterData;
  try {
    const res = await fetch("/assets/stock_center.json");
    stockCenterData = res.ok ? await res.json() : { strains: [], plasmids: [] };
  } catch { stockCenterData = { strains: [], plasmids: [] }; }
  return stockCenterData;
}

const STOCK_CART_KEY = "dicty_stock_cart";
const STOCK_CART_MAX = 12;                        // the DSC ordering app's per-order limit
const STOCK_FEES = { strain: 30, plasmid: 15 };   // US$ per item, the DSC fee schedule
const STOCK_CHECKOUT_KEY = "dicty_stock_checkout";
const DSC_ORDERS_EMAIL = "dictystocks@northwestern.edu";
const DSC_PAYMENT_INFO_URL = "https://dictycr.org/stockcenter/information/payment";
function stockCart() { try { return JSON.parse(localStorage.getItem(STOCK_CART_KEY)) || []; } catch { return []; } }
function stockCartSave(items) { try { localStorage.setItem(STOCK_CART_KEY, JSON.stringify(items)); } catch { /* ignore */ } }
function stockCartHas(type, id) { return stockCart().some((i) => i.type === type && i.id === id); }
// Add items, honoring the per-order limit. Returns how many were added (fewer
// than asked once the cart fills up).
function stockCartAdd(items) {
  const c = stockCart();
  const have = new Set(c.map((i) => `${i.type}:${i.id}`));
  const fresh = items.filter((i) => !have.has(`${i.type}:${i.id}`)).slice(0, Math.max(0, STOCK_CART_MAX - c.length));
  if (fresh.length) stockCartSave(c.concat(fresh));
  return fresh.length;
}
const STOCK_CART_FULL_MSG = `Your cart is full: one order can hold up to ${STOCK_CART_MAX} strains and plasmids. Check out, then start a new order for the rest.`;

function openStockCenter(updateRoute = true) {
  hideContentSections();
  // Preserve a ?q= deep link (an "Order this strain" link) so initStockCenter can
  // read it; a plain visit still normalizes to a clean /stock-center URL.
  if (updateRoute) {
    const q = (new URLSearchParams(location.search).get("q") || "").trim();
    history.pushState(null, "", q ? `/stock-center?q=${encodeURIComponent(q)}` : "/stock-center");
  }
  if (!toolsShell) return;
  toolsShell.innerHTML = renderStockCenterPage();
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  initStockCenter();
}

function renderStockCenterPage() {
  return `
    <article class="record-card research-card" data-stock-root>
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Dicty Stock Center</p>
          <h2>Order strains &amp; plasmids</h2>
          <p>Browse the <em>Dictyostelium</em> strain and plasmid collections, add up to ${STOCK_CART_MAX} items to your cart, and check out. Orders go straight to the Dicty Stock Center's order system, the same one behind <a class="text-link" href="https://dictycr.org/stockcenter" target="_blank" rel="noopener">dictycr.org/stockcenter</a>. Stock status is live.</p>
        </div>
      </header>
      <div class="record-body">
        <div class="stock-cartbar" data-stock-cartbar hidden>
          <span>🛒 <strong data-stock-cart-count>0</strong> <span data-stock-cart-word>items</span> in your cart</span>
          <button type="button" class="button primary" data-stock-checkout>Review &amp; check out →</button>
        </div>

        <div data-stock-browse>
          <div class="stock-tabs" role="tablist">
            <button type="button" class="stock-tab active" data-stock-tab="strains" role="tab">Strains</button>
            <button type="button" class="stock-tab" data-stock-tab="plasmids" role="tab">Regular plasmids</button>
            <button type="button" class="stock-tab" data-stock-tab="goldenbraid" role="tab">GoldenBraid plasmids</button>
            <button type="button" class="stock-tab" data-stock-tab="gwdi" role="tab">GWDI insertion bank</button>
          </div>
          <div class="form-field" style="margin:14px 0 0">
            <input type="search" id="stock-search" placeholder="Search the catalog…" autocomplete="off" aria-label="Search the stock center catalog">
          </div>
          <div data-stock-list>${loadingHTML("Loading catalog…")}</div>
        </div>

        <div data-stock-checkout-view hidden>
          <button type="button" class="text-link" data-stock-back>← Continue browsing</button>
          <h3 style="margin:10px 0 2px">Your cart (<span data-stock-cart-count>0</span>)</h3>
          <div data-stock-cart></div>
        </div>
      </div>
    </article>`;
}

function stockItemHTML(kind, it) {
  const type = kind === "strains" ? "strain" : "plasmid";
  // Show the strain/plasmid name; carry the DBS/DBP id (canonical) for the order.
  const name = kind === "strains" ? (it.label || it.id) : (it.name || it.id);
  const cartLabel = `${name} (${it.id})`;
  const sub = kind === "strains"
    ? [it.summary, it.genotype].filter(Boolean).join(" · ")
    : [it.description, it.depositor ? "Deposited by " + it.depositor : ""].filter(Boolean).join(" · ");
  // The badge starts from the bundled catalog and is corrected by live status.
  const tags = `<span class="stock-item-id">${escapeHtml(it.id)}</span><span class="stock-badge" data-stock-badge${it.in_stock ? "" : " hidden"}>In&nbsp;stock</span>`;
  const inCart = stockCartHas(type, it.id);
  const syn = Array.isArray(it.names) ? it.names.join(", ")
    : String(it.names || "").replace(/[[\]']/g, "").trim();
  const row = (k, v) => v ? `<div style="display:flex;gap:8px;margin:2px 0"><span style="min-width:96px;color:var(--muted,#9ca3af)">${k}</span><span style="color:var(--ink,#1f2937)">${escapeHtml(String(v))}</span></div>` : "";
  const detail = kind === "strains"
    ? row("ID", it.id) + row("Name", it.label) + row("Genotype", it.genotype) + row("Description", it.summary) + row("Also known as", syn) + row("In stock", it.in_stock ? "Yes" : "No")
      + `<div data-strain-gene style="margin-top:4px"></div>`
    : row("ID", it.id) + row("Name", it.name) + row("Description", it.description) + row("Depositor", it.depositor) + row("In stock", it.in_stock ? "Yes" : "No");
  return `
    <div class="stock-item">
      <div class="stock-item-body" data-stock-detail${kind === "strains" ? ` data-strain-id="${escapeHtml(it.id)}"` : ""} role="button" tabindex="0" aria-expanded="false" title="Click for details" style="cursor:pointer">
        <strong>${escapeHtml(name)}${tags} <span class="stock-detail-caret" style="color:var(--muted,#9ca3af);font-weight:400;font-size:.8em">▸</span></strong>
        ${sub ? `<span>${escapeHtml(sub)}</span>` : ""}
        <div class="stock-item-detail" hidden style="margin-top:6px;font-size:.8125rem;border-top:1px solid var(--line,#eef2f3);padding-top:6px">${detail}</div>
      </div>
      <button type="button" class="button ${inCart ? "" : "primary"}" data-stock-add data-type="${type}" data-id="${escapeHtml(it.id)}" data-label="${escapeHtml(cartLabel)}">${inCart ? "✓ Added" : "Add"}</button>
    </div>`;
}

// ---- Checkout ----
// A port of the Dicty Stock Center ordering app (dictyBase/frontendx,
// apps/stock-center and packages/ui-dsc; BSD-2-Clause, Copyright (c) dictyBase):
// the same steps, fields, rules and order data, so an order placed here is
// identical to one placed on dictycr.org. /api/stock-order relays it.
const STOCK_ADDRESS_FIELDS = [
  ["firstName", "First name", true], ["lastName", "Last name", true],
  ["email", "Email", true], ["organization", "Organization", true],
  ["lab", "Lab/Group", false], ["phone", "Phone number", false],
  ["address1", "Address line 1", true], ["address2", "Address line 2", false],
  ["city", "City", true], ["state", "State/Province", true],
  ["country", "Country", true], ["zip", "Postal code", false],
];
const STOCK_COURIERS = ["DHL", "FedEx", "UPS"];
const STOCK_PAYMENTS = [["purchaseOrder", "Purchase Order (PO)"], ["credit", "Credit Card"], ["wire", "Wire Transfer"], ["waiver", "Waiver Requested"]];
const STOCK_STEPS = ["Cart", "Shipping", "Payment", "Review"];
let stockCountries = null;            // loaded on first checkout (assets/dsc_countries.json)

function stockCheckoutState() {
  let st = null;
  try { st = JSON.parse(sessionStorage.getItem(STOCK_CHECKOUT_KEY)); } catch { /* ignore */ }
  if (!st || typeof st !== "object") st = {};
  return { step: Number(st.step) || 0, form: { shippingAccount: "DHL", paymentMethod: "purchaseOrder", ...(st.form || {}) } };
}
function stockCheckoutSave(st) { try { sessionStorage.setItem(STOCK_CHECKOUT_KEY, JSON.stringify(st)); } catch { /* ignore */ } }
function stockPayerKey(name) { return "payer" + name[0].toUpperCase() + name.slice(1); }
function stockMoney(n) { return "$" + n.toFixed(2); }
function stockCartTotal(c) { return c.reduce((s, i) => s + (STOCK_FEES[i.type] || 0), 0); }

// Field rules from the ordering app (orderValidation.ts and the page schemas).
function stockValidate(step, f) {
  const errors = {};
  const v = (k) => String(f[k] || "").trim();
  const address = (payer) => {
    for (const [name, label, required] of STOCK_ADDRESS_FIELDS) {
      const k = payer ? stockPayerKey(name) : name;
      if (required && !v(k)) errors[k] = `${label} is required`;
      else if (v(k).length > 70) errors[k] = `${label} may contain 70 characters at most`;
    }
    const ek = payer ? "payerEmail" : "email";
    if (v(ek) && !errors[ek] && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v(ek))) errors[ek] = "Email is invalid";
  };
  if (step === 1 || step === 3) {
    address(false);
    if (![...STOCK_COURIERS, "prepaid"].includes(v("shippingAccount"))) errors.shippingAccount = "Choose a shipping account";
    if (v("shippingAccount") !== "prepaid" && !v("shippingAccountNumber")) errors.shippingAccountNumber = "Shipping account number is required";
    if (v("additionalInformation").length > 500) errors.additionalInformation = "May contain 500 characters at most";
  }
  if (step === 2 || step === 3) {
    address(true);
    if (!STOCK_PAYMENTS.some(([k]) => k === v("paymentMethod"))) errors.paymentMethod = "Choose a payment method";
    if (v("paymentMethod") === "purchaseOrder" && !v("purchaseOrderNum")) errors.purchaseOrderNum = "Purchase order number is required";
  }
  return errors;
}

function stockProgressHTML(step) {
  return `<ol class="wizard-progress" aria-hidden="true">${STOCK_STEPS.map((s, i) =>
    `<li class="${i === step ? "active" : i < step ? "done" : ""}"><span>${i + 1}</span> ${s}</li>`).join("")}</ol>`;
}

function stockFieldHTML(key, label, required, f, errors, type = "text") {
  const err = errors[key];
  const val = escapeHtml(String(f[key] || ""));
  const id = `stock-f-${key}`;
  const input = key.endsWith("ountry") || key === "country"
    ? `<select id="${id}" data-stock-field="${key}"><option value="">Choose a country…</option>${(stockCountries || []).map((c) =>
        `<option${c === f[key] ? " selected" : ""}>${escapeHtml(c)}</option>`).join("")}</select>`
    : `<input type="${type}" id="${id}" data-stock-field="${key}" value="${val}" maxlength="70"${type === "email" ? ' autocomplete="email"' : ""}>`;
  return `<div class="form-field${err ? " field-error" : ""}"><label for="${id}">${escapeHtml(label)}${required ? ' <span class="required">*</span>' : ""}</label>${input}${err ? `<small class="field-msg">${escapeHtml(err)}</small>` : ""}</div>`;
}

function stockAddressHTML(payer, f, errors) {
  return `<div class="stock-form-grid">${STOCK_ADDRESS_FIELDS.map(([name, label, required]) => {
    const key = payer ? stockPayerKey(name) : name;
    return stockFieldHTML(key, label, required, f, errors, name === "email" ? "email" : name === "phone" ? "tel" : "text");
  }).join("")}</div>`;
}

function stockCartStepHTML(c) {
  if (!c.length) {
    return `<p class="notice muted" style="margin-top:8px">Your cart is empty. <button type="button" class="text-link" data-stock-back>Browse the catalog →</button></p>`;
  }
  return `
    <ul class="list stock-cart-list">
      ${c.map((i) => `<li><span><strong>${escapeHtml(i.label)}</strong> <span class="muted">(${i.type})</span></span>
        <span class="stock-cart-fee">${stockMoney(STOCK_FEES[i.type] || 0)}
        <button type="button" class="text-link" data-stock-remove data-type="${i.type}" data-id="${escapeHtml(i.id)}">remove</button></span></li>`).join("")}
      <li class="stock-cart-total"><span><strong>Total</strong> <span class="muted">(${c.length} of ${STOCK_CART_MAX} items)</span></span><strong>${stockMoney(stockCartTotal(c))}</strong></li>
    </ul>
    <div class="wizard-nav">
      <button type="button" class="text-link" data-stock-clear>Clear cart</button>
      <button type="button" class="button primary" data-stock-step="1">Continue to shipping →</button>
    </div>`;
}

function stockShippingHTML(f, errors) {
  const prepaid = f.shippingAccount === "prepaid";
  return `
    <fieldset class="wizard-step"><legend>Shipping address</legend>${stockAddressHTML(false, f, errors)}</fieldset>
    <fieldset class="wizard-step" style="margin-top:14px"><legend>Shipping method</legend>
      <div class="stock-radios${errors.shippingAccount ? " field-error" : ""}" role="radiogroup" aria-label="Shipping account">
        ${STOCK_COURIERS.map((c) => `<label><input type="radio" name="stock-courier" data-stock-field="shippingAccount" value="${c}"${f.shippingAccount === c ? " checked" : ""}> ${c}</label>`).join("")}
        <label><input type="radio" name="stock-courier" data-stock-field="shippingAccount" value="prepaid"${prepaid ? " checked" : ""}> Send prepaid shipping label</label>
      </div>
      ${prepaid
        ? `<p class="stock-infobox">If using a prepaid shipping label, please send it as soon as possible to <a class="text-link" href="mailto:${DSC_ORDERS_EMAIL}">${DSC_ORDERS_EMAIL}</a>.</p>`
        : stockFieldHTML("shippingAccountNumber", "Shipping account number", true, f, errors)}
      <p class="wizard-help" style="margin:6px 0 0"><em>Note: credit card is not allowed for shipment.</em></p>
    </fieldset>
    <fieldset class="wizard-step" style="margin-top:14px"><legend>Additional information</legend>
      <div class="form-field${errors.additionalInformation ? " field-error" : ""}"><label for="stock-f-additionalInformation">Comments</label>
        <textarea id="stock-f-additionalInformation" data-stock-field="additionalInformation" rows="4" maxlength="500">${escapeHtml(String(f.additionalInformation || ""))}</textarea>
        ${errors.additionalInformation ? `<small class="field-msg">${escapeHtml(errors.additionalInformation)}</small>` : ""}</div>
    </fieldset>
    <div class="wizard-nav">
      <button type="button" class="text-link" data-stock-step="0">← Back to cart</button>
      <button type="button" class="button primary" data-stock-step="2">Continue to payment →</button>
    </div>`;
}

function stockPaymentHTML(f, errors) {
  const pm = f.paymentMethod;
  return `
    <label class="stock-check"><input type="checkbox" data-stock-same-address> Use shipping address</label>
    <fieldset class="wizard-step" style="margin-top:8px"><legend>Payer</legend>${stockAddressHTML(true, f, errors)}</fieldset>
    <fieldset class="wizard-step" style="margin-top:14px"><legend>Payment method</legend>
      <div class="stock-radios${errors.paymentMethod ? " field-error" : ""}" role="radiogroup" aria-label="Payment method">
        ${STOCK_PAYMENTS.map(([k, label]) => `<label><input type="radio" name="stock-payment" data-stock-field="paymentMethod" value="${k}"${pm === k ? " checked" : ""}> ${label}</label>`).join("")}
      </div>
      ${pm === "purchaseOrder" ? stockFieldHTML("purchaseOrderNum", "Purchase order number", true, f, errors) : ""}
      ${pm === "waiver" ? `<p class="stock-infobox">Please email <a class="text-link" href="mailto:${DSC_ORDERS_EMAIL}">${DSC_ORDERS_EMAIL}</a> describing why you need a waiver.</p>` : ""}
      <div class="stock-infobox">
        <p><strong>Credit card:</strong> secure payment when billed. Incurs a <strong>3.5% service fee</strong>.</p>
        <p><strong>Wire transfer:</strong> Northwestern bank information will be emailed.</p>
        <p><strong>PO:</strong> add the PO number if available, or send it as soon as possible to <a class="text-link" href="mailto:${DSC_ORDERS_EMAIL}">${DSC_ORDERS_EMAIL}</a>.</p>
        <p><a class="text-link" href="${DSC_PAYMENT_INFO_URL}" target="_blank" rel="noopener">Payment information →</a></p>
      </div>
    </fieldset>
    <div class="wizard-nav">
      <button type="button" class="text-link" data-stock-step="1">← Back to shipping</button>
      <button type="button" class="button primary" data-stock-step="3">Review order →</button>
    </div>`;
}

function stockReviewHTML(f, c, live) {
  const addr = (payer) => {
    const g = (n) => escapeHtml(String(f[payer ? stockPayerKey(n) : n] || ""));
    return [`${g("firstName")} ${g("lastName")}`, g("email"), g("phone"), [g("organization"), g("lab")].filter(Boolean).join(", "),
      g("address1"), g("address2"), [g("city"), g("state"), g("zip")].filter(Boolean).join(", "), g("country")].filter((x) => x.trim()).join("<br>");
  };
  const courier = f.shippingAccount === "prepaid" ? "Prepaid shipping label (email it to the Stock Center)"
    : `${escapeHtml(f.shippingAccount)} · account ${escapeHtml(String(f.shippingAccountNumber || ""))}`;
  const payment = (STOCK_PAYMENTS.find(([k]) => k === f.paymentMethod) || [, ""])[1]
    + (f.paymentMethod === "purchaseOrder" ? ` · PO ${escapeHtml(String(f.purchaseOrderNum || ""))}` : "");
  const gone = c.filter((i) => live[i.id] === false);
  return `
    <div class="stock-review-grid">
      <div><h4>Ship to</h4><p>${addr(false)}</p><p class="muted">${courier}</p></div>
      <div><h4>Payer</h4><p>${addr(true)}</p><p class="muted">${escapeHtml(payment)}</p></div>
    </div>
    ${f.additionalInformation ? `<h4>Comments</h4><p style="white-space:pre-wrap">${escapeHtml(String(f.additionalInformation))}</p>` : ""}
    <h4>Items</h4>
    <ul class="list stock-cart-list">
      ${c.map((i) => `<li><span><strong>${escapeHtml(i.label)}</strong> <span class="muted">(${i.type})</span>${live[i.id] === false ? ' <span class="stock-badge out">Out of stock</span>' : ""}</span><span class="stock-cart-fee">${stockMoney(STOCK_FEES[i.type] || 0)}</span></li>`).join("")}
      <li class="stock-cart-total"><span><strong>Total</strong>${f.paymentMethod === "credit" ? ' <span class="muted">(plus the 3.5% card fee)</span>' : ""}</span><strong>${stockMoney(stockCartTotal(c))}</strong></li>
    </ul>
    ${gone.length ? `<p class="notice" style="color:var(--red,#c0392b)">${gone.length === 1 ? "One item is" : `${gone.length} items are`} no longer in stock. Go back to the cart and remove ${gone.length === 1 ? "it" : "them"} to place the order.</p>` : ""}
    <input type="text" name="website" data-stock-honeypot tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px">
    <div data-stock-submit-status aria-live="polite"></div>
    <div class="wizard-nav">
      <button type="button" class="text-link" data-stock-step="2">← Back to payment</button>
      <button type="button" class="button primary" data-stock-submit${gone.length ? " disabled" : ""}>Submit order</button>
    </div>
    <p class="wizard-help" style="margin-top:12px">Orders go to the Dicty Stock Center order system. Checkout adapted from the Stock Center's own ordering app by dictyBase.</p>`;
}

function stockHideOutToggle(hidden) {
  return `<button type="button" class="text-link" data-stock-hideout>${hidden ? "Show out-of-stock items" : "Hide out-of-stock items"}</button>`;
}

// Live in-stock flags from the DSC order system, keyed by id. {} if unreachable.
async function stockLiveStatus(ids) {
  const out = {};
  const uniq = [...new Set(ids)];
  for (let i = 0; i < uniq.length; i += 60) {
    try {
      const d = await (await fetch(`/api/stock-status?ids=${encodeURIComponent(uniq.slice(i, i + 60).join(","))}`)).json();
      Object.assign(out, d.status || {});
    } catch { /* leave unknown */ }
  }
  return out;
}

// Correct catalog badges from live status, and stop out-of-stock items being
// added (the ordering app does the same). Items already in the cart stay removable.
// With hideOut, items the live status reports out of stock are hidden too.
async function applyStockStatus(container, hideOut = false) {
  const btns = [...container.querySelectorAll("[data-stock-add]")];
  if (!btns.length) return;
  const live = await stockLiveStatus(btns.map((b) => b.dataset.id));
  for (const b of btns) {
    const v = live[b.dataset.id];
    if (v !== true && v !== false) continue;
    const badge = b.closest(".stock-item")?.querySelector("[data-stock-badge]");
    if (badge) { badge.hidden = false; badge.textContent = v ? "In stock" : "Out of stock"; badge.classList.toggle("out", !v); }
    if (!v && !stockCartHas(b.dataset.type, b.dataset.id)) {
      b.disabled = true; b.textContent = "Out of stock"; b.classList.remove("primary");
      b.title = "Not currently available from the Stock Center";
      if (hideOut) b.closest(".stock-item").hidden = true;
    }
  }
}

// Numbered pagination control shared by the Stock Center and the Advanced gene
// finder. `prefix` namespaces the data-attributes (data-<prefix>-page /
// data-<prefix>-page-input) so each caller wires its own Prev/Next + jump
// handlers. Returns "" for a single page.
function paginationHTML(page, totalPages, prefix) {
  if (totalPages <= 1) return "";
  return `
    <div class="stock-pager">
      <button type="button" data-${prefix}-page="prev"${page <= 1 ? " disabled" : ""}>‹ Prev</button>
      <span class="stock-pager-label">Page <input type="number" class="stock-page-input" data-${prefix}-page-input min="1" max="${totalPages}" value="${page}" aria-label="Go to page"> of ${totalPages.toLocaleString()}</span>
      <button type="button" data-${prefix}-page="next"${page >= totalPages ? " disabled" : ""}>Next ›</button>
    </div>`;
}

function initStockCenter() {
  const root = toolsShell.querySelector("[data-stock-root]");
  if (!root) return;
  let active = "strains";
  let showAllStrains = false;   // strains default to in-stock only; toggle reveals all
  let hideOutOfStock = false;   // searches, plasmids and GWDI default to everything; toggle hides out-of-stock
  const STOCK_PAGE = 25;        // items per page
  let page = 1;
  const listEl = root.querySelector("[data-stock-list]");
  const searchEl = root.querySelector("#stock-search");
  const browseView = root.querySelector("[data-stock-browse]");
  const checkoutView = root.querySelector("[data-stock-checkout-view]");
  const cartbar = root.querySelector("[data-stock-cartbar]");

  const updateCounts = () => {
    const n = stockCart().length;
    root.querySelectorAll("[data-stock-cart-count]").forEach((el) => { el.textContent = n; });
    const word = root.querySelector("[data-stock-cart-word]");
    if (word) word.textContent = n === 1 ? "item" : "items";
    // Sticky cart bar shows only while browsing and only when the cart has items.
    cartbar.hidden = !(n > 0 && checkoutView.hidden);
  };

  // Checkout: Cart -> Shipping -> Payment -> Review, then a confirmation. Form
  // values live in sessionStorage so Back/Next and reloads keep what was typed.
  let checkoutErrors = {};
  let checkoutLive = {};
  const renderCart = () => {
    const c = stockCart();
    const box = root.querySelector("[data-stock-cart]");
    const st = stockCheckoutState();
    if (!c.length && st.step < 4) st.step = 0;
    const body = st.step === 1 ? stockShippingHTML(st.form, checkoutErrors)
      : st.step === 2 ? stockPaymentHTML(st.form, checkoutErrors)
      : st.step === 3 ? stockReviewHTML(st.form, c, checkoutLive)
      : stockCartStepHTML(c);
    box.innerHTML = (c.length ? stockProgressHTML(st.step) : "") + `<div class="annotation-form">${body}</div>`;
    const firstErr = box.querySelector(".field-error input, .field-error select, .field-error textarea, .stock-radios.field-error input");
    if (firstErr) firstErr.focus();
  };
  const goToStep = async (step) => {
    const st = stockCheckoutState();
    if (step > st.step) {                         // moving forward: validate the current step
      checkoutErrors = st.step >= 1 ? stockValidate(st.step, st.form) : {};
      if (Object.keys(checkoutErrors).length) { renderCart(); return; }
    }
    checkoutErrors = {};
    if (step >= 1 && !stockCountries) {
      try { stockCountries = (await (await fetch("/assets/dsc_countries.json")).json()).countries || []; } catch { stockCountries = []; }
    }
    if (step === 3) checkoutLive = await stockLiveStatus(stockCart().map((i) => i.id));
    stockCheckoutSave({ ...st, step });
    renderCart();
    scrollToY(root.offsetTop - 60);
  };
  const submitOrder = async (btn) => {
    const st = stockCheckoutState();
    const statusEl = root.querySelector("[data-stock-submit-status]");
    const c = stockCart();
    btn.disabled = true; btn.textContent = "Submitting…";
    let res, data;
    try {
      res = await fetch("/api/stock-order", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ form: st.form, items: c.map((i) => i.id), website: root.querySelector("[data-stock-honeypot]")?.value || "" }) });
      data = await res.json();
    } catch { data = { ok: false, error: "Could not reach the server. Your order was not placed; please try again." }; }
    if (data.fields) {                             // server-side rule failed: back to that step
      checkoutErrors = data.fields;
      const k = Object.keys(data.fields)[0];
      const step = k === "items" ? 0 : (k.startsWith("payer") || k === "paymentMethod" || k === "purchaseOrderNum") ? 2 : 1;
      stockCheckoutSave({ ...st, step });
      renderCart();
      return;
    }
    if (!data.ok) {
      btn.disabled = false; btn.textContent = "Submit order";
      statusEl.innerHTML = `<p class="notice" style="color:var(--red,#c0392b)">${escapeHtml(data.error || "The order could not be placed.")}</p>`;
      return;
    }
    const box = root.querySelector("[data-stock-cart]");
    if (data.dryRun) {                             // test mode: nothing was sent; keep the cart
      box.innerHTML = `
        <div class="stock-infobox stock-testmode">
          <h4 style="margin-top:0">Test mode: this order was NOT sent</h4>
          <p>Everything passed validation. With live ordering switched on, this exact order would go to the Stock Center order system. Your cart and form are unchanged.</p>
          <details><summary>Order data that would be sent</summary><pre>${escapeHtml(JSON.stringify(data.input, null, 2))}</pre></details>
        </div>
        <div class="wizard-nav"><button type="button" class="text-link" data-stock-step="3">← Back to review</button></div>`;
      return;
    }
    const items = c;
    stockCartSave([]);
    stockCheckoutSave({ step: 0, form: {} });
    updateCounts();
    box.innerHTML = `
      <div class="stock-infobox">
        <h4 style="margin-top:0">Order submitted</h4>
        <p>Thank you. Your order number is <strong>${escapeHtml(String(data.orderId))}</strong>. The Dicty Stock Center will email you at <strong>${escapeHtml(String(st.form.email || ""))}</strong> about your order. Questions: <a class="text-link" href="mailto:${DSC_ORDERS_EMAIL}">${DSC_ORDERS_EMAIL}</a>.</p>
        <ul class="list stock-cart-list">${items.map((i) => `<li><span>${escapeHtml(i.label)}</span><span class="stock-cart-fee">${stockMoney(STOCK_FEES[i.type] || 0)}</span></li>`).join("")}
          <li class="stock-cart-total"><span><strong>Total</strong></span><strong>${stockMoney(stockCartTotal(items))}</strong></li></ul>
      </div>
      <div class="wizard-nav"><button type="button" class="button" data-stock-back>Back to the catalog</button></div>`;
  };

  // GWDI insertion bank (~21.5k strains) isn't bundled — search it live via
  // the /api/stock-gwdi proxy. Results are added to the same cart.
  let gwdiSeq = 0, gwdiTimer = null;
  const renderGwdi = () => {
    const q = (searchEl.value || "").trim();
    if (q.length < 2) {
      listEl.innerHTML = `<p class="notice muted" style="margin-top:10px">The GWDI insertion bank has ~21,500 strains — too many to list. Type a gene name (e.g. <button type="button" class="text-link" data-gwdi-example>smp3</button>) to search it live.</p>`;
      return;
    }
    listEl.innerHTML = `<p class="notice muted" style="margin-top:10px">Searching the GWDI bank for “${escapeHtml(q)}”…</p>`;
    const seq = ++gwdiSeq;
    fetch(`/api/stock-gwdi?q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => {
        if (seq !== gwdiSeq || active !== "gwdi") return;      // superseded by a newer search
        const rows = d.strains || [];
        if (!rows.length) {
          listEl.innerHTML = `<p class="notice muted">No GWDI strains found for “${escapeHtml(q)}”. Try a gene symbol (e.g. smp3, mybB).</p>`;
          return;
        }
        // GWDI data lists every strain as in stock, so hiding relies on live status.
        listEl.innerHTML = `
          <div class="stock-listhead"><p>${rows.length}${rows.length >= 150 ? "+" : ""} GWDI strain${rows.length !== 1 ? "s" : ""} matching “${escapeHtml(q)}”${rows.length >= 150 ? ", showing the first 150; refine to narrow" : ""}</p>${stockHideOutToggle(hideOutOfStock)}</div>
          <div class="stock-list">${rows.map((it) => stockItemHTML("strains", it)).join("")}</div>`;
        applyStockStatus(listEl, hideOutOfStock);
      })
      .catch(() => {
        if (seq === gwdiSeq) listEl.innerHTML = `<p class="notice muted">GWDI search is temporarily unavailable — try again in a moment.</p>`;
      });
  };

  const renderList = () => {
    if (active === "gwdi") { renderGwdi(); return; }
    const data = stockCenterData || { strains: [], plasmids: [] };
    const q = (searchEl.value || "").trim().toLowerCase();
    const strainsTab = active === "strains";
    // Regular and GoldenBraid plasmids are separate groups, as on the Stock
    // Center's ordering site.
    let items = strainsTab ? data.strains
      : data.plasmids.filter((p) => !!p.goldenbraid === (active === "goldenbraid"));
    // Strains default to in-stock only (most aren't stocked). But a SEARCH should
    // find every matching strain — someone searching "racE" wants the strains that
    // carry a racE mutation whether or not they happen to be stocked — so the
    // in-stock filter applies only while browsing (no query).
    // Searches and the plasmid tab still start with everything, but the toggle
    // can hide out-of-stock items there too.
    const browsingStrains = strainsTab && !q;
    const filterInStock = browsingStrains ? !showAllStrains : hideOutOfStock;
    if (filterInStock) items = items.filter((it) => it.in_stock);
    // Word-aware match: the query must sit at the start of a token (preceded by a
    // non-alphanumeric or the string start). This keeps prefix search ("rac" ->
    // racE) while rejecting mid-word hits — a gene search for "racE" must NOT match
    // "extracellular"/"intracellular"/"trace" buried in a phenotype description.
    const re = q ? new RegExp("(?:^|[^a-z0-9])" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) : null;
    const match = (it) => {
      if (!q) return true;
      const hay = strainsTab
        ? `${it.id} ${it.label} ${(it.names || []).join(" ")} ${it.summary} ${it.genotype} ${it.phenotype}`
        : `${it.id} ${it.name} ${it.description} ${it.depositor} ${it.genbank || ""}`;
      return re.test(hay.toLowerCase());
    };
    const shown = items.filter(match);
    const baseLabel = (filterInStock ? "in-stock " : "") + (strainsTab ? "strains" : active === "goldenbraid" ? "GoldenBraid plasmids" : "regular plasmids");
    const count = q ? `${shown.length} of ${items.length.toLocaleString()} ${baseLabel} matching “${escapeHtml(searchEl.value.trim())}”`
                    : `${items.length.toLocaleString()} ${baseLabel}`;
    const toggle = browsingStrains
      ? `<button type="button" class="text-link" data-stock-showall>${showAllStrains ? "Show in-stock only" : `Show all ${data.strains.length.toLocaleString()} strains`}</button>`
      : stockHideOutToggle(hideOutOfStock);
    if (!shown.length) {
      listEl.innerHTML = `
        <div class="stock-listhead"><p>${count}</p>${toggle}</div>
        <p class="notice muted">${q ? `No ${baseLabel} match “${escapeHtml(searchEl.value.trim())}”.` : `No ${baseLabel} to show.`}</p>`;
      return;
    }
    const totalPages = Math.max(1, Math.ceil(shown.length / STOCK_PAGE));
    if (page > totalPages) page = totalPages;
    if (page < 1) page = 1;
    const start = (page - 1) * STOCK_PAGE;
    const visible = shown.slice(start, start + STOCK_PAGE);
    const pager = paginationHTML(page, totalPages, "stock");
    listEl.innerHTML = `
      <div class="stock-listhead">
        <p>${count}</p>
        ${toggle}
      </div>
      <div class="stock-list">${visible.map((it) => stockItemHTML(active, it)).join("")}</div>
      ${pager}`;
    applyStockStatus(listEl, filterInStock);
  };

  const showCheckout = () => { browseView.hidden = true; checkoutView.hidden = false; updateCounts(); goToStep(stockCheckoutState().step); };
  const showBrowse = () => { checkoutView.hidden = true; browseView.hidden = false; renderList(); updateCounts(); };
  // Re-render whichever view is showing after a cart change.
  const refresh = () => { if (checkoutView.hidden) renderList(); else renderCart(); updateCounts(); };

  root.addEventListener("click", (e) => {
    const add = e.target.closest("[data-stock-add]");
    const remove = e.target.closest("[data-stock-remove]");
    const clear = e.target.closest("[data-stock-clear]");
    const tab = e.target.closest("[data-stock-tab]");
    const detailBody = e.target.closest("[data-stock-detail]");
    if (detailBody && !add) {
      const panel = detailBody.querySelector(".stock-item-detail");
      const caret = detailBody.querySelector(".stock-detail-caret");
      if (panel) {
        const open = panel.hidden;
        panel.hidden = !open;
        detailBody.setAttribute("aria-expanded", open ? "true" : "false");
        if (caret) caret.textContent = open ? "▾" : "▸";
        // On first expand of a strain, resolve which gene it mutates (server maps
        // the strain -> gene) and show a link to that gene page.
        const sid = detailBody.dataset.strainId;
        const slot = panel.querySelector("[data-strain-gene]");
        if (open && sid && slot && !slot.dataset.loaded) {
          slot.dataset.loaded = "1";
          fetch(`/api/strain/${encodeURIComponent(sid)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              const g = d && d.gene;
              const sym = g && (g.symbol || g.id || g.ddb);
              if (sym) {
                slot.innerHTML = `<a class="text-link" href="/gene/${encodeURIComponent(sym)}">Gene page: ${escapeHtml(sym)} →</a>`;
              }
            })
            .catch(() => {});
        }
      }
      return;
    }
    if (add) {
      const exists = stockCartHas(add.dataset.type, add.dataset.id);
      if (exists) stockCartSave(stockCart().filter((i) => !(i.type === add.dataset.type && i.id === add.dataset.id)));
      else if (!stockCartAdd([{ type: add.dataset.type, id: add.dataset.id, label: add.dataset.label }])) { alert(STOCK_CART_FULL_MSG); return; }
      // Update just the clicked button — no full-list re-render (avoids a flash/scroll jump).
      add.textContent = exists ? "Add" : "✓ Added";
      add.classList.toggle("primary", exists);
      updateCounts();
    } else if (e.target.closest("[data-stock-step]")) {
      goToStep(Number(e.target.closest("[data-stock-step]").dataset.stockStep));
    } else if (e.target.closest("[data-stock-submit]")) {
      submitOrder(e.target.closest("[data-stock-submit]"));
    } else if (remove) {
      stockCartSave(stockCart().filter((i) => !(i.type === remove.dataset.type && i.id === remove.dataset.id)));
      refresh();
    } else if (clear) {
      stockCartSave([]); refresh();
    } else if (tab) {
      active = tab.dataset.stockTab;
      root.querySelectorAll(".stock-tab").forEach((t) => t.classList.toggle("active", t === tab));
      searchEl.value = "";
      searchEl.placeholder = active === "gwdi" ? "Search the GWDI bank by gene name…" : "Search the catalog…";
      page = 1;
      renderList();
    } else if (e.target.closest("[data-stock-page]")) {
      page += e.target.closest("[data-stock-page]").dataset.stockPage === "next" ? 1 : -1;
      renderList();
      scrollToY(root.offsetTop - 60);
    } else if (e.target.closest("[data-stock-showall]")) {
      showAllStrains = !showAllStrains; page = 1; renderList();
    } else if (e.target.closest("[data-stock-hideout]")) {
      hideOutOfStock = !hideOutOfStock; page = 1; renderList();
    } else if (e.target.closest("[data-gwdi-example]")) {
      searchEl.value = "smp3"; searchEl.focus(); renderGwdi();
    } else if (e.target.closest("[data-stock-checkout]")) {
      showCheckout();
    } else if (e.target.closest("[data-stock-back]")) {
      showBrowse();
    }
  });

  // Keep every checkout field in the saved state as it's typed. Choices that
  // change which fields show (courier, payment method) re-render the step.
  const saveField = (el) => {
    const st = stockCheckoutState();
    st.form[el.dataset.stockField] = el.value;
    stockCheckoutSave(st);
    return st;
  };
  root.addEventListener("input", (e) => {
    const el = e.target.closest("[data-stock-field]");
    if (el && el.type !== "radio") saveField(el);
  });
  root.addEventListener("change", (e) => {
    const el = e.target.closest("[data-stock-field]");
    if (el && el.type === "radio") {
      const st = saveField(el);
      if (el.dataset.stockField === "shippingAccount") {
        st.form.shippingAccountNumber = el.value === "prepaid" ? "" : (st.form.shippingAccountNumber || "");
        stockCheckoutSave(st);
      }
      delete checkoutErrors[el.dataset.stockField];
      renderCart();
      return;
    }
    if (e.target.matches("[data-stock-same-address]") && e.target.checked) {
      // "Use shipping address": copy the shipping contact into the payer fields.
      const st = stockCheckoutState();
      for (const [name] of STOCK_ADDRESS_FIELDS) st.form[stockPayerKey(name)] = st.form[name] || "";
      stockCheckoutSave(st);
      checkoutErrors = {};
      renderCart();
      root.querySelector("[data-stock-same-address]").checked = true;
    }
  });

  searchEl.addEventListener("input", () => {
    page = 1;                                          // a new query resets to page 1
    if (active !== "gwdi") { renderList(); return; }
    clearTimeout(gwdiTimer);
    gwdiTimer = setTimeout(renderGwdi, 350);          // debounce the live API search
  });
  // Jump to a typed page number (fires on Enter or blur).
  root.addEventListener("change", (e) => {
    const inp = e.target.closest(".stock-page-input");
    if (!inp) return;
    const n = parseInt(inp.value, 10);
    if (Number.isFinite(n)) { page = n; renderList(); scrollToY(root.offsetTop - 60); }
  });
  updateCounts();
  // Deep link: /stock-center?q=<term> lands on a pre-searched, orderable view
  // (used by the "Order this strain" links on gene and strain records). A DBP id
  // means a plasmid, so switch to that tab first: GoldenBraid or regular.
  const preQ = (new URLSearchParams(location.search).get("q") || "").trim();
  ensureStockCenter().then(() => {
    if (preQ) {
      if (/^DBP\d+/i.test(preQ)) {
        const gb = ((stockCenterData || {}).plasmids || []).some((p) => p.goldenbraid && p.id.toUpperCase() === preQ.toUpperCase());
        active = gb ? "goldenbraid" : "plasmids";
        root.querySelectorAll(".stock-tab").forEach((t) => t.classList.toggle("active", t.dataset.stockTab === active));
      }
      searchEl.value = preQ;
    }
    renderList();
    updateCounts();
  });
}

function openDataPage(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/data");
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">About</p>
          <h2>Data &amp; sources</h2>
          <p>Where each dataset comes from and when it was last refreshed. dictyBase aggregates and re-presents these sources — it is a modern front-end, not the authoritative curator.</p>
        </div>
      </header>
      <div class="record-body">
        <div data-data-status><p class="notice muted">Loading…</p></div>
      </div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  loadDataStatus();
}

function fmtBytes(n) {
  if (!n) return "";
  if (n >= 1048576) return (n / 1048576).toFixed(1) + " MB";
  if (n >= 1024) return Math.round(n / 1024) + " KB";
  return n + " B";
}

const downloadsSlug = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function openDownloadsPage(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/downloads");
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">dictyBase Downloads</p>
          <h2>dictyBase Downloads</h2>
          <p>A preserved local mirror of the dictyBase Downloads page. These curated data files — gene information, mutant phenotypes, ontologies, protein data, GO annotations, and literature — are served directly from this site so they stay available. The files are dictyBase's; see <a class="text-link" href="/data">Data &amp; sources</a> for provenance and terms.</p>
        </div>
      </header>
      <div class="record-body">
        <section class="data-block downloads-section" id="genome-sequences">
          <h3>Genome sequences &amp; annotations</h3>
          <p class="downloads-blurb">Assembly FASTA (gzip), gene annotations (GFF3), and the predicted <strong>CDS</strong> (nucleotide) and <strong>protein</strong> multi-FASTA (one record per gene, keyed by gene ID) for every sequenced dictyostelid genome. To explore them interactively, use the <a class="text-link" href="/tools/genome-browser">genome browser</a>.</p>
          <div data-genome-assemblies><p class="notice muted">Loading genome downloads…</p></div>
        </section>
        <section class="data-block downloads-section" id="stock-center-catalog">
          <h3>Dicty Stock Center catalog</h3>
          <p class="downloads-blurb">The full Dicty Stock Center catalog as tab-separated values (TSV): the same strains and plasmids you can browse and order in the <a class="text-link" href="/stock-center">Stock Center</a>. Open in Excel, R, or any spreadsheet tool.</p>
          <ul class="downloads-list">
            <li>
              <span class="downloads-desc">Strain catalog: DSC id, name, in-stock, genotype, summary, synonyms (every catalog strain, ~7,000).</span>
              <span class="downloads-files"><a class="downloads-file" href="/api/bulk?dataset=strains" download>TSV</a></span>
            </li>
            <li>
              <span class="downloads-desc">Plasmid catalog: DSC id, name, in-stock, depositor, description (every catalog plasmid, ~1,265).</span>
              <span class="downloads-files"><a class="downloads-file" href="/api/bulk?dataset=plasmids" download>TSV</a></span>
            </li>
          </ul>
        </section>
        <section class="data-block downloads-section" id="goldenbraid-plasmid-files">
          <h3>GoldenBraid plasmid files</h3>
          <div data-goldenbraid-files><p class="notice muted">Loading GoldenBraid files…</p></div>
        </section>
        <section class="data-block downloads-section" id="current-go-annotations">
          <h3>GO annotations (current)</h3>
          <p class="downloads-blurb">Every dictyBase Gene Ontology annotation from the current GO Consortium release: <strong>68,097</strong> across 8,659 genes. This is the up-to-date set; the “GO Association Files” section below is a preserved 2013 snapshot.</p>
          <ul class="downloads-list">
            <li>
              <span class="downloads-desc">All GO annotations, one row each. GAF 2.2 is a drop-in replacement for gene_association.dictyBase; TSV for spreadsheets.</span>
              <span class="downloads-files"><a class="downloads-file" href="/api/bulk?dataset=go-gaf" download>GAF</a><a class="downloads-file" href="/api/bulk?dataset=go" download>TSV</a></span>
            </li>
          </ul>
        </section>
        <div data-downloads><p class="notice muted">Loading downloads…</p></div>
        <section class="data-block downloads-section" id="version-history" style="margin-top:18px">
          <h3>Version history</h3>
          <p class="downloads-blurb">What changed in each release of this site.</p>
          <div data-changelog><p class="notice muted">Loading…</p></div>
        </section>
      </div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  // A link to the GoldenBraid section lands there once the lists above it have
  // loaded (they change its position). Skip the usual scroll to the page top,
  // whose smooth animation would otherwise override the jump.
  const toGoldenBraid = window.location.hash === "#goldenbraid-plasmid-files";
  if (!toGoldenBraid) scrollToY(toolsShell.offsetTop - 60);
  Promise.all([loadGenomeAssemblies(), loadGoldenBraidFiles()]).then(() => {
    const sec = toGoldenBraid && document.getElementById("goldenbraid-plasmid-files");
    // Jump instantly, as the browser does for any #anchor on page load.
    if (sec) window.scrollTo({ top: sec.getBoundingClientRect().top + window.scrollY - 60, behavior: "instant" });
  });
  loadDownloads();
  loadChangelog();
}

// GoldenBraid kit SnapGene maps (assets/goldenbraid/manifest.json, built by
// scripts/build_goldenbraid_downloads.py): one collapsible group per folder, a
// zip per group where there is one, and a name filter across all groups.
async function loadGoldenBraidFiles() {
  const el = document.querySelector("[data-goldenbraid-files]");
  if (!el) return;
  let m;
  try { m = await fetch("/assets/goldenbraid/manifest.json").then((r) => r.json()); }
  catch { el.innerHTML = `<p class="notice muted">GoldenBraid files are unavailable right now.</p>`; return; }
  const href = (p) => "/assets/" + p.split("/").map(encodeURIComponent).join("/");
  const total = m.groups.reduce((n, g) => n + g.count, 0);
  el.innerHTML = `
    <p class="downloads-blurb">${escapeHtml(m.credit)} ${total.toLocaleString()} plasmid maps as ${escapeHtml(m.format)} The plasmids themselves can be ordered from the <a class="text-link" href="/stock-center">Stock Center</a>.</p>
    <div class="form-field" style="max-width:420px;margin:0 0 10px"><input type="search" data-gb-filter placeholder="Filter files by name, e.g. mNeonGreen or act15p" aria-label="Filter GoldenBraid files"></div>
    ${m.groups.map((g) => `
      <details class="gb-group" data-gb-group>
        <summary><strong>${escapeHtml(g.title)}</strong> <span class="muted">· <span data-gb-count>${g.count}</span> files · ${fmtBytes(g.bytes)}</span></summary>
        <p class="downloads-blurb" style="margin:6px 0">${escapeHtml(g.blurb)}${g.zip ? ` <a class="downloads-file" href="${href(g.zip.path)}" download>Download all (zip) <span class="downloads-size">${fmtBytes(g.zip.bytes)}</span></a>` : ""}</p>
        <ul class="gb-files">${g.files.map((f) => `<li data-gb-name="${escapeHtml(f.name.toLowerCase())}"><a class="text-link" href="${href(f.path)}" download>${escapeHtml(f.name)}</a> <span class="downloads-size">${fmtBytes(f.bytes)}</span></li>`).join("")}</ul>
      </details>`).join("")}`;
  const filter = el.querySelector("[data-gb-filter]");
  filter.addEventListener("input", () => {
    const q = filter.value.trim().toLowerCase();
    for (const grp of el.querySelectorAll("[data-gb-group]")) {
      let shown = 0;
      for (const li of grp.querySelectorAll("[data-gb-name]")) {
        const hit = !q || li.dataset.gbName.includes(q);
        li.hidden = !hit;
        if (hit) shown++;
      }
      grp.querySelector("[data-gb-count]").textContent = q ? `${shown} of ${grp.querySelectorAll("[data-gb-name]").length}` : grp.querySelectorAll("[data-gb-name]").length;
      grp.hidden = !!q && !shown;
      grp.open = !!q && shown > 0;
    }
  });
}

// Per-genome assembly FASTA + GFF3 downloads, from the genome manifest. One row
// per genome with pill file links, styled like the rest of the Downloads page.
async function loadGenomeAssemblies() {
  const el = document.querySelector("[data-genome-assemblies]");
  if (!el) return;
  let manifest;
  try { manifest = await fetch("/assets/downloads_manifest.json").then((r) => r.json()); }
  catch { el.innerHTML = `<p class="notice muted">Genome downloads are unavailable right now.</p>`; return; }
  const fileLabel = (t) => /GFF/i.test(t) ? "GFF3"
    : /protein/i.test(t) ? "Proteins (AA)"
    : /CDS/i.test(t) ? "CDS (nt)"
    : /RefSeq/i.test(t) ? "RefSeq FASTA" : "FASTA";
  const assemblyTag = (sp) => !sp.assembly ? ""
    : sp.assembly === "GenBank pending" ? ` <span style="color:var(--muted,#9ca3af);font-size:0.8125rem">(GenBank pending)</span>`
    : ` <a class="text-link" href="https://www.ncbi.nlm.nih.gov/datasets/genome/${encodeURIComponent(sp.assembly)}/" target="_blank" rel="noopener" style="font-size:0.8125rem">${escapeHtml(sp.assembly)}</a>`;
  const row = (sp) => `<li>
      <span class="downloads-desc"><strong>${escapeHtml(sp.label)}</strong>${assemblyTag(sp)}</span>
      <span class="downloads-files">${(sp.files || []).map((f) => {
        // CDS/protein FASTAs are stored .fasta.gz but served decompressed as
        // .fasta (see serve.py); name the download .fasta so it opens directly.
        const dl = /_(cds|proteins)\.fasta\.gz$/.test(f.url || "")
          ? ` download="${escapeHtml(f.url.split("/").pop().replace(/\.gz$/, ""))}"` : " download";
        return `<a class="downloads-file" href="${escapeHtml(f.url)}"${dl} title="${escapeHtml(f.name)} · ${escapeHtml(formatBytes(f.size))}">${escapeHtml(fileLabel(f.type))}</a>`;
      }).join("")}</span>
    </li>`;
  const species = manifest.filter((sp) => sp.group !== "isolate");
  const isolates = manifest.filter((sp) => sp.group === "isolate");
  el.innerHTML =
    `<ul class="downloads-list">${species.map(row).join("")}</ul>` +
    (isolates.length ? `<h4 style="margin:16px 0 6px">D. discoideum wild isolates</h4><ul class="downloads-list">${isolates.map(row).join("")}</ul>` : "");
}

async function loadChangelog() {
  const el = document.querySelector("[data-changelog]");
  if (!el) return;
  let data;
  try { data = await fetch("/assets/changelog.json").then((r) => r.json()); }
  catch { el.innerHTML = `<p class="notice muted">Version history is unavailable right now.</p>`; return; }
  const vs = data.versions || [];
  if (!vs.length) { el.innerHTML = `<p class="notice muted">No version history yet.</p>`; return; }
  const row = (v) => `<li style="display:flex;gap:12px;align-items:baseline;padding:5px 0;border-bottom:1px solid var(--line,#eef2f3)">
      <span style="min-width:48px;font-weight:600;font-variant-numeric:tabular-nums">v${escapeHtml(v.version)}</span>
      <span style="min-width:88px;color:var(--muted,#6b7280);font-size:0.8125rem">${escapeHtml(v.date)}</span>
      <span>${escapeHtml(v.summary)}</span></li>`;
  const recent = vs.slice(0, 10), older = vs.slice(10);
  el.innerHTML = `
    <ul style="list-style:none;padding:0;margin:0;font-size:0.875rem">${recent.map(row).join("")}</ul>
    ${older.length ? `<details style="margin-top:8px">
      <summary style="cursor:pointer;font-size:0.875rem;color:var(--link,#0b62c4)">Show ${older.length} earlier versions</summary>
      <ul style="list-style:none;padding:0;margin:8px 0 0;font-size:0.875rem">${older.map(row).join("")}</ul>
    </details>` : ""}`;
}

async function loadDownloads() {
  const el = document.querySelector("[data-downloads]");
  if (!el) return;
  let data;
  try {
    data = await fetch("/assets/dictybase-downloads/manifest.json").then((r) => r.json());
  } catch {
    el.innerHTML = `<p class="notice">Downloads are unavailable right now.</p>`;
    return;
  }
  el.innerHTML = `
    <nav class="downloads-toc" aria-label="Download sections">
      ${data.sections.map((s) => `<a class="text-link" href="#${downloadsSlug(s.title)}">${escapeHtml(s.title)}</a>`).join("")}
    </nav>
    ${data.sections.map((s) => `
      <section class="data-block downloads-section" id="${downloadsSlug(s.title)}">
        <h3>${escapeHtml(s.title)}</h3>
        ${s.blurb ? `<p class="downloads-blurb">${escapeHtml(s.blurb)}</p>` : ""}
        <ul class="downloads-list">
          ${s.items.map((it) => `
            <li>
              <span class="downloads-desc">${escapeHtml(it.desc)}</span>
              <span class="downloads-files">
                ${it.files.map((f) => `<a class="downloads-file" href="/assets/${escapeHtml(f.path)}" download>${escapeHtml(f.label)}${f.bytes ? ` <span class="downloads-size">${fmtBytes(f.bytes)}</span>` : ""}</a>`).join("")}
              </span>
            </li>`).join("")}
        </ul>
      </section>`).join("")}
    <p class="research-note">Mirrored from dictyBase's Downloads page${data.total_bytes ? ` · ${fmtBytes(data.total_bytes)} total` : ""}. Files retain dictyBase's terms of use.</p>`;
  if (window.location.hash) {
    const target = el.querySelector(window.location.hash);
    if (target) requestAnimationFrame(() => target.scrollIntoView());
  }
}

function openNumbers(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/numbers");
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">About</p>
          <h2>dictyBase by the numbers</h2>
          <p>What the resource holds today, counted live from the same data the site serves. See <a class="text-link" href="/data">Data &amp; sources</a> for provenance, or <a class="text-link" href="/tools/api">the API</a> to pull these yourself.</p>
        </div>
      </header>
      <div class="record-body">
        <div data-numbers><p class="notice muted"><span class="spinner" aria-hidden="true"></span>Counting…</p></div>
      </div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  loadNumbers();
}

async function loadNumbers() {
  const host = document.querySelector("[data-numbers]");
  if (!host) return;
  let ds;
  try { ds = await (await fetch("/api/data-status")).json(); }
  catch { host.innerHTML = `<p class="notice">Could not load the numbers right now.</p>`; return; }
  const rows = (ds && ds.datasets) || [];
  const find = (frag) => rows.find((d) => (d.label || "").toLowerCase().includes(frag));
  const rec = (frag) => { const r = find(frag); return r && r.records != null ? Number(r.records) : null; };
  // KEGG maps are named in the Pathways label ("Pathways — 131 KEGG maps").
  const kegg = find("pathway");
  const keggMaps = kegg && /([\d,]+)\s*KEGG maps/i.test(kegg.label) ? RegExp.$1.replace(/,/g, "") : null;
  const cards = [
    ["Genes", rec("gene catalog"), "protein-coding & RNA genes"],
    ["Sequenced genomes", rec("genome assembl"), "dictyostelid assemblies"],
    ["GO annotations", rec("go annotation"), "across 8,659 genes"],
    ["Human orthologs", rec("human ortholog"), "genes with an assigned ortholog"],
    ["Disease-linked genes", null, "via human orthologs"],
    ["Phenotype genes", rec("phenotype"), "with curated mutant phenotypes"],
    ["Protein domains", rec("protein domain"), "InterPro / Pfam architectures"],
    ["KEGG pathways", keggMaps ? Number(keggMaps) : null, `${(rec("pathway") || 0).toLocaleString()} genes mapped`],
    ["Stock catalog", rec("stock catalog"), "strains & plasmids to order"],
  ].filter(([, n]) => n != null);
  // Disease-linked count isn't a data-status record; derive it is not available here, so drop if unknown.
  const grid = cards.map(([label, n, sub]) => `
    <div style="background:var(--soft,#f1f5f4);border-radius:12px;padding:18px 16px;text-align:center">
      <div style="font-size:2rem;font-weight:700;color:var(--teal-dark,#0a4f47);line-height:1.1">${Number(n).toLocaleString()}</div>
      <div style="font-weight:600;margin-top:4px">${escapeHtml(label)}</div>
      <div style="font-size:0.8125rem;color:var(--muted,#6b7280);margin-top:2px">${escapeHtml(sub)}</div>
    </div>`).join("");
  host.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px">${grid}</div>
    <p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:14px">Counts come straight from <code>/api/data-status</code> and update whenever the data is refreshed.</p>`;
}

function openGomerPage(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/gomer");
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Community</p>
          <h2>Gomer Lab annotations <span class="src-badge src-curated" title="Community-contributed; not yet curator-reviewed">community · unreviewed</span></h2>
          <p>Structural and functional predictions contributed by the <strong>Gomer Lab</strong> (Richard Gomer, Texas A&amp;M University): per-protein BLAST hits, structure-based functional analogs, InterPro domains, and STRING coexpression. Provisional — not yet curator-reviewed. Click a gene to open its full annotation.</p>
        </div>
      </header>
      <div class="record-body">
        <div class="form-field" style="margin:0 0 12px">
          <input type="search" id="gomer-search" placeholder="Filter by gene, annotator, or predicted function…" autocomplete="off" aria-label="Filter Gomer annotations">
        </div>
        <div data-gomer-list>${loadingHTML("Loading annotations…")}</div>
      </div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  loadGomerPage();
}

async function loadGomerPage() {
  const host = document.querySelector("[data-gomer-list]");
  if (!host) return;
  let data;
  try { data = await ensureGomerAnnotations(); }
  catch { host.innerHTML = `<p class="notice">Could not load annotations right now.</p>`; return; }
  const rows = Object.entries(data).filter(([k]) => /^DDB_G\d+$/.test(k)).map(([ddb, rec]) => {
    const g = geneIndex.find((x) => normalize(x.id) === normalize(ddb) || normalize(x.veupath || "") === normalize(ddb));
    const symbol = (g && g.symbol && !/^DDB_G\d+$/i.test(g.symbol)) ? g.symbol : ddb;
    const who = String(rec.annotator || "").replace(/^\(([^()]*)\)$/, "$1").trim();
    const fn = (rec.analogs && rec.analogs[0]) || (rec.go && rec.go[0]) || (rec.blast && rec.blast[0]) || "";
    return { ddb, symbol, chr: rec.chromosome, who, fn, hay: `${symbol} ${ddb} ${who} ${fn}`.toLowerCase() };
  }).sort((a, b) => a.symbol.localeCompare(b.symbol));

  const render = (q) => {
    const list = q ? rows.filter((r) => r.hay.includes(q.toLowerCase())) : rows;
    const td = "padding:8px 10px";
    const body = list.map((r) => `
      <tr style="border-top:1px solid var(--line,#eef2f3)">
        <td style="${td}"><a class="text-link" href="/gene/${encodeURIComponent(r.symbol)}">${escapeHtml(r.symbol)}</a></td>
        <td style="${td};color:var(--muted,#6b7280);white-space:nowrap">Chr ${escapeHtml(String(r.chr ?? "—"))}</td>
        <td style="${td};color:var(--muted,#6b7280)">${escapeHtml(r.who || "—")}</td>
        <td style="${td};font-size:0.8125rem">${escapeHtml((r.fn || "").slice(0, 90))}</td>
      </tr>`).join("");
    host.innerHTML = `
      <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 8px">${list.length} of ${rows.length} annotated proteins${q ? " (filtered)" : ""}.</p>
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.875rem">
        <thead><tr style="text-align:left;color:var(--muted,#6b7280);font-size:0.72rem;text-transform:uppercase;letter-spacing:.05em">
          <th style="padding:6px 10px">Gene</th><th style="padding:6px 10px">Chr</th><th style="padding:6px 10px">Annotator</th><th style="padding:6px 10px">Top predicted function</th>
        </tr></thead>
        <tbody>${body || `<tr><td colspan="4" style="padding:12px;color:var(--muted,#6b7280)">No matches.</td></tr>`}</tbody>
      </table></div>`;
  };
  render("");
  const search = document.getElementById("gomer-search");
  if (search) search.addEventListener("input", (e) => render(e.target.value.trim()));
}

// Cell-tracking tool page: TrackMaxima (Fiji plugin) + the Chemotaxis Excel
// template, contributed by David Knecht. Fully static content — the two
// downloads live under /assets/tools/cell-tracking/ (whitelisted in serve.py).
function openCellTracking(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/tools/cell-tracking");
  if (!toolsShell) return;
  const dlBtn = "display:inline-flex;align-items:center;gap:8px;padding:10px 14px;border:1px solid var(--line,#d7dee3);border-radius:8px;background:var(--surface,#fff);font-weight:600;text-decoration:none;color:inherit";
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Research tool</p>
        <h2>Cell tracking</h2>
        <p>Two tools that work together to track cell motility and chemotaxis in time-lapse
        image sequences: <strong>TrackMaxima</strong>, a Fiji/ImageJ plugin that automatically
        follows cell positions frame by frame, and a <strong>Chemotaxis Excel template</strong>
        that turns those positions into speed, directionality, and spider (rose) plots.</p>
        <p style="font-size:0.875rem;color:var(--muted,#6b7280)">Developed by Dr. Douwe Veltman in
        <a class="text-link" href="https://www.crm.ed.ac.uk/research/group/insall-lab" target="_blank" rel="noopener">Robert Insall</a>'s
        lab at the Beatson Institute, Glasgow, and shared with the Dictyostelium community by
        <strong>Dr. David Knecht</strong> (Emeritus Professor, University of Connecticut) with Prof. Insall's permission.</p>
      </div></header>
      <div class="record-body">

        <div class="data-block">
          <h3>Downloads</h3>
          <div style="display:flex;flex-wrap:wrap;gap:12px;margin:8px 0 6px">
            <a style="${dlBtn}" href="/assets/tools/cell-tracking/TrackMaxima_IJ2.jar" download>
              &#8681; TrackMaxima plugin <span style="font-weight:400;color:var(--muted,#6b7280)">· .jar · 113&nbsp;KB</span></a>
            <a style="${dlBtn}" href="/assets/tools/cell-tracking/Chemotaxis_template_v16.xlsm" download>
              &#8681; Chemotaxis template v16 <span style="font-weight:400;color:var(--muted,#6b7280)">· .xlsm · 251&nbsp;KB</span></a>
          </div>
          <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:6px 0 0">
            The template is a macro-enabled workbook — choose <em>Enable Macros</em> when Excel prompts.</p>
        </div>

        <div class="data-block">
          <h3>What it does</h3>
          <p>TrackMaxima detects cell centroids in each frame and links them into tracks. It is
          highly configurable and works well on phase-contrast images (and other image types).
          You then paste the track table into the Chemotaxis template, whose macros split the data
          by cell, compute speed and directionality, and draw the plots. The two tools also accept
          tracks from the <em>mTrackJ</em> ImageJ plugin.</p>
          <p style="font-size:0.875rem"><strong>You will need:</strong> Fiji/ImageJ, and Excel with macros enabled.</p>
        </div>

        <div class="data-block">
          <h3>Install the plugin</h3>
          <ol class="steps">
            <li>Download <code>TrackMaxima_IJ2.jar</code> above.</li>
            <li>Locate your Fiji <code>plugins</code> folder. On macOS, control-click Fiji &rarr; <em>Show Package Contents</em>, then open the <code>plugins</code> folder.</li>
            <li>Move <code>TrackMaxima_IJ2.jar</code> into that <code>plugins</code> folder and start (or restart) Fiji.</li>
          </ol>
        </div>

        <div class="data-block">
          <h3>Track cells in Fiji</h3>
          <ol class="steps">
            <li>Open your image sequence (<em>File &rarr; Import &rarr; Image Sequence</em>, or <em>Open</em>).</li>
            <li>Check <em>Image &rarr; Properties</em> and confirm the frame interval and pixel size are correct. <strong>Use whole units</strong> (e.g. 30 seconds, not 0.5 minutes) — fractional time is the most common cause of errors later.</li>
            <li>Run <em>Plugins &rarr; Beatson &rarr; Track Maxima</em>. Cross-hairs mark what TrackMaxima thinks are cell centroids.</li>
            <li>Adjust the settings to optimize detection. Tags update when you change a value and then click into another field. Improving contrast first (<em>Image &rarr; Adjust &rarr; Brightness/Contrast</em>) helps. Use the min/max speed and minimum-frames settings to screen out junk.</li>
            <li>Click <strong>Track</strong>. When it finishes, use the <em>Overlay</em> tab to review the tracks. Tracks are written onto the image, so to redo, close the file, reopen the data, and try again.</li>
            <li>When satisfied, click <strong>Display Full Track Table</strong>, select all (&#8984;A on Mac), and copy the full results table (not the summary).</li>
          </ol>
          <p style="font-size:0.8125rem;color:var(--muted,#6b7280)">Close and reopen the plugin between stacks. Knecht's typical phase-contrast settings: Light objects · Threshold 14 · Blur 5 · Median Subtraction on · Max missing frames 1 · Max speed 30 · Min speed 0.5 · Min frames 10.</p>
        </div>

        <div class="data-block">
          <h3>Quantify and plot in Excel</h3>
          <ol class="steps">
            <li>Open a new workbook from the template (<em>File &rarr; New from Template &rarr; Chemotaxis template v16</em>, enabling macros). Cell <code>A4</code> should be selected.</li>
            <li>Paste the results. The column headers should land in row 4 with the data below. If headers are missing, in Fiji set <em>Edit &rarr; Options &rarr; Input/Output &rarr; Copy Column Headers</em> and re-copy.</li>
            <li>Click <strong>Extract the Units</strong> — it reads the frame interval and micron calibration from your pasted data.</li>
            <li>Go to the <strong>Timecourse</strong> tab and click <strong>Calculate this Sheet</strong>. It sorts the data by cell, computes speeds, and builds a summary of average speed. It also computes <strong>cos&nbsp;&theta;</strong>, a chemotactic index.</li>
            <li>Go to the <strong>Spider Plots</strong> tab and click <strong>Calculate this sheet</strong> to draw the rose/spider plots.</li>
          </ol>
          <p style="font-size:0.8125rem;color:var(--muted,#6b7280)"><strong>cos&nbsp;&theta;</strong> measures how directional the movement is. Track with cells moving to the <em>right</em> (rotate the image first if needed): rightward = angle 0 = cos&nbsp;&theta; of 1; against the gradient = &minus;1; orthogonal = 0. If a macro reports that something went wrong, the usual culprit is fractional time units — retrack with whole-unit Properties.</p>
        </div>

        <div class="data-block">
          <h3>Questions</h3>
          <p>Dr. David Knecht (Emeritus Professor, University of Connecticut) is the most experienced
          user of these tools and has offered to answer questions from the community. Reach him at
          <a class="text-link" href="mailto:david.knecht@uconn.edu">david.knecht@uconn.edu</a>.</p>
        </div>

        <p style="font-size:0.8125rem;color:var(--muted,#6b7280);border-top:1px solid var(--line,#eef2f3);padding-top:12px">
          Tools developed by Dr. Douwe Veltman (Insall lab, Beatson Institute, Glasgow), posted with
          Prof. Robert Insall's permission and contributed by Dr. David Knecht (University of Connecticut).
          Please credit them accordingly in publications.</p>
      </div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
}

function openCite(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/cite");
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Citation</p>
        <h2>How to cite dictyBase</h2>
        <p>If this resource supported your work, please cite the data release below. Individual gene records also carry a “Cite this page” link.</p>
      </div></header>
      <div class="record-body"><div data-cite><p class="notice muted"><span class="spinner" aria-hidden="true"></span>Loading release info…</p></div></div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  loadCite();
}

async function loadCite() {
  const el = document.querySelector("[data-cite]");
  if (!el) return;
  let m = {};
  try { m = await (await fetch("/api/version")).json(); } catch { /* fall back to placeholders */ }
  const year = (m.released || "2026").slice(0, 4);
  const url = m.url || location.origin;
  const ref = m.doi ? `https://doi.org/${m.doi}` : url;
  const citation = `${m.authors || "dictyBase contributors"} (${year}). ${m.title || "dictyBase"} (version ${m.version || "—"}) [Data set]. ${m.publisher || ""}. ${ref}`.replace(/\s+\./g, ".");
  const bibtex = `@misc{dictyatduke_${year},
  title   = {${m.title || "dictyBase"}},
  author  = {{${m.authors || "dictyBase contributors"}}},
  year    = {${year}},
  version = {${m.version || ""}},
${m.doi ? `  doi     = {${m.doi}},\n` : ""}  url     = {${url}},
  note    = {${m.publisher || ""}}
}`;
  el.innerHTML = `
    <div class="data-block">
      <div class="kv" style="font-size:0.9375rem">
        <span>Release</span><strong>${escapeHtml(m.version || "—")}</strong>
        <span>Released</span><strong>${escapeHtml(m.released || "—")}</strong>
        <span>Data last updated</span><strong>${escapeHtml(m.data_updated || "—")}</strong>
        <span>DOI</span><strong>${m.doi ? `<a class="text-link" href="https://doi.org/${escapeHtml(m.doi)}" target="_blank" rel="noopener">${escapeHtml(m.doi)}</a>` : `<span style="color:var(--muted,#6b7280)">pending — minted via Zenodo on the first tagged release</span>`}</strong>
      </div>
    </div>
    <h3 style="margin-top:18px">Cite this release</h3>
    <p style="font-size:0.9375rem;background:var(--soft,#f1f5f4);border-radius:8px;padding:12px 14px;margin:0">${escapeHtml(citation)}</p>
    <h3 style="margin-top:18px">BibTeX</h3>
    <textarea readonly aria-label="BibTeX citation (click to select)" rows="9" onclick="this.select()" style="width:100%;font-family:ui-monospace,Menlo,monospace;font-size:0.8125rem;${FIELD};resize:vertical">${escapeHtml(bibtex)}</textarea>
    <h3 style="margin-top:18px">Citing the data sources</h3>
    <p style="font-size:0.9375rem">dictyBase aggregates and re-presents data from dictyBase (Basu et al. 2015), UniProt, NCBI, EBI, OMA, RCSB, and KEGG. The <em>D. discoideum</em> wild-isolate genomes (and the <em>D. citrinum</em> / <em>D. dimigraforme</em> assemblies) are from Holland*, Ahmed* et al. 2025, <a class="text-link" href="https://www.pnas.org/doi/10.1073/pnas.2520843122" target="_blank" rel="noopener">PNAS</a> (CC BY 4.0; * equal contribution). Please also cite the primary source relevant to the data you used — each gene record links them. ${escapeHtml(m.license || "")}</p>`;
}

async function loadDataStatus() {
  const el = document.querySelector("[data-data-status]");
  if (!el) return;
  try {
    const data = await (await fetch("/api/data-status")).json();
    el.innerHTML = `
      <div class="data-block">
        <table style="width:100%;border-collapse:collapse;font-size:0.9375rem">
          <thead><tr style="text-align:left;color:var(--muted,#6b7280);font-size:0.75rem;text-transform:uppercase;letter-spacing:.05em">
            <th style="padding:8px 10px">Dataset</th><th style="padding:8px 10px">Source</th><th style="padding:8px 10px">License</th><th style="padding:8px 10px;text-align:right">Records</th><th style="padding:8px 10px">Updated</th>
          </tr></thead>
          <tbody>
            ${data.datasets.map((d) => `<tr style="border-top:1px solid var(--line,#e5e7eb)">
              <td style="padding:10px"><strong>${escapeHtml(d.label)}</strong></td>
              <td style="padding:10px;color:var(--muted,#6b7280)">${d.url ? `<a class="text-link" href="${escapeHtml(d.url)}" target="_blank" rel="noopener">${escapeHtml(d.source)}</a>` : escapeHtml(d.source)}</td>
              <td style="padding:10px;color:var(--muted,#6b7280);white-space:nowrap">${escapeHtml(d.license || "—")}</td>
              <td style="padding:10px;text-align:right">${d.records != null ? Number(d.records).toLocaleString() : "—"}</td>
              <td style="padding:10px;white-space:nowrap">${escapeHtml(d.updated || "—")}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:10px">dictyBase re-presents these sources with attribution under their respective licenses; it is not the authoritative curator. Dates reflect the last local refresh (via <code>scripts/build_data.py</code>).</p>`;
  } catch {
    el.innerHTML = `<p class="notice">Could not load data status.</p>`;
  }
}

// --- dictyBase curated corpus ---
let dictyCorpus = null;

async function ensureDictyCorpus() {
  if (dictyCorpus) return dictyCorpus;
  const res = await fetch("/assets/dictybase_corpus.json");
  if (!res.ok) throw new Error("Corpus not available");
  dictyCorpus = await res.json();
  return dictyCorpus;
}

async function enrichGeneFromCorpus(gene) {
  const ddb = gene.veupath;
  if (!ddb) return gene;
  try {
    const enriched = { ...gene };
    try {
      const annot = await fetchGeneAnnot(ddb);
      if (annot) enriched._annot = annot;
    } catch { /* annotations optional */ }
    // The curated reference PMIDs live on the /api/gene record (the inline links
    // are stripped from the served summary text), so carry them onto the gene
    // object for the Literature tab's curated-references section.
    try {
      const rec = await fetch(`/api/gene/${encodeURIComponent(ddb)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (rec && Array.isArray(rec.references)) enriched.references = rec.references;
    } catch { /* references optional */ }
    try {
      const corpus = await ensureDictyCorpus();
      const entry = corpus[ddb];
      if (entry) {
        if (entry.summary && (!enriched.summary || enriched.summary === enriched.name)) {
          enriched.summary = entry.summary;
        }
        if (entry.phenotypes?.length && enriched.phenotypes?.length === 0) {
          enriched.phenotypes = entry.phenotypes.map(([term, note, pmid]) =>
            [term, [note, pmid ? `PMID:${pmid}` : ""].filter(Boolean).join(" ")]
          );
        }
        if (entry.curator) enriched._curator = entry.curator;
        if (entry.note) enriched._curatorNote = entry.note;
      }
    } catch { /* corpus optional */ }
    // Curator nomenclature override (dictyBase is the naming authority): apply a
    // curated symbol and merge curated synonyms into the record.
    try {
      const cu = await fetch(`/api/gene-curation?ddb=${encodeURIComponent(ddb)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (cu && (cu.symbol || (cu.synonyms && cu.synonyms.length))) {
        const merged = (enriched.synonyms || []).slice();
        if (cu.symbol && cu.symbol !== enriched.symbol) {
          if (enriched.symbol) merged.push(enriched.symbol);
          enriched.symbol = cu.symbol;
        }
        (cu.synonyms || []).forEach((s) => { if (s && !merged.includes(s)) merged.push(s); });
        if (merged.length) enriched.synonyms = merged;
      }
    } catch { /* curation overlay optional */ }
    // Fallback: imported dictyBase legacy gene-product description (badged), used
    // ONLY where we have no real curated summary of our own.
    try {
      const leg = (await ensureLegacyDescriptions())[ddb];
      if (leg && leg.description) {
        const cur = (enriched.summary || "").trim();
        if (!cur || cur === enriched.name || isCuratorNote(cur)) {
          enriched.summary = leg.description;
          enriched._legacySummary = true;
        }
      }
    } catch { /* legacy layer optional */ }
    return enriched;
  } catch {
    return gene;
  }
}

// --- Phenotypes (dictyBase mutant-strain curation) ---
let phenotypeData = null;

async function ensurePhenotypeData() {
  if (phenotypeData) return phenotypeData;
  const res = await fetch("/assets/phenotypes.json");
  if (!res.ok) throw new Error("Phenotype data not available");
  phenotypeData = await res.json();
  return phenotypeData;
}

async function loadPhenotypes(gene) {
  const container = document.querySelector("[data-phenotype-results]");
  if (!container) return;
  const ddb = gene.veupath || gene.ddb || "";
  try {
    const [data, geneApi, curation] = await Promise.all([
      ddb ? ensurePhenotypeData() : null,
      ddb ? fetch(`/api/gene/${encodeURIComponent(ddb)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null,
      ddb ? fetch(`/api/gene-curation?ddb=${encodeURIComponent(ddb)}`).then((r) => (r.ok ? r.json() : null)).catch(() => null) : null,
    ]);
    if (state.activeGene !== gene || state.activeTab !== "Phenotypes") return;
    await ensureScreen();
    if (state.activeGene !== gene || state.activeTab !== "Phenotypes") return;
    const screenBlock = screenGeneBlock(ddb);
    const curatedPh = (curation && curation.curated_phenotypes) || [];
    const rows = curatedPh.concat((data && data[ddb]) || []);
    const curatedSet = new Set(curatedPh.map((r) => r[0] + "|" + (r[2] || "")));
    const strains = (geneApi && geneApi.strains) || [];
    const strainLine = strains.length
      ? `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 12px">Mutant strain${strains.length === 1 ? "" : "s"}: ${strains.map((s) => `<a class="text-link" href="/strain/${encodeURIComponent(s)}">${escapeHtml(s)}</a>`).join(", ")}</p>`
      : "";
    if (rows.length) {
      // A negative result (tested, no change) is real curation, but it is not a
      // phenotype of the mutant. Mixing the two makes a gene look like it has
      // defects it does not have, so negatives get their own collapsed section.
      const isNegative = (r) => r[4] === true || r[4] === "negative";
      const positives = rows.filter((r) => !isNegative(r));
      const negatives = rows.filter(isNegative);
      const phLine = ([term, cond, pmid, note]) => {
        const cleanNote = String(note || "").replace(/\s*\[strain ID:[^\]]*\]/gi, "").trim();
        const detail = [cond, cleanNote].filter(Boolean).map(escapeHtml).join(" · ");
        const ref = pmid ? `<a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(pmid)}/" target="_blank" rel="noopener">PMID ${escapeHtml(pmid)}</a>` : "";
        const curated = curatedSet.has(term + "|" + (pmid || "")) ? ` <span class="curation-link" style="cursor:default" title="Curated at dictyBase">curated</span>` : "";
        return `<li><strong>${escapeHtml(term)}${curated}</strong><span>${[detail, ref].filter(Boolean).join(" · ") || "&nbsp;"}</span></li>`;
      };
      const negativeBlock = negatives.length ? `
        <details class="pheno-negatives" style="margin-top:16px;border:1px solid var(--line,#e5e9ee);border-radius:8px;padding:8px 12px">
          <summary style="cursor:pointer;font-size:0.875rem;font-weight:600">Negative findings <span class="muted" style="font-weight:400">(${negatives.length})</span></summary>
          <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:8px 0 10px">Things a paper tested in this mutant and found <strong>unchanged</strong>. These are not phenotypes; they are recorded so the experiment does not have to be repeated.</p>
          <ul class="list">${negatives.map(phLine).join("")}</ul>
        </details>` : "";
      container.innerHTML = strainLine + (positives.length ? `
        <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 12px">${positives.length} curated phenotype${positives.length === 1 ? "" : "s"} from dictyBase mutant strains.</p>
        <ul class="list">${positives.map(phLine).join("")}</ul>`
        : `<p class="notice muted">No abnormal phenotypes recorded for ${escapeHtml(gene.symbol)} yet.</p>`) + negativeBlock + screenBlock;
      return;
    }
    if (gene.phenotypes && gene.phenotypes.length) {
      container.innerHTML = strainLine + `<ul class="list">${gene.phenotypes.map(([term, detail]) =>
        `<li><strong>${escapeHtml(term)}</strong><span>${escapeHtml(detail || "")}</span></li>`).join("")}</ul>` + screenBlock;
      return;
    }
    container.innerHTML = strainLine
      + (screenBlock ? "" : `<p class="notice muted">No curated phenotypes recorded for ${escapeHtml(gene.symbol)} yet.</p>`)
      + screenBlock;
  } catch {
    container.innerHTML = `<p class="notice">Phenotypes could not be loaded right now.</p>`;
  }
}

// --- RNAseq expression (Rosengarten et al. 2015 filter-development time course) ---
let rnaseqData = null;
const TP_KEYS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24];
const TP_LABELS = TP_KEYS.map((h) => `${h}h`);

async function ensureRNAseqData() {
  if (rnaseqData) return rnaseqData;
  const res = await fetch("/assets/rnaseq_rosengarten.json");
  if (!res.ok) throw new Error("RNAseq data not available");
  rnaseqData = await res.json();
  return rnaseqData;
}

// Chromosome-2 duplication: near-identical duplicate copies (X-1/X-2) can't be
// told apart by RNA-seq, so one copy carries the reads and the other looks empty.
// This maps the empty copy -> its expressed sibling so both show the same profile.
let dupExprMap = null;
async function ensureDupExpression() {
  if (dupExprMap) return dupExprMap;
  try {
    const res = await fetch("/assets/dup_expression.json");
    dupExprMap = res.ok ? await res.json() : {};
  } catch { dupExprMap = {}; }
  return dupExprMap;
}

// Bidirectional map of the chromosome-2 duplication pairs: every gene in the
// duplicated segment -> the DDB id of its near-identical duplicate copy.
let dupPartners = null;
async function ensureDupPartners() {
  if (dupPartners) return dupPartners;
  const dup = await ensureDupExpression();
  const m = Object.create(null);
  for (const [ddb, v] of Object.entries(dup)) {
    if (ddb.startsWith("_") || !v || !v.from) continue;
    if (!m[ddb]) m[ddb] = v.from;
    if (!m[v.from]) m[v.from] = ddb;
  }
  dupPartners = m;
  return m;
}

// A prominent flag on the gene record for genes in the AX4 chromosome-2
// duplication (reviewer request: outsiders should see this clearly, e.g. carA).
async function loadChr2DupFlag(gene) {
  const el = document.querySelector("[data-chr2-dup]");
  if (!el) return;
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  if (!/^DDB_G\d+$/.test(ddb)) return;
  const partnerDdb = (await ensureDupPartners())[ddb];
  if (!partnerDdb || state.activeGene !== gene) return;
  const partner = geneIndex.find((g) => g.id === partnerDdb);
  const label = (partner && partner.symbol) || partnerDdb;
  el.innerHTML = `<div style="border-left:3px solid #b45309;background:#fffbeb;color:#7c2d12;padding:9px 12px;border-radius:6px;font-size:.8125rem;line-height:1.5">
    <strong>⚠ Chromosome 2 duplication (AX4).</strong> This gene lies in the segment of chromosome 2 that is duplicated in the AX4 reference strain, so it has a near-identical duplicate copy: <a class="text-link curated-xref" data-ddb-ref="${escapeHtml(partnerDdb)}" href="/gene/${encodeURIComponent(label)}">${escapeHtml(label)}</a>. Short-read data (RNA-seq, variant calls) usually cannot tell the two copies apart, so read-based results and some analyses may reflect both copies together.</div>`;
}

// Subcellular spatial proteomics. The module lives in /spatial and knows nothing
// about this site; /spatial/adapters/dictybase/adapter.js is the bridge. It is
// loaded on demand, and everything stays hidden unless the server reports a
// dataset it is allowed to show.
// While the dataset is an unlisted preview this stays false: the page works at
// /tools/spatial for anyone given the address, but nothing on the site links to
// it, gene pages do not show its data, and no other page makes a spatial request.
// Set to true only when the dataset is cleared for public release.
const SPATIAL_LISTED = false;
let spatialAdapterPromise = null;
let spatialGeneMap = null;
function ensureSpatialAdapter() {
  if (window.DictySpatial) return Promise.resolve(window.DictySpatial);
  if (!spatialAdapterPromise) {
    spatialAdapterPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "/spatial/adapters/dictybase/adapter.js";
      s.onload = () => resolve(window.DictySpatial);
      s.onerror = () => { spatialAdapterPromise = null; reject(new Error("adapter not available")); };
      document.head.appendChild(s);
    });
  }
  return spatialAdapterPromise;
}
function spatialHost() {
  return {
    gene(ddb) {
      if (!spatialGeneMap || spatialGeneMap.size !== geneIndex.length) spatialGeneMap = new Map(geneIndex.map((g) => [g.id, g]));
      return spatialGeneMap.get(ddb) || null;
    },
    geneHref(ddb) {
      const g = this.gene(ddb);
      return g && g.symbol ? genePath(g) : `/gene/${encodeURIComponent(ddb)}`;
    },
  };
}
async function openSpatialTool() {
  try {
    const [adapter] = await Promise.all([ensureSpatialAdapter(), ensureGeneIndex()]);
    await adapter.openPage(toolsShell, spatialHost());
  } catch {
    toolsShell.innerHTML = `<article class="record-card research-card"><div class="record-body"><p>Spatial proteomics data are not available on this server.</p></div></article>`;
  }
}
async function loadSpatial(gene) {
  if (!SPATIAL_LISTED) return;
  const el = document.querySelector("[data-spatial]");
  if (!el) return;
  const ddb = (gene.veupath || gene.ddb || gene.id || "").toUpperCase();
  if (!/^DDB_G\d+$/.test(ddb)) return;
  try {
    const adapter = await ensureSpatialAdapter();
    const current = () => state.activeGene && state.activeGene.symbol === gene.symbol;
    if (!(await adapter.status()).available || !current()) return;
    const holder = document.createElement("div");
    const shown = await adapter.geneSection(holder, spatialHost(), ddb);
    if (shown && current() && el.isConnected) el.replaceChildren(holder);
  } catch { /* the gene page works without this section */ }
}
// Tool listings gain the explorer only when the server can show a dataset.
async function registerSpatialTool() {
  if (!SPATIAL_LISTED) return;
  try {
    const adapter = await ensureSpatialAdapter();
    const st = await adapter.status();
    if (!st.available) return;
    const blurb = `${st.counts.detected.toLocaleString()} detected protein groups assigned to subcellular compartments. Dataset under evaluation.`;
    const group = TOOLS_INDEX.find(([name]) => name === "Expression & function");
    if (group && !group[1].some((row) => row[1] === "/tools/spatial")) group[1].push(["Subcellular spatial proteomics", "/tools/spatial", blurb]);
    if (!CMDK_TARGETS.some((t) => t.href === "/tools/spatial")) {
      CMDK_TARGETS.push({ kind: "Tool", label: "Subcellular spatial proteomics", href: "/tools/spatial", sub: blurb, kw: "spatial proteomics localization compartment organelle fractionation svm" });
    }
    // menu entries are created here, not kept hidden in the page source, so an
    // unlisted preview leaves no trace in the HTML the site serves
    document.querySelectorAll('a.menu-option[href="/tools/heatstress"]').forEach((ref) => {
      if (ref.parentNode.querySelector("[data-spatial-nav]")) return;
      const a = document.createElement("a");
      a.className = "menu-option";
      a.href = "/tools/spatial";
      a.setAttribute("data-spatial-nav", "");
      const strong = document.createElement("strong");
      strong.textContent = "Subcellular spatial proteomics";
      const span = document.createElement("span");
      span.textContent = "Protein localization from subcellular fractionation.";
      a.append(strong, span);
      ref.parentNode.insertBefore(a, ref);
    });
  } catch { /* module not installed */ }
}

// In-situ hybridization spatial expression (Maeda et al. 2003): the prestalk
// cell subtype in which a gene is expressed, mapped from the study's cDNA clones.
let insituMap = null;
async function ensureInsitu() {
  if (insituMap) return insituMap;
  try {
    const res = await fetch("/assets/insitu_maeda.json");
    insituMap = res.ok ? await res.json() : {};
  } catch { insituMap = {}; }
  return insituMap;
}
async function loadInsitu(gene) {
  const el = document.querySelector("[data-insitu]");
  if (!el) return;
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  if (!/^DDB_G\d+$/.test(ddb)) return;
  const map = await ensureInsitu();
  const rec = map[ddb];
  if (!rec || state.activeGene !== gene) return;
  const meta = map._meta || {};
  const pmid = meta.pmid ? `<a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/${escapeHtml(meta.pmid)}/" target="_blank" rel="noopener">Maeda et al. 2003</a>` : "Maeda et al. 2003";
  el.innerHTML = `<div style="border-left:3px solid var(--teal,#0b746a);background:var(--soft,#e7eef7);color:var(--ink,#1f2937);padding:9px 12px;border-radius:6px;font-size:.8125rem;line-height:1.5">
    <strong>🧫 Spatial expression (in situ).</strong> Expressed in <strong>${escapeHtml(rec.subtype_label || rec.subtype)}</strong> cells of the developing slug. Whole-mount in situ hybridization, ${pmid}${rec.clone ? ` (clone ${escapeHtml(rec.clone)})` : ""}.</div>`;
}

// Third curation window: author-submitted curation awaiting curator approval.
// Shown provisionally so users see the author's comments before the curator acts.
async function loadAuthorCuration(gene) {
  const el = document.querySelector("[data-author-curation]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.innerHTML = ""; return; }
  let data;
  try { data = await fetch(`/api/author-curation?ddb=${encodeURIComponent(ddb)}`).then((r) => r.json()); }
  catch { annoTileSet(el, false); el.innerHTML = ""; return; }
  if (state.activeGene !== gene) return;
  const entries = (data && data.entries) || [];
  if (!entries.length) { annoTileSet(el, false); el.innerHTML = ""; return; }
  const esc = escapeHtml;
  const cards = entries.map((e) => {
    const cite = e.pmid
      ? `<a class="text-link" href="${esc(e.url || `https://pubmed.ncbi.nlm.nih.gov/${e.pmid}/`)}" target="_blank" rel="noopener">${esc(e.title || "PMID " + e.pmid)}</a>`
      : esc(e.title || "");
    const orc = e.orcid || {};
    const credit = orc.id
      ? ` <a class="text-link" href="https://orcid.org/${esc(orc.id)}" target="_blank" rel="noopener" title="${orc.verified ? "Verified through ORCID sign-in" : "ORCID iD supplied by the submitter"}">ORCID ${esc(orc.id)}</a>${orc.verified ? " ✓" : ""}`
      : "";
    const who = (e.submitter ? `submitted by ${esc(e.submitter)}` : "submitted by the paper's author") + credit;
    const line = (label, txt) => txt ? `<div style="margin:2px 0"><strong>${label}:</strong> ${esc(txt)}</div>` : "";
    const go = (e.go || []).map((x) => `${x.gene}: ${x.term} (${x.aspect})`).join("; ");
    const ph = (e.phenotypes || []).map((x) => `${x.phenotype}`).join("; ");
    const inx = (e.interactions || []).map((x) => `${x.gene_a} + ${x.gene_b} (${x.type})`).join("; ");
    return `<div style="border-left:3px solid #d97706;padding:6px 10px;margin:8px 0;background:#fffbeb;border-radius:0 6px 6px 0">
        <div style="font-size:0.8125rem;margin-bottom:2px">From ${cite} <span class="muted">— ${who}</span></div>
        ${line("What the paper shows this gene does", e.gene_summary)}
        ${line("GO", go)}
        ${line("Phenotypes", ph)}
        ${line("Interactions", inx)}
      </div>`;   // the author's note is deliberately absent: it is private to the curator
  }).join("");
  el.innerHTML = `
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 6px"><span style="font-size:0.7rem;font-weight:600;color:#92400e;background:#fef3c7;border:1px solid #fde68a;border-radius:10px;padding:1px 8px;margin-right:6px">awaiting curator approval</span>Curation submitted by the paper's author through dictyBase. Shown provisionally and <strong>not yet part of the curated record</strong> until a curator reviews it.</p>
    ${cards}`;
  annoTileSet(el, true, entries.length);
}

async function loadAISummary(gene) {
  const el = document.querySelector("[data-ai-summary]");
  if (!el) return;
  try { await ensureAICuration(); } catch { return; }
  if (state.activeGene !== gene) return;
  const ai = aiCurationFor(gene);
  if (!ai || !ai.summary || !getCurationLayers().ai) { annoTileSet(el, false); el.innerHTML = ""; return; }
  const tier = ai.basis === "family"
    ? `<span class="ai-tier" title="Predicted from the gene's protein family/domain, not gene-specific literature">family-level</span>`
    : ai.basis === "annotation" ? ""
    : `<span class="ai-tier" title="Model-authored from gene-specific knowledge for this well-studied gene">gene-specific</span>`;
  const acc = aiAccuracyBadge();
  el.innerHTML = `
    <div class="ai-summary">
      ${(tier || acc) ? `<p style="margin:0 0 6px;display:flex;flex-wrap:wrap;align-items:center;gap:4px">${tier}${acc}</p>` : ""}
      <p style="margin:0">${escapeHtml(ai.summary)}</p>
      <p class="ai-note">Machine-generated, not curator-reviewed \u2014 may be incomplete or wrong. The dictyBase-curated annotations above are authoritative.</p>
    </div>`;
  annoTileSet(el, true, "");
}

// Genomic neighborhood (synteny): the genes flanking this one on the AX4
// chromosome, drawn as a strand-aware arrow track. An on-demand button then
// checks whether that local gene order is conserved in another dictyostelid.
async function loadNeighborhood(gene) {
  const el = document.querySelector("[data-neighborhood]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.innerHTML = ""; return; }
  el.innerHTML = `<h3>Genomic neighborhood <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— gene order on the AX4 chromosome</span></h3>
    <div data-nb-results><p class="notice muted">Loading neighborhood…</p></div>`;
  const out = el.querySelector("[data-nb-results]");
  let data;
  try {
    data = await (await fetch(`/api/neighborhood?ddb=${encodeURIComponent(ddb)}`)).json();
    if (data.error || !data.genes) throw new Error("none");
  } catch { out.innerHTML = `<p class="notice muted">No placed neighborhood for this gene.</p>`; return; }
  if (state.activeGene !== gene || state.activeTab !== "Genome") return;
  const box = (g) => {
    const arrow = g.strand === "-" ? "◄ " : "";
    const arrowR = g.strand === "-" ? "" : " ►";
    const inner = `${arrow}${escapeHtml(g.symbol)}${arrowR}`;
    const style = `display:inline-block;padding:6px 9px;border-radius:6px;font-size:.78rem;white-space:nowrap;border:1px solid ${g.target ? "var(--teal-dark,#0a4f47)" : "var(--line,#d7dee0)"};background:${g.target ? "var(--soft,#e7eef7)" : "#fff"};font-weight:${g.target ? "800" : "500"}`;
    return g.target
      ? `<span style="${style}" title="${escapeHtml(g.name || "")}">${inner}</span>`
      : `<a href="/gene/${encodeURIComponent(g.symbol)}" data-ddb-ref="${escapeHtml(g.ddb)}" class="text-link" style="${style};text-decoration:none" title="${escapeHtml(g.name || "")}">${inner}</a>`;
  };
  const speciesOpts = Object.entries(LOCAL_BLAST_DBS)
    .filter(([id]) => id !== "d-discoideum-ax4")
    .map(([id, label]) => `<option value="${id}">${escapeHtml(label)}</option>`).join("");
  out.innerHTML = `
    <p style="font-size:.75rem;color:var(--muted,#6b7280);margin:0 0 8px">${escapeHtml(data.chrom)} · arrows show strand · the highlighted gene is <em>${escapeHtml(gene.symbol)}</em>.</p>
    <div style="display:flex;gap:6px;align-items:center;overflow-x:auto;padding-bottom:6px">${data.genes.map(box).join('<span style="color:var(--muted,#9ca3af)">·</span>')}</div>
    <div style="margin-top:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <label style="font-size:.8125rem;color:var(--muted,#6b7280)">Check conserved order in
        <select data-nb-species style="${FIELD};margin-left:4px">${speciesOpts}</select></label>
      <button type="button" data-nb-check>Check synteny</button>
    </div>
    <div data-nb-synteny style="margin-top:10px"></div>`;
  const btn = out.querySelector("[data-nb-check]");
  btn.addEventListener("click", () => checkSynteny(gene, data, out));
}

async function checkSynteny(gene, data, out) {
  const btn = out.querySelector("[data-nb-check]");
  const sp = out.querySelector("[data-nb-species]");
  const dbId = sp.value, dbLabel = sp.options[sp.selectedIndex].text;
  const syn = out.querySelector("[data-nb-synteny]");
  btn.disabled = true; btn.textContent = "Checking…";
  syn.innerHTML = `<p class="notice muted">Running tblastn of ${data.genes.length} neighbors against ${escapeHtml(dbLabel)}…</p>`;
  // For each neighbor, fetch its protein and tblastn it against the chosen
  // species (queued jobs). Best-hit contig tells us where it lands.
  const hits = await Promise.all(data.genes.map(async (g) => {
    try {
      const fasta = await fetch(`/api/sequence?ddb=${encodeURIComponent(g.ddb)}&type=protein&symbol=${encodeURIComponent(g.symbol)}`).then((r) => r.text());
      if (!fasta.startsWith(">")) return { g, contig: null };
      const d = await pollJob(() => fetch("/api/blast?async=1", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ program: "tblastn", database: dbId, query: fasta }),
      }).then((r) => r.json()));
      const best = (d.hits || []).reduce((a, b) => (!a || b.bitscore > a.bitscore ? b : a), null);
      return { g, contig: best ? best.subject : null, sstart: best ? best.sstart : null };
    } catch { return { g, contig: null }; }
  }));
  if (state.activeGene !== gene || state.activeTab !== "Genome") return;
  const counts = {};
  hits.forEach((h) => { if (h.contig) counts[h.contig] = (counts[h.contig] || 0) + 1; });
  const topContig = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  const onTop = hits.filter((h) => h.contig === topContig).length;
  const found = hits.filter((h) => h.contig).length;
  const verdict = !topContig ? "No homologs found in this species."
    : onTop === found && found > 1 ? `Local gene order is <strong>conserved</strong> — all ${found} detected neighbors map to one contig in ${escapeHtml(dbLabel)}.`
    : onTop > 1 ? `Order is <strong>partially conserved</strong> — ${onTop} of ${found} detected neighbors share a contig.`
    : "Neighbors are dispersed — little local synteny detected.";
  syn.innerHTML = `
    <p style="font-size:.8125rem;margin:0 0 8px">${verdict}</p>
    <div style="display:flex;gap:6px;align-items:flex-start;overflow-x:auto;padding-bottom:6px">
      ${hits.map((h) => {
        const same = h.contig && h.contig === topContig;
        return `<div style="text-align:center;min-width:64px">
          <div style="font-size:.72rem;font-weight:${h.g.target ? "800" : "500"}">${escapeHtml(h.g.symbol)}</div>
          <div style="font-size:.66rem;color:${same ? "var(--teal-dark,#0a4f47)" : "var(--muted,#9ca3af)"};margin-top:2px">${h.contig ? escapeHtml(h.contig.length > 12 ? h.contig.slice(0, 12) + "…" : h.contig) : "—"}</div>
        </div>`;
      }).join("")}
    </div>
    <p style="font-size:.7rem;color:var(--muted,#9ca3af);margin-top:6px">Each neighbor's best tblastn hit; shared contig (highlighted) = conserved local order. Contig-level, not a full alignment.</p>`;
  btn.disabled = false; btn.textContent = "Re-check synteny";
}

// Natural variation: amino-acid differences in this protein across the Holland*,
// Ahmed* et al. 2025 wild isolates (tblastn vs each isolate assembly). On-demand.
function loadVariation(gene) {
  const el = document.querySelector("[data-variation]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.innerHTML = ""; return; }
  el.innerHTML = `
    <h3>Natural variation <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— across wild isolates (Holland*, Ahmed* et al. <a class="text-link" href="https://www.pnas.org/doi/10.1073/pnas.2520843122" target="_blank" rel="noopener">2025, PNAS</a>)</span></h3>
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 10px">Compare this protein across the sequenced wild <em>D. discoideum</em> isolates to see how polymorphic it is. Runs on demand.</p>
    <button type="button" id="variation-run">Show variation across isolates</button>
    <div data-variation-results style="margin-top:12px"></div>`;
  const btn = document.getElementById("variation-run");
  if (btn) btn.addEventListener("click", () => runVariation(gene));
}

async function runVariation(gene) {
  const out = document.querySelector("[data-variation-results]");
  const btn = document.getElementById("variation-run");
  if (!out || (btn && btn.disabled)) return;
  if (btn) { btn.disabled = true; btn.textContent = "Comparing…"; }
  const ddb = gene.veupath || gene.ddb;
  out.innerHTML = `<p class="notice muted">Running tblastn across the wild isolates…</p>`;
  let data;
  try {
    data = await pollJob(() => fetch(`/api/variation?ddb=${encodeURIComponent(ddb)}&async=1`).then((r) => r.json()));
    if (data.error) throw new Error(data.error);
  } catch {
    out.innerHTML = `<p class="notice">Variation could not be computed.</p>`;
    if (btn) { btn.disabled = false; btn.textContent = "Show variation across isolates"; }
    return;
  }
  if (state.activeGene !== gene || state.activeTab !== "Orthologs") return;
  const td = "padding:5px 8px";
  const geneLink = (g) => `<a class="text-link curated-xref" data-ddb-ref="${escapeHtml(g.ddb)}" href="/gene/${encodeURIComponent(g.symbol)}">${escapeHtml(g.symbol)}</a>`;
  const orthoCell = (iso) => {
    const para = iso.n_paralogs ? ` <span style="color:#b45309">· ${iso.n_paralogs} paralog${iso.n_paralogs > 1 ? "s" : ""}</span>` : "";
    if (iso.ortholog_status === "curated") return `<span style="color:#047857">✓ curated${iso.ortholog_gene_id ? " " + escapeHtml(iso.ortholog_gene_id) : ""}</span>${para}`;
    if (iso.ortholog_status === "confirmed") return `<span style="color:#047857">✓ reciprocal</span>${para}`;
    if (iso.ortholog_status === "ambiguous") return `<span style="color:#b45309">⚠ matches ${iso.rbh_gene ? geneLink(iso.rbh_gene) : "a paralog"}</span>${para}`;
    return `<span style="color:var(--muted,#6b7280)">best hit</span>${para}`;
  };
  const anyFlag = (data.isolates || []).some((i) => i.found && (i.ortholog_status === "ambiguous" || i.n_paralogs));
  const rows = (data.isolates || []).map((iso) => {
    if (!iso.found) return `<tr style="border-bottom:1px solid var(--line,#eef2f3)"><td style="${td}"><em>${escapeHtml(iso.label)}</em></td><td style="${td}" colspan="4"><span style="color:var(--muted,#6b7280)">no homolog detected</span></td></tr>`;
    const subs = (iso.subs || []).map((s) => `${s.ref}${s.pos}${s.alt}`).join(", ");
    const subsCell = iso.ortholog_status === "ambiguous"
      ? '<span style="color:var(--muted,#9ca3af)">not scored (locus is a paralog)</span>'
      : iso.n_subs === 0 ? '<span style="color:#047857">identical</span>'
      : `${iso.n_subs} aa${subs ? ` <span style="color:var(--muted,#6b7280);font-size:.92em">(${escapeHtml(subs)}${iso.n_subs > (iso.subs || []).length ? ", …" : ""})</span>` : ""}`;
    return `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
      <td style="${td}"><em>${escapeHtml(iso.label)}</em></td>
      <td style="${td}">${orthoCell(iso)}</td>
      <td style="${td}">${iso.identity}%</td>
      <td style="${td}">${iso.coverage}%</td>
      <td style="${td}">${subsCell}</td></tr>`;
  }).join("");
  const flagBanner = anyFlag ? `<p class="notice" style="background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:.78rem;padding:8px 10px;border-radius:6px;margin:0 0 10px">This protein has paralogs in one or more strains. Rows marked <strong>⚠</strong> are strain loci that better match a different <em>D. discoideum</em> gene, so they are shown as paralogs, not allelic variation. This is what makes families like <em>tgrC1</em> tricky.</p>` : "";
  const methodNote = data.method === "reciprocal-best-hit"
    ? `Ortholog per strain: <span style="color:#047857">✓ curated</span> uses the OrthoFinder ortholog's locus (Holland*, Ahmed* et al. 2025); otherwise the <strong>reciprocal best hit</strong> (locus whose own best AX4-proteome match is this gene). <span style="color:#b45309">⚠</span> = the strain's closest locus is a paralog. Substitutions are amino-acid changes vs AX4; positions are AX4 residue numbers.`
    : `Protein-level (tblastn of the AX4 protein vs each isolate assembly), reference = AX4. Reciprocal ortholog check unavailable on this server, so best-hit only. Positions are AX4 residue numbers.`;
  out.innerHTML = `
    ${flagBanner}
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
        <th style="${td}">Isolate</th><th style="${td}">Ortholog</th><th style="${td}">% identity</th><th style="${td}">Coverage</th><th style="${td}">Substitutions</th>
      </tr></thead><tbody>${rows}</tbody></table></div>
    <p style="font-size:.7rem;color:var(--muted,#9ca3af);margin-top:6px">${methodNote}</p>`;
  if (btn) { btn.disabled = false; btn.textContent = "Re-run"; }
}

// Paralogs / gene family: other D. discoideum genes whose product is similar to
// this one, found by tblastn of the protein against the AX4 genome. On-demand.
function loadParalogs(gene) {
  const el = document.querySelector("[data-paralogs]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.innerHTML = ""; return; }
  el.innerHTML = `
    <h3>Paralogs &amp; similar genes <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— local tblastn vs D. discoideum</span></h3>
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 10px">Find other <em>D. discoideum</em> genes with a similar protein (sequence-similarity paralogs / family members). Runs on demand.</p>
    <button type="button" id="paralogs-run">Find paralogs</button>
    <div data-paralogs-results style="margin-top:12px"></div>`;
  const btn = document.getElementById("paralogs-run");
  if (btn) btn.addEventListener("click", () => runParalogs(gene));
}

async function runParalogs(gene) {
  const out = document.querySelector("[data-paralogs-results]");
  const btn = document.getElementById("paralogs-run");
  if (!out || (btn && btn.disabled)) return;
  if (btn) { btn.disabled = true; btn.textContent = "Searching…"; }
  const reset = (label) => { if (btn) { btn.disabled = false; btn.textContent = label; } };
  const ddb = gene.veupath || gene.ddb;
  out.innerHTML = `<p class="notice muted">Running tblastn against the D. discoideum genome…</p>`;
  let fasta;
  try {
    const r = await fetch(`/api/sequence?ddb=${encodeURIComponent(ddb)}&type=protein&symbol=${encodeURIComponent(gene.symbol)}`);
    fasta = await r.text();
    if (!r.ok || !fasta.startsWith(">")) throw new Error("no protein");
  } catch {
    out.innerHTML = `<p class="notice">Could not retrieve a protein sequence for this gene.</p>`;
    reset("Find paralogs");
    return;
  }
  let data;
  try {
    const res = await fetch("/api/blast", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ program: "tblastn", database: "d-discoideum-ax4", query: fasta }),
    });
    data = await res.json();
    if (!res.ok) throw new Error(data.error || "blast failed");
  } catch {
    out.innerHTML = `<p class="notice">Paralog search could not be run.</p>`;
    reset("Find paralogs");
    return;
  }
  if (state.activeGene !== gene || state.activeTab !== "Orthologs") return;
  // best hit per gene, excluding this gene's own locus
  const best = new Map();
  for (const h of (data.hits || [])) {
    if (!h.gene || h.gene.ddb === ddb) continue;
    const prev = best.get(h.gene.ddb);
    if (!prev || h.bitscore > prev.bitscore) best.set(h.gene.ddb, h);
  }
  const rows = [...best.values()].sort((a, b) => b.bitscore - a.bitscore);
  reset("Re-run");
  if (!rows.length) { out.innerHTML = `<p class="notice muted">No other D. discoideum genes with significant similarity (E &lt; 1e-3).</p>`; return; }
  out.innerHTML = `
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
        <th style="padding:6px 8px">Gene</th><th style="padding:6px 8px">% identity</th>
        <th style="padding:6px 8px">Aln</th><th style="padding:6px 8px">E-value</th><th style="padding:6px 8px">Bit score</th>
      </tr></thead>
      <tbody>
        ${rows.map((h) => `
          <tr style="border-bottom:1px solid var(--line,#eef2f3)">
            <td style="padding:6px 8px"><a class="text-link curated-xref" data-ddb-ref="${escapeHtml(h.gene.ddb)}" href="/gene/${encodeURIComponent(h.gene.symbol)}">${escapeHtml(h.gene.symbol)}</a></td>
            <td style="padding:6px 8px">${h.identity.toFixed(1)}%</td>
            <td style="padding:6px 8px">${h.length}</td>
            <td style="padding:6px 8px">${escapeHtml(h.evalue)}</td>
            <td style="padding:6px 8px">${h.bitscore}</td>
          </tr>`).join("")}
      </tbody>
    </table></div>
    <p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:8px">Sequence-similarity matches (tblastn, E &lt; 1e-3), best hit per gene. Not curated orthology — verify family membership.</p>`;
}

// Curated orthologs: the gene's OrthoFinder orthogroup (Holland*, Ahmed* et al.
// 2025) — the true ortholog gene id(s) in each sequenced genome, keyed by DDB_G.
// Authoritative; sits above the tblastn best-hit comparison.
async function loadCuratedOrthologs(gene) {
  const el = document.querySelector("[data-curated-orthologs]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.innerHTML = ""; return; }
  let data;
  try { data = await fetch(`/api/orthogroup?ddb=${encodeURIComponent(ddb)}`).then((r) => r.json()); }
  catch { el.innerHTML = ""; return; }
  if (state.activeGene !== gene || state.activeTab !== "Orthologs") return;
  const head = `<h3>Orthologs across the sequenced dictyostelids <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— OrthoFinder (curated)</span></h3>`;
  const grp = data.group || {};
  if (!grp.og) {
    el.innerHTML = `${head}<p class="notice muted" style="margin:0">${escapeHtml(gene.symbol)} is not placed in a curated orthogroup. See the sequence-similarity comparison below.</p>`;
    return;
  }
  const td = "padding:5px 8px";
  const orth = grp.orthologs || {};
  const loci = data.loci || {};
  const rowBtn = "font-size:0.72rem;padding:3px 7px;border:1px solid var(--line,#d7dee0);border-radius:5px;background:var(--surface,#fff);cursor:pointer;line-height:1.2";
  const rows = (data.species || []).filter((s) => s.id !== "d-discoideum-ax4").map((s) => {
    const ids = orth[s.id] || [];
    let body, dlCell;
    if (!ids.length) {
      body = `<span style="color:var(--muted,#9ca3af)">no ortholog in this genome</span>`;
      dlCell = `<span style="color:var(--muted,#d1d5db)">—</span>`;
    } else {
      const linked = ids.map((gid) => {
        const locus = loci[gid];
        return (s.hosted && locus)
          ? `<button type="button" class="ortholog-jump" data-org="${escapeHtml(s.id)}" data-locus="${escapeHtml(locus)}" title="Open ${escapeHtml(locus)} in the genome browser" style="background:none;border:none;padding:0;font:inherit;color:var(--link,#0b62c4);cursor:pointer;text-decoration:underline">${escapeHtml(gid)}</button>`
          : escapeHtml(gid);
      }).join(", ");
      body = linked
        + (!s.hosted ? ` <span style="color:var(--muted,#9ca3af)">(genome not yet hosted)</span>` : "")
        + (ids.length > 1 ? ` <span style="color:#b45309">· ${ids.length} co-orthologs</span>` : "");
      dlCell = s.hosted
        ? `<span style="display:inline-flex;gap:4px;white-space:nowrap;justify-content:flex-end">
             <button type="button" class="og-row-dl" data-genome="${escapeHtml(s.id)}" data-glabel="${escapeHtml(s.label)}" data-kind="protein" title="Download the protein FASTA for ${escapeHtml(s.label)}" style="${rowBtn}">Protein</button>
             <button type="button" class="og-row-dl" data-genome="${escapeHtml(s.id)}" data-glabel="${escapeHtml(s.label)}" data-kind="cds" title="Download the CDS nucleotide FASTA for ${escapeHtml(s.label)}" style="${rowBtn}">CDS</button>
           </span>`
        : `<span style="color:var(--muted,#9ca3af)">not hosted</span>`;
    }
    return `<tr style="border-bottom:1px solid var(--line,#eef2f3)"><td style="${td}"><em>${escapeHtml(s.label)}</em></td><td style="${td}">${body}</td><td style="${td};text-align:right">${dlCell}</td></tr>`;
  }).join("");
  const paralogs = grp.ax4_paralogs || [];
  const paraNote = paralogs.length
    ? `<p class="notice" style="background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:.78rem;padding:8px 10px;border-radius:6px;margin:0 0 10px">This gene is one of ${paralogs.length + 1} <em>D. discoideum</em> in-paralogs in ${escapeHtml(grp.og)}: ${[ddb, ...paralogs].map((g) => `<a class="text-link curated-xref" data-ddb-ref="${escapeHtml(g)}" href="/gene/${encodeURIComponent(g)}">${g === ddb ? escapeHtml(gene.symbol) : escapeHtml(g)}</a>`).join(", ")}. The orthologs below are shared by the whole group.</p>`
    : "";
  const nGenomes = (data.species || []).filter((s) => s.id !== "d-discoideum-ax4" && (orth[s.id] || []).length).length;
  const dlBtn = "font-size:0.8125rem;padding:6px 10px;border:1px solid var(--line,#d7dee0);border-radius:6px;background:var(--surface,#fff);cursor:pointer";
  const dlBar = `
    <div style="margin:12px 0 2px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <span style="font-size:.8125rem;color:var(--muted,#6b7280)">Download <strong>all</strong> orthologs (one multi-FASTA):</span>
      <button type="button" data-og-dl="protein" style="${dlBtn}">All proteins (FASTA)</button>
      <button type="button" data-og-dl="cds" style="${dlBtn}">All CDS nucleotide (FASTA)</button>
    </div>
    <p style="font-size:0.7rem;color:var(--muted,#9ca3af);margin:4px 0 0">One record per ortholog gene ID across the ${nGenomes} sequenced genome${nGenomes === 1 ? "" : "s"} with an ortholog here, with this gene's <em>D. discoideum</em> AX4 sequence as the first record. Per-genome downloads are in the table above.</p>`;
  el.innerHTML = `
    ${head}
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 8px">Curated ortholog calls from OrthoFinder (Holland*, Ahmed* et al. <a class="text-link" href="https://www.pnas.org/doi/10.1073/pnas.2520843122" target="_blank" rel="noopener">2025, PNAS</a>), group <strong>${escapeHtml(grp.og)}</strong>, by gene ID. More reliable than the sequence-similarity search below.</p>
    ${paraNote}
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)"><th style="${td}">Genome</th><th style="${td}">Ortholog gene ID</th><th style="${td};text-align:right">Sequence</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${dlBar}`;
  el.querySelectorAll(".ortholog-jump").forEach((b) =>
    b.addEventListener("click", () => openBrowserAt(b.dataset.org, b.dataset.locus)));
  const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const safeSym = () => String(gene.symbol || ddb).replace(/[^\w.-]+/g, "_");
  // "Download all" (one multi-FASTA of every ortholog + the AX4 gene)
  el.querySelectorAll("[data-og-dl]").forEach((b) => b.addEventListener("click", async () => {
    const kind = b.dataset.ogDl;
    const orig = b.textContent;
    b.disabled = true; b.textContent = "Preparing…";
    try {
      const r = await fetch(`/api/orthogroup-sequences?ddb=${encodeURIComponent(ddb)}&kind=${kind}`);
      if (!r.ok) throw new Error("fetch failed");
      const text = await r.text();
      if (!text.startsWith(">")) throw new Error("no sequences");
      basketDownload(text, `${safeSym()}_orthologs_${kind === "protein" ? "proteins" : "cds"}_${stamp()}.fasta`, "text/plain");
      b.textContent = orig; b.disabled = false;
    } catch {
      b.textContent = "Download failed"; setTimeout(() => { b.textContent = orig; b.disabled = false; }, 1600);
    }
  }));
  // Per-genome downloads (one genome's ortholog gene id(s), protein or CDS)
  el.querySelectorAll(".og-row-dl").forEach((b) => b.addEventListener("click", async () => {
    const { kind, genome, glabel } = b.dataset;
    const orig = b.textContent;
    b.disabled = true; b.textContent = "…";
    try {
      const r = await fetch(`/api/orthogroup-sequences?ddb=${encodeURIComponent(ddb)}&kind=${kind}&genome=${encodeURIComponent(genome)}`);
      if (!r.ok) throw new Error("fetch failed");
      const text = await r.text();
      if (!text.startsWith(">")) throw new Error("no sequences");
      const gsafe = String(glabel || genome).replace(/[^\w.-]+/g, "_");
      basketDownload(text, `${safeSym()}_${gsafe}_${kind === "protein" ? "protein" : "cds"}_${stamp()}.fasta`, "text/plain");
      b.textContent = orig; b.disabled = false;
    } catch {
      b.textContent = "✕"; setTimeout(() => { b.textContent = orig; b.disabled = false; }, 1400);
    }
  }));
}

// Comparative genomics: best tblastn hit of this protein in each sequenced
// dictyostelid species. On-demand (button) because it runs one BLAST per species.
function loadComparative(gene) {
  const el = document.querySelector("[data-dicty-comparative]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.innerHTML = ""; return; }
  el.innerHTML = `
    <h3>Across the sequenced dictyostelids <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— local tblastn</span></h3>
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 10px">See how conserved this protein is by searching it against every sequenced dictyostelid species hosted here. Runs on demand.</p>
    <button type="button" id="comparative-run">Compare across species</button>
    <div data-comparative-results style="margin-top:12px"></div>`;
  const btn = document.getElementById("comparative-run");
  if (btn) btn.addEventListener("click", () => runComparative(gene));
}

async function runComparative(gene) {
  const out = document.querySelector("[data-comparative-results]");
  const btn = document.getElementById("comparative-run");
  if (!out || (btn && btn.disabled)) return;
  if (btn) { btn.disabled = true; btn.textContent = "Comparing…"; }
  const reset = (label) => { if (btn) { btn.disabled = false; btn.textContent = label; } };
  const ddb = gene.veupath || gene.ddb;
  out.innerHTML = `<p class="notice muted">Fetching protein and running tblastn across species…</p>`;
  let fasta;
  try {
    const r = await fetch(`/api/sequence?ddb=${encodeURIComponent(ddb)}&type=protein&symbol=${encodeURIComponent(gene.symbol)}`);
    fasta = await r.text();
    if (!r.ok || !fasta.startsWith(">")) throw new Error("no protein");
  } catch {
    out.innerHTML = `<p class="notice">Could not retrieve a protein sequence for this gene.</p>`;
    reset("Compare across species");
    return;
  }
  const results = await Promise.all(Object.entries(LOCAL_BLAST_DBS).map(async ([id, label]) => {
    try {
      // Queued jobs: 11 submits, but the server's pool runs only a few at a time
      // so this can't overwhelm the box (and won't 503 under contention).
      const data = await pollJob(() => fetch("/api/blast?async=1", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ program: "tblastn", database: id, query: fasta }),
      }).then((r) => r.json()));
      if (!data.hits || !data.hits.length) return { id, label, hit: null, hits: [] };
      const best = data.hits.reduce((a, b) => (b.bitscore > a.bitscore ? b : a));
      return { id, label, hit: best, hits: data.hits };
    } catch { return { id, label, hit: null, hits: [] }; }
  }));
  if (state.activeGene !== gene || state.activeTab !== "Orthologs") return;
  out.innerHTML = `
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
        <th style="padding:6px 8px">Species</th><th style="padding:6px 8px">Best hit</th>
        <th style="padding:6px 8px">% identity</th><th style="padding:6px 8px">Aln</th><th style="padding:6px 8px">E-value</th>
      </tr></thead>
      <tbody>
        ${results.map((r) => {
          if (!r.hit) return `<tr style="border-bottom:1px solid var(--line,#eef2f3)"><td style="padding:6px 8px"><em>${escapeHtml(r.label)}</em></td><td style="padding:6px 8px" colspan="4"><span style="color:var(--muted,#6b7280)">no significant hit</span></td></tr>`;
          const h = r.hit;
          const loc = `${escapeHtml(h.subject)}:${Number(h.sstart).toLocaleString()}–${Number(h.send).toLocaleString()}`;
          const strongLoci = new Set((r.hits || []).filter((x) => x.bitscore >= 0.6 * h.bitscore).map((x) => x.subject));
          const paraBadge = strongLoci.size > 1
            ? ` <span title="${strongLoci.size} loci in this genome hit at similar strength — likely a paralog family, so the best hit may not be the ortholog" style="color:#b45309;font-size:.85em;white-space:nowrap">⚠ ${strongLoci.size} loci</span>`
            : "";
          const cell = (h.gene
            ? `<a class="text-link curated-xref" data-ddb-ref="${escapeHtml(h.gene.ddb)}" href="/gene/${encodeURIComponent(h.gene.symbol)}">${escapeHtml(h.gene.symbol)}</a> <span style="color:var(--muted,#6b7280)">${loc}</span>`
            : loc) + paraBadge;
          return `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
            <td style="padding:6px 8px"><em>${escapeHtml(r.label)}</em></td>
            <td style="padding:6px 8px">${cell}</td>
            <td style="padding:6px 8px">${h.identity.toFixed(1)}%</td>
            <td style="padding:6px 8px">${h.length}</td>
            <td style="padding:6px 8px">${escapeHtml(h.evalue)}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table></div>
    <p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:8px">Best tblastn hit per genome (E &lt; 1e-3), sequence-similarity not curated orthology. The <em>D. discoideum</em> AX4 row is this gene's own locus. <span style="color:#b45309">⚠</span> marks genomes where several loci hit at similar strength (likely paralogs), so the best hit may not be the true ortholog. A curated ortholog set will supersede this.</p>
    ${results.some((r) => r.hits && r.hits.length) ? `
      <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" id="comp-dl-tsv" style="font-size:0.8125rem;padding:6px 10px;border:1px solid var(--line,#d7dee0);border-radius:6px;background:var(--surface,#fff);cursor:pointer">Download all hits (TSV)</button>
        <button type="button" id="comp-dl-fasta" style="font-size:0.8125rem;padding:6px 10px;border:1px solid var(--line,#d7dee0);border-radius:6px;background:var(--surface,#fff);cursor:pointer">Download hit proteins (FASTA)</button>
      </div>
      <p style="font-size:0.7rem;color:var(--muted,#9ca3af);margin-top:4px">Downloads include every tblastn HSP per genome (the table shows only the best per species). FASTA is the translated hit protein, with this gene's AX4 protein as the first record for alignment.</p>` : ""}`;
  const anyHits = results.some((r) => r.hits && r.hits.length);
  if (anyHits) {
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const base = `${String(gene.symbol || ddb).replace(/[^\w.-]+/g, "_")}_tblastn_dictyostelids_${stamp}`;
    const tsvBtn = document.getElementById("comp-dl-tsv");
    const faBtn = document.getElementById("comp-dl-fasta");
    if (tsvBtn) tsvBtn.addEventListener("click", () => basketDownload(comparativeTSV(results, gene, ddb), `${base}.tsv`, "text/tab-separated-values"));
    if (faBtn) faBtn.addEventListener("click", () => basketDownload(comparativeFASTA(results, gene, ddb, fasta), `${base}_hits.fasta`, "text/plain"));
  }
  reset("Re-run comparison");
}

// Build a TSV of every tblastn HSP behind the comparative table (all species).
function comparativeTSV(results, gene, ddb) {
  const cols = ["species", "database", "subject", "sstart", "send", "strand",
    "pct_identity", "aln_len", "evalue", "bitscore", "qstart", "qend", "dicty_gene"];
  const rows = [cols.join("\t")];
  for (const r of results) {
    for (const h of (r.hits || [])) {
      const strand = Number(h.sstart) <= Number(h.send) ? "+" : "-";
      const g = h.gene ? `${h.gene.symbol} (${h.gene.ddb})` : "";
      const pid = typeof h.identity === "number" ? h.identity.toFixed(1) : h.identity;
      rows.push([r.label, r.id, h.subject, h.sstart, h.send, strand,
        pid, h.length, h.evalue, h.bitscore, h.qstart, h.qend, g].join("\t"));
    }
  }
  return `# tblastn of ${gene.symbol || ddb} (${ddb}) protein vs the sequenced dictyostelids\n`
    + `# all HSPs, E < 1e-3; best hit per species is shown on the gene page. Source: dictyBase\n`
    + rows.join("\n") + "\n";
}

// Build a FASTA of the translated hit proteins, query first (for easy alignment).
function comparativeFASTA(results, gene, ddb, queryFasta) {
  const wrap = (s) => (s.match(/.{1,60}/g) || []).join("\n");
  const recs = [];
  const qseq = String(queryFasta || "").split("\n").slice(1).join("").replace(/[^A-Za-z*]/g, "");
  if (qseq) recs.push(`>query|${gene.symbol || ddb}|${ddb} D. discoideum AX4\n${wrap(qseq)}`);
  for (const r of results) {
    for (const h of (r.hits || [])) {
      const seq = String(h.sseq || "").replace(/-/g, "");
      if (!seq) continue;
      const label = String(r.label).replace(/\s+/g, "_");
      const g = h.gene ? ` ${h.gene.symbol}` : "";
      recs.push(`>${label}|${h.subject}:${h.sstart}-${h.send}|pident=${h.identity}|evalue=${h.evalue}${g}\n${wrap(seq)}`);
    }
  }
  return recs.join("\n") + "\n";
}

// Gene model (exon/intron) diagram from assets/gene_models.json.
let geneModelData = null;
async function ensureGeneModels() {
  if (geneModelData) return geneModelData;
  try {
    const res = await fetch("/assets/gene_models.json");
    geneModelData = res.ok ? await res.json() : {};
  } catch { geneModelData = {}; }
  return geneModelData;
}
async function loadGeneModel(gene) {
  const el = document.querySelector("[data-gene-model]");
  if (!el) return;
  try { await ensureGeneModels(); } catch { return; }
  if (state.activeGene !== gene || state.activeTab !== "Summary") return;
  const m = geneModelData[(gene.veupath || gene.ddb || "").toUpperCase()];
  if (!m || !m.exons || !m.exons.length) { el.setAttribute("hidden", ""); return; }
  el.removeAttribute("hidden");
  const gstart = m.start, glen = Math.max(1, m.end - m.start);
  const W = 760, H = 46, pad = 6, y = 22, exonH = 12, cdsH = 16;
  const x = (p) => pad + ((p - gstart) / glen) * (W - 2 * pad);
  const within = (s, e, list) => list.some(([cs, ce]) => s < ce && e > cs);
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Gene model, ${m.exons.length} exons">`;
  // intron line across the whole span
  svg += `<line x1="${x(m.start)}" y1="${y + exonH / 2}" x2="${x(m.end)}" y2="${y + exonH / 2}" stroke="var(--line,#d7dee0)" stroke-width="2"/>`;
  for (const [s, e] of m.exons) {
    const coding = within(s, e, m.cds || []);
    const bx = x(s), bw = Math.max(1.5, x(e) - x(s));
    const h = coding ? cdsH : exonH, ty = coding ? y - 2 : y;
    svg += `<rect x="${bx.toFixed(1)}" y="${ty}" width="${bw.toFixed(1)}" height="${h}" rx="1.5" fill="${coding ? "var(--teal,#0b746a)" : "#a9bcd6"}"><title>exon ${s.toLocaleString()}–${e.toLocaleString()}</title></rect>`;
  }
  svg += `<text x="${pad}" y="12" font-size="9" fill="var(--muted,#6b7280)">${m.chrom} (${m.strand})</text>`;
  svg += `<text x="${W - pad}" y="12" font-size="9" fill="var(--muted,#6b7280)" text-anchor="end">${glen.toLocaleString()} bp</text>`;
  svg += `</svg>`;
  const table = geneModelTable(m, gene);
  el.innerHTML = `<h3>Gene model <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— ${m.exons.length} exon${m.exons.length === 1 ? "" : "s"}, ${m.strand} strand</span></h3>${svg}<p style="font-size:0.72rem;color:var(--muted,#6b7280);margin:4px 0 0">Tall teal = coding (CDS), short grey = UTR/non-coding exon, line = intron. ${m.strand === "+" ? "5′→3′ left to right." : "Minus strand (coordinates increase left to right)."}</p>${table.html}`;
  const cp = el.querySelector("[data-gm-copy]");
  if (cp) cp.addEventListener("click", () => {
    try { navigator.clipboard.writeText(table.tsv); cp.textContent = "Copied ✓"; } catch { cp.textContent = "Copy failed"; }
  });
}

// Exon and intron boundaries and lengths, in transcript order (5′→3′), so a
// minus-strand gene's exon 1 is its highest-coordinate exon. Coordinates are
// 1-based and inclusive, as in the GFF the models come from.
function geneModelParts(m) {
  const minus = m.strand === "-";
  const exons = [...m.exons].map(([s, e]) => [Math.min(s, e), Math.max(s, e)]).sort((a, b) => a[0] - b[0]);
  if (minus) exons.reverse();
  const cds = (m.cds || []).map(([s, e]) => [Math.min(s, e), Math.max(s, e)]);
  const codingBp = (s, e) => cds.reduce((n, [cs, ce]) => n + Math.max(0, Math.min(e, ce) - Math.max(s, cs) + 1), 0);
  const parts = [];
  exons.forEach(([s, e], i) => {
    const len = e - s + 1, c = codingBp(s, e);
    parts.push({ kind: "Exon", n: i + 1, start: s, end: e, len,
      type: cds.length ? (c === len ? "coding" : c === 0 ? "UTR" : "coding + UTR") : "non-coding" });
    const next = exons[i + 1];
    if (next) {
      const is = minus ? next[1] + 1 : e + 1, ie = minus ? s - 1 : next[0] - 1;
      if (ie >= is) parts.push({ kind: "Intron", n: i + 1, start: is, end: ie, len: ie - is + 1, type: "" });
    }
  });
  const exonBp = parts.filter((p) => p.kind === "Exon").reduce((n, p) => n + p.len, 0);
  const cdsBp = cds.reduce((n, [cs, ce]) => n + (ce - cs + 1), 0);
  return { parts, exonBp, cdsBp };
}

function geneModelTable(m, gene) {
  const { parts, exonBp, cdsBp } = geneModelParts(m);
  const nIntron = parts.filter((p) => p.kind === "Intron").length;
  const td = "padding:3px 10px;text-align:right;font-variant-numeric:tabular-nums";
  const rows = parts.map((p) => `<tr style="border-bottom:1px solid var(--line,#eef2f3)${p.kind === "Intron" ? ";color:var(--muted,#6b7280)" : ""}">
      <td style="padding:3px 10px">${p.kind} ${p.n}</td><td style="${td}">${p.start.toLocaleString()}</td><td style="${td}">${p.end.toLocaleString()}</td>
      <td style="${td}">${p.len.toLocaleString()}</td><td style="padding:3px 10px">${p.type}</td></tr>`).join("");
  const sym = (gene && (gene.symbol || gene.ddb)) || "";
  const tsv = [`# ${sym} ${m.chrom} ${m.strand} strand; 1-based inclusive; transcript order 5'->3'`,
    "feature\tnumber\tstart\tend\tlength_bp\ttype",
    ...parts.map((p) => [p.kind.toLowerCase(), p.n, p.start, p.end, p.len, p.type].join("\t"))].join("\n");
  const html = `
    <details class="gene-model-table" open style="margin-top:8px">
      <summary style="cursor:pointer;font-size:0.8125rem;font-weight:600">Exon and intron coordinates
        <span style="font-weight:400;color:var(--muted,#6b7280)">· ${m.exons.length} exon${m.exons.length === 1 ? "" : "s"}, ${nIntron} intron${nIntron === 1 ? "" : "s"} · exons ${exonBp.toLocaleString()} bp${cdsBp ? ` · CDS ${cdsBp.toLocaleString()} bp` : ""}</span></summary>
      <div style="max-height:320px;overflow:auto;margin-top:6px">
        <table style="border-collapse:collapse;font-size:0.8125rem;min-width:420px">
          <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)">
            <th style="padding:3px 10px">Feature</th><th style="${td}">Start</th><th style="${td}">End</th><th style="${td}">Length (bp)</th><th style="padding:3px 10px">Exon type</th></tr></thead>
          <tbody>${rows}</tbody></table></div>
      <p style="font-size:0.72rem;color:var(--muted,#6b7280);margin:4px 0 0">${escapeHtml(m.chrom)} coordinates, 1-based and inclusive, numbered 5′→3′ along the transcript${m.strand === "-" ? " (minus strand, so exon 1 has the highest coordinates)" : ""}.${nIntron ? "" : " This gene has no introns."}
        <button type="button" data-gm-copy class="text-link" style="background:none;border:none;cursor:pointer;color:var(--teal-dark);font-size:inherit;padding:0 0 0 4px">Copy as TSV</button></p>
    </details>`;
  return { html, tsv };
}

// KEGG pathway membership (assets/kegg_pathways.json, keyed by DDB_G id).
let keggData = null;
async function ensureKegg() {
  if (keggData) return keggData;
  try {
    const r = await fetch("/assets/kegg_pathways.json");
    keggData = r.ok ? await r.json() : {};
  } catch { keggData = {}; }
  return keggData;
}
async function loadKeggPathways(gene) {
  const el = document.querySelector("[data-kegg]");
  if (!el) return;
  try { await ensureKegg(); } catch { return; }
  if (state.activeGene !== gene || state.activeTab !== "Summary") return;
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  const paths = keggData[ddb];
  if (!paths || !paths.length) { el.setAttribute("hidden", ""); return; }
  el.removeAttribute("hidden");
  el.innerHTML = `
    <h3>Pathways <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— <a class="text-link" href="https://www.kegg.jp/" target="_blank" rel="noopener">KEGG</a> · ${paths.length}</span></h3>
    <ul class="list" style="font-size:0.8125rem">
      ${paths.map((p) => `<li><a class="text-link" href="https://www.kegg.jp/pathway/${escapeHtml(p.id)}+${escapeHtml(ddb)}" target="_blank" rel="noopener">${escapeHtml(p.name)}</a></li>`).join("")}
    </ul>
    <p style="font-size:0.72rem;color:var(--muted,#6b7280);margin:4px 0 0">Links open the KEGG map with this gene highlighted.</p>`;
}

// Co-expressed genes (Pearson over the Rosengarten 2015 developmental time course).
async function loadCoexpression(gene) {
  const el = document.querySelector("[data-coexpression]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.setAttribute("hidden", ""); return; }
  let data;
  try {
    const res = await fetch(`/api/coexpression?ddb=${encodeURIComponent(ddb)}&n=12`);
    data = await res.json();
    if (!res.ok) throw new Error();
  } catch { el.setAttribute("hidden", ""); return; }
  if (state.activeGene !== gene || state.activeTab !== "Summary") return;
  const rows = data.results || [];
  if (!rows.length) { el.setAttribute("hidden", ""); return; }
  el.removeAttribute("hidden");
  el.innerHTML = `
    <h3>Co-expressed genes <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— similar developmental profile</span></h3>
    <ul class="list" style="font-size:0.8125rem">
      ${rows.map((r) => `<li style="display:flex;justify-content:space-between;gap:8px">
        <a class="text-link" href="/gene/${encodeURIComponent(r.symbol)}">${escapeHtml(r.symbol)}</a>
        <span style="color:var(--muted,#6b7280)">r = ${r.r.toFixed(2)}</span></li>`).join("")}
    </ul>
    <p style="font-size:0.72rem;color:var(--muted,#6b7280);margin:4px 0 0">Pearson correlation of RNA-seq profiles (Rosengarten et al. 2015 time course). Correlation ≠ function — a hypothesis-generation aid.</p>`;
}

// Known mutant strains for this gene, from the dictyBase strain corpus. The data
// already drives the Phenotypes tab and the /strain/<id> pages; this surfaces it
// on the Summary view so the mutants are visible without opening a tab.
// Gomer Lab per-protein annotations (assets/gomer_annotations.json). Community-
// contributed structural/functional predictions, badged and un-reviewed.
let gomerData = null;
async function ensureGomerAnnotations() {
  if (gomerData) return gomerData;
  try {
    const res = await fetch("/assets/gomer_annotations.json");
    gomerData = res.ok ? await res.json() : {};
  } catch { gomerData = {}; }
  return gomerData;
}

async function loadGomerAnnotations(gene) {
  const el = document.querySelector("[data-gomer]");
  if (!el) return;
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  if (!/^DDB_G\d+$/.test(ddb)) { annoTileSet(el, false); return; }
  let data;
  try { data = await ensureGomerAnnotations(); } catch { annoTileSet(el, false); return; }
  if (state.activeGene !== gene) return;   // stale
  const rec = data[ddb];
  if (!rec) { annoTileSet(el, false); return; }                            // no Gomer data for this gene
  const who = String(rec.annotator || "").replace(/^\(([^()]*)\)$/, "$1").trim();
  const sub = (title, lines) => (lines && lines.length) ? `
    <h4 style="margin:12px 0 4px;font-size:0.9rem">${title}</h4>
    <ul class="list" style="font-size:0.8125rem">${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>` : "";
  const body = sub("GO terms (I-TASSER / InterPro)", rec.go)
    + sub("Structure-based functional analogs", rec.analogs)
    + sub("BLASTp hits", rec.blast)
    + sub("InterPro domains", rec.interpro)
    + sub("STRING coexpression", rec.string)
    + sub("I-TASSER 3D models", rec.models)
    + sub("Predicted secondary structure", rec.secondary)
    + sub("Ligand binding sites", rec.ligands)
    + sub("Enzyme predictions", rec.enzymes)
    + sub("Notes", rec.notes);
  const nSub = ["go", "analogs", "blast", "interpro", "string", "models", "secondary", "ligands", "enzymes", "notes"].filter((k) => (rec[k] || []).length).length;
  el.innerHTML = `
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 4px">Structural and functional predictions contributed by the <strong>Gomer Lab</strong> (Richard Gomer, Texas A&amp;M University)${who ? `, annotated by <strong>${escapeHtml(who)}</strong>` : ""}. Provisional — <strong>not yet curator-reviewed</strong>. <a class="text-link" href="/gomer">See all →</a></p>
    ${body || `<p class="notice muted">No annotation content.</p>`}`;
  annoTileSet(el, true, nSub);
}

async function loadStrains(gene) {
  const el = document.querySelector("[data-strains]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.setAttribute("hidden", ""); return; }
  let strains;
  try {
    const res = await fetch(`/api/gene/${encodeURIComponent(ddb)}`);
    const data = await res.json();
    strains = (data && data.strains) || [];
  } catch { el.setAttribute("hidden", ""); return; }
  if (state.activeGene !== gene || state.activeTab !== "Summary") return;
  if (!strains.length) { el.setAttribute("hidden", ""); return; }
  el.removeAttribute("hidden");
  el.innerHTML = `
    <h3>Mutant strains <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— ${strains.length} in dictyBase</span></h3>
    <div style="display:flex;flex-wrap:wrap;gap:6px">
      ${strains.map((s) => `<a class="text-link" href="/strain/${encodeURIComponent(s)}" style="font-size:0.8125rem;padding:2px 8px;border:1px solid var(--line,#d7dee0);border-radius:6px">${escapeHtml(s)}</a>`).join("")}
    </div>
    <p style="font-size:0.72rem;color:var(--muted,#6b7280);margin:6px 0 0">Strains carrying a mutation in this gene. Click a strain to open its record, then use <em>Order this strain</em> to request it from the <a class="text-link" href="/stock-center">Dicty Stock Center</a>. (This is separate from the gene list — the <em>Add to list</em> button collects genes for analysis, not orders.)</p>`;
}

async function loadRNAseqInline(gene) {
  const el = document.getElementById("rnaseq-inline-chart");
  if (!el) return;

  const ddb = el.dataset.geneDdb || gene.veupath || gene.ddb || "";
  if (!ddb) {
    el.innerHTML = `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);padding:8px">No DDB ID — expression data unavailable.</p>`;
    return;
  }

  try {
    const data = await ensureRNAseqData();
    let vals = data[ddb];
    let dupFrom = "";
    if (!vals) {
      // chromosome-2 duplication: reads land on the sibling copy; borrow its profile
      const dup = (await ensureDupExpression())[ddb];
      if (dup && data[dup.from]) { vals = data[dup.from]; dupFrom = dup.symbol; }
    }
    const dupNoteEl = document.getElementById("rnaseq-dup-note");
    if (dupNoteEl) {
      if (dupFrom) {
        dupNoteEl.textContent = `Chromosome 2 is partially duplicated in AX4. This gene's near-identical duplicate copy (${dupFrom}) carries the RNA-seq reads, which can't be assigned separately, so the profile shown is from ${dupFrom}.`;
        dupNoteEl.hidden = false;
      } else {
        dupNoteEl.hidden = true;
        dupNoteEl.textContent = "";
      }
    }
    if (!vals) {
      el.innerHTML = `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);padding:8px">No expression data found for ${escapeHtml(ddb)}.</p>`;
      return;
    }

    const points = TP_KEYS.map((tp) => vals[tp] ?? 0);
    const max = Math.max(...points) || 1;

    const loadChart = () => {
      const canvas = document.createElement("canvas");
      el.innerHTML = "";
      el.appendChild(canvas);
      new Chart(canvas, {
        type: "line",
        data: {
          datasets: [{
            label: `${gene.symbol} (normalized expression)`,
            // {x: hours, y: value} on a linear axis so points sit at their true
            // time (the course is hourly to 12 h, then every 2 h to 24 h).
            data: TP_KEYS.map((h) => ({ x: h, y: vals[h] ?? 0 })),
            borderColor: "#0b746a",
            backgroundColor: "#0b746a22",
            tension: 0.3,
            pointRadius: 4,
            pointHoverRadius: 6,
            fill: true
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                title: (items) => (items.length ? `${items[0].parsed.x} h` : ""),
                label: (ctx) => `RPKM: ${ctx.parsed.y.toFixed(1)}`
              }
            }
          },
          scales: {
            x: { type: "linear", min: 0, max: 24, title: { display: true, text: "Development (hours)" },
                 ticks: { callback: (v) => `${v}h`, stepSize: 2 } },
            y: { title: { display: true, text: "Normalized expression" }, beginAtZero: true }
          },
          onClick: () => {
            window.open("https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE61914", "_blank");
          }
        }
      });
    };

    if (window.Chart) { loadChart(); }
    else {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js";
      s.onload = loadChart;
      document.head.appendChild(s);
    }
  } catch {
    el.innerHTML = `<p style="font-size:0.8125rem;color:var(--muted,#6b7280);padding:8px">Expression data could not be loaded.</p>`;
  }
}

// --- Curated interactions (BioGRID) ---
// Experimentally curated physical/genetic interactions, distinct from STRING's
// predicted associations below. Small corpus for Dictyostelium (dozens), so this
// shows every curated interaction with its method and PMID.
async function loadCuratedInteractions(gene) {
  const el = document.querySelector("[data-curated-interactions]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.innerHTML = ""; return; }
  let data;
  try { data = await fetch(`/api/interactions?ddb=${encodeURIComponent(ddb)}`).then((r) => r.json()); }
  catch { el.innerHTML = ""; return; }
  if (state.activeGene !== gene || state.activeTab !== "Interactions") return;
  const rows = data.interactions || [];
  const head = `<h3>Curated interactions <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— BioGRID (experimentally curated)</span></h3>`;
  if (!rows.length) {
    el.innerHTML = `${head}<p class="notice muted" style="margin:0">No curated physical or genetic interactions are recorded for ${escapeHtml(gene.symbol)} in BioGRID. Predicted associations from STRING are shown below.</p>`;
    return;
  }
  const nPhys = rows.filter((r) => r.type === "physical").length;
  const nGen = rows.filter((r) => r.type === "genetic").length;
  const td = "padding:5px 8px;vertical-align:top";
  const badge = (t) => t === "genetic"
    ? `<span style="font-size:.7rem;padding:1px 6px;border-radius:4px;background:#eef2ff;color:#4338ca">genetic</span>`
    : `<span style="font-size:.7rem;padding:1px 6px;border-radius:4px;background:#ecfdf5;color:#047857">physical</span>`;
  const body = rows.map((r) => {
    const partner = r.partner_ddb
      ? `<a class="text-link curated-xref" data-ddb-ref="${escapeHtml(r.partner_ddb)}" href="/gene/${encodeURIComponent(r.partner_symbol || r.partner_ddb)}">${escapeHtml(r.partner_symbol || r.partner_ddb)}</a>`
      : `${escapeHtml(r.partner_symbol || "?")}${r.partner_organism ? ` <span style="color:var(--muted,#9ca3af);font-style:italic">(${escapeHtml(r.partner_organism)})</span>` : ""}`;
    const pmid = r.pmid
      ? `<a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(r.pmid)}/" target="_blank" rel="noopener">${escapeHtml(r.pmid)}</a>`
      : "—";
    return `<tr style="border-bottom:1px solid var(--line,#eef2f3)">
      <td style="${td}">${partner}</td>
      <td style="${td}">${badge(r.type)}</td>
      <td style="${td}">${escapeHtml(r.method || "")}${r.throughput ? ` <span style="color:var(--muted,#9ca3af);font-size:.72rem">(${escapeHtml(r.throughput)})</span>` : ""}</td>
      <td style="${td}">${pmid}</td></tr>`;
  }).join("");
  const sources = (data.meta && data.meta.sources) || ["BioGRID"];
  el.innerHTML = `${head}
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 8px">${rows.length} curated interaction${rows.length === 1 ? "" : "s"} (${nPhys} physical, ${nGen} genetic) with experimental evidence from ${escapeHtml(sources.join(", "))}.</p>
    <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.8125rem">
      <thead><tr style="text-align:left;border-bottom:2px solid var(--line,#d7dee0)"><th style="${td}">Partner</th><th style="${td}">Type</th><th style="${td}">Method</th><th style="${td}">Reference</th></tr></thead>
      <tbody>${body}</tbody></table></div>
    <p style="font-size:0.7rem;color:var(--muted,#9ca3af);margin:8px 0 0">${escapeHtml((data.meta && data.meta.attribution) || "")} <a class="text-link" href="https://thebiogrid.org/" target="_blank" rel="noopener">BioGRID →</a></p>`;
}

// --- STRING interactions ---
const stringCache = new Map();

async function loadStringResults(gene) {
  const container = document.querySelector("[data-string-results]");
  const imgContainer = document.getElementById("string-network-img");
  if (!container) return;

  try {
    if (stringCache.has(gene.id)) {
      renderStringResults(gene, stringCache.get(gene.id), imgContainer, container);
      return;
    }
    const sym = encodeURIComponent(gene.symbol);
    const res = await fetch(`https://string-db.org/api/json/interaction_partners?identifiers=${sym}&species=44689&limit=20`);
    if (!res.ok) throw new Error("STRING fetch failed");
    const data = await res.json();
    stringCache.set(gene.id, data);
    renderStringResults(gene, data, imgContainer, container);
  } catch {
    container.innerHTML = `<p class="notice">STRING interactions could not be loaded.</p>`;
    if (imgContainer) imgContainer.innerHTML = "";
  }
}

function renderStringResults(gene, data, imgContainer, container) {
  if (!data.length) {
    container.innerHTML = `<p class="notice">No STRING interactions found for ${escapeHtml(gene.symbol)}.</p>`;
    if (imgContainer) imgContainer.innerHTML = "";
    return;
  }
  const partners = data.filter((r) => r.preferredName_B !== gene.symbol);
  container.innerHTML = `
    <ul class="list">
      ${partners.slice(0, 15).map((r) => {
        const partner = r.preferredName_B || r.preferredName_A;
        const score = (r.score * 100).toFixed(0);
        const barW = Math.round(r.score * 100);
        return `<li>
          <strong><a href="https://string-db.org/cgi/network?species_text=Dictyostelium+discoideum&identifiers=${encodeURIComponent(gene.symbol)}%0D${encodeURIComponent(partner)}" target="_blank" rel="noopener">${escapeHtml(partner)}</a></strong>
          <span style="display:flex;align-items:center;gap:8px">
            <span style="flex:1;max-width:120px;height:6px;background:#e5e7eb;border-radius:999px;overflow:hidden">
              <span style="display:block;height:100%;width:${barW}%;background:var(--teal,#0b746a);border-radius:999px"></span>
            </span>
            Score: ${score}/100
          </span>
        </li>`;
      }).join("")}
    </ul>
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin-top:8px">
      <a class="text-link" href="https://string-db.org/cgi/network?species_text=Dictyostelium+discoideum&identifiers=${encodeURIComponent(gene.symbol)}" target="_blank" rel="noopener">View full network on STRING →</a>
    </p>`;
  if (imgContainer) {
    const imgUrl = `https://string-db.org/api/image/network?identifiers=${encodeURIComponent(gene.symbol)}&species=44689&network_flavor=confidence`;
    imgContainer.innerHTML = `<img src="${imgUrl}" alt="STRING network for ${escapeHtml(gene.symbol)}" style="max-width:100%;border-radius:8px;border:1px solid var(--border,#e5e7eb)">`;
  }
}

// --- Search page (General / Phenotype / GO term / Localization) ---
const SEARCH_PAGE_MODES = [
  { key: "general", label: "General", title: "Search dictyBase",
    blurb: "Search the whole site — genes plus organisms, research pages, and tools.",
    placeholder: "Search genes, pages, organisms, tools — e.g. cln5, BLAST, nomenclature" },
  { key: "phenotype", label: "Phenotype", title: "Phenotype search",
    blurb: "Find genes by curated mutant phenotype. Combine several with “;” to find genes with all (or any) of them.",
    placeholder: "Phenotype term(s) — e.g. chemotaxis; aberrant fruiting body" },
  { key: "go", label: "GO term", title: "GO term search",
    blurb: "Find a Gene Ontology term and the Dictyostelium genes annotated to it.",
    placeholder: "GO term name or ID — e.g. autophagy, GO:0006914" },
  { key: "localization", label: "Localization", title: "Localization search",
    blurb: "Find subcellular locations (GO cellular component) and the genes there.",
    placeholder: "Location — e.g. nucleus, plasma membrane, phagosome" },
];

let searchPageMode = "general";
let phenoCombineOp = "and";   // AND/OR for combinatorial phenotype search
let searchPageDebounce = null;
let searchPageReq = 0; // invalidates stale async results when typing or switching mode

// A searchable index of the site's content — not just the top-level nav, but
// the individual protocols, nomenclature/anatomy terms, and organism records
// reachable underneath it, so a search for e.g. "media" finds the media
// protocol inside the Techniques page. Built once at startup; `keywords` holds
// extra text that's matched but not displayed (definitions, categories, …).
let SITE_PAGES = [];
function htmlToText(html) {
  return (html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function buildSiteIndex() {
  const pages = [];
  const byKey = new Map();
  const clip = (s, n = 140) => {
    s = (s || "").replace(/\s+/g, " ").trim();
    return s.length > n ? s.slice(0, n - 1) + "…" : s;
  };
  // Duplicate entries (same page reached two ways) merge their keywords rather
  // than dropping, so the body text from one source enriches the other.
  const add = (title, description, href, group, opts = {}) => {
    title = (title || "").trim();
    if (!title || !href) return;
    const key = (href + "|" + title).toLowerCase();
    const kw = (opts.keywords || "").toLowerCase();
    const existing = byKey.get(key);
    if (existing) {
      if (kw) existing.keywords = `${existing.keywords} ${kw}`.trim();
      return;
    }
    const entry = {
      title,
      description: clip(description),
      href,
      group: group || "",
      external: !!opts.external,
      keywords: kw,
    };
    byKey.set(key, entry);
    pages.push(entry);
  };

  // 1. Top-level nav destinations.
  for (const a of document.querySelectorAll(".nav-links .menu-option")) {
    const href = a.getAttribute("href") || "";
    add(
      a.querySelector("strong")?.textContent || a.textContent,
      a.querySelector("span")?.textContent || "",
      href,
      a.closest(".nav-item")?.querySelector(".nav-trigger")?.textContent.trim() || "",
      { external: a.target === "_blank" || /^https?:/i.test(href) }
    );
  }

  // 2. Individual protocols/techniques — full body text indexed so the recipe
  //    inside a protocol (e.g. "HL5" within Media and Buffers) is findable.
  for (const t of techniqueRecords || []) {
    add(t.label, t.category ? `Technique · ${t.category}` : "Technique",
      localTechniqueHref(t.label, t.sourceUrl), "Techniques",
      { keywords: `${t.category || ""} ${htmlToText(t.contentHtml)}` });
  }

  // 3. Research resources: the page itself (with its full body text), then its
  //    sections, terms, and link categories.
  for (const r of researchResources || []) {
    const href = `/research/${encodeURIComponent(r.id)}`;
    add(r.label, r.dek || "", href, "Research",
      { keywords: `${r.dek || ""} ${(r.paragraphs || []).join(" ")} ${htmlToText(r.htmlContent)}` });
    for (const s of r.sections || []) {
      add(s.title, `${r.label} · ${s.definition || ""}`, href, r.label, { keywords: s.definition });
      for (const term of s.terms || []) {
        add(term[0], `${r.label} — ${s.title}`, href, r.label, { keywords: term[2] });
      }
    }
    for (const ls of r.linkSections || []) {
      add(ls.title, `${r.label} category`, href, r.label, { keywords: (ls.links || []).map((l) => l[0]).join(" ") });
    }
  }

  // 4. Organisms with their full descriptions.
  for (const o of organisms || []) {
    add(o.name, o.description || o.group || "", `/organisms/${encodeURIComponent(o.id)}`, "Organisms",
      { keywords: `${o.shortName || ""} ${o.group || ""}` });
  }

  // 5. Community: every lab/PI by name, plus meeting history text.
  for (const lab of window.dictyLabs || []) {
    if (!lab || !lab.pi) continue;
    add(lab.pi, `Labs · ${[lab.institution, lab.location].filter(Boolean).join(" · ")}`,
      `/community/labs?pi=${encodeURIComponent(slugify(lab.pi))}`, "Community",
      { keywords: `${lab.institution || ""} ${lab.location || ""}` });
  }
  if (window.meetingsContent) {
    add("Meetings", "Dictyostelium meetings and community events.", "/community/meetings", "Community",
      { keywords: htmlToText(JSON.stringify(window.meetingsContent)) });
  }
  add("Award Recipients", "Annual community award winners by career stage.", "/community/award-recipients", "Community",
    { keywords: AWARD_RECIPIENTS.flatMap((y) => [y.year, ...y.awards.flatMap((a) => [a.stage, ...a.names])]).join(" ") });
  add("Dicty Stock Center", "Order Dictyostelium strains and plasmids.", "/stock-center", "Community",
    { keywords: "stock center order request strains plasmids fedex shipping catalog" });

  SITE_PAGES = pages;
}

function searchSitePages(q) {
  const nq = q.toLowerCase().trim();
  if (nq.length < 2) return [];
  const scored = [];
  for (const p of SITE_PAGES) {
    const title = p.title.toLowerCase();
    if (title.includes(nq)) {
      scored.push([title === nq ? 0 : title.startsWith(nq) ? 1 : 2, p]);
    } else if (
      p.group.toLowerCase().includes(nq) ||
      p.description.toLowerCase().includes(nq) ||
      p.keywords.includes(nq)
    ) {
      scored.push([3, p]);
    }
  }
  scored.sort((a, b) => a[0] - b[0] || a[1].title.localeCompare(b[1].title));
  return scored.slice(0, 15).map((s) => s[1]);
}

function openSearchPage(mode, updateRoute = true) {
  hideContentSections();
  if (!SEARCH_PAGE_MODES.some((m) => m.key === mode)) mode = "general";
  searchPageMode = mode;
  if (updateRoute) history.pushState(null, "", `/search/${mode}`);
  if (!toolsShell) return;
  renderSearchPage();
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
}

function renderSearchPage() {
  if (!toolsShell) return;
  searchPageReq++; // drop any in-flight request from a previous mode
  const cfg = SEARCH_PAGE_MODES.find((m) => m.key === searchPageMode) || SEARCH_PAGE_MODES[0];
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header">
        <div class="record-title">
          <p class="eyebrow">Search</p>
          <h2>${escapeHtml(cfg.title)}</h2>
          <p>${escapeHtml(cfg.blurb)}</p>
        </div>
      </header>
      <div class="tabs" aria-label="Search modes">
        ${SEARCH_PAGE_MODES.map((m) => `<button class="tab ${m.key === searchPageMode ? "active" : ""}" type="button" data-search-tab="${m.key}">${escapeHtml(m.label)}</button>`).join("")}
      </div>
      <div class="record-body">
        <div style="margin-bottom:16px">
          <input id="page-search-input" type="search" autocomplete="off" placeholder="${escapeHtml(cfg.placeholder)}" aria-label="${escapeHtml(cfg.title)}">
        </div>
        ${searchPageMode === "phenotype" ? `
        <div id="pheno-combine" style="margin:-6px 0 16px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:0.8125rem;color:var(--muted,#6b7280)">
          <span>Multiple terms (separate with “;”):</span>
          <label style="cursor:pointer"><input type="radio" name="pheno-op" value="and"${phenoCombineOp === "and" ? " checked" : ""}> all — AND</label>
          <label style="cursor:pointer"><input type="radio" name="pheno-op" value="or"${phenoCombineOp === "or" ? " checked" : ""}> any — OR</label>
        </div>` : ""}
        <div data-search-results><p class="notice muted">Start typing to search.</p></div>
      </div>
    </article>`;
  const pageInput = document.getElementById("page-search-input");
  if (pageInput) {
    pageInput.addEventListener("input", () => {
      clearTimeout(searchPageDebounce);
      const val = pageInput.value;
      searchPageDebounce = setTimeout(() => runSearchPageQuery(searchPageMode, val), 220);
    });
    if (appReady) requestAnimationFrame(() => pageInput.focus());
    // ?q= prefills and runs the search (shareable links; AX2-id redirects).
    const preQ = (new URLSearchParams(location.search).get("q") || "").trim();
    if (preQ) { pageInput.value = preQ; runSearchPageQuery(searchPageMode, preQ); }
  }
  document.querySelectorAll('input[name="pheno-op"]').forEach((r) => r.addEventListener("change", () => {
    phenoCombineOp = r.value;
    if (pageInput && pageInput.value.trim().length >= 2) runSearchPageQuery("phenotype", pageInput.value);
  }));
}

function runSearchPageQuery(mode, value) {
  const el = document.querySelector("[data-search-results]");
  if (!el) return;
  const q = value.trim();
  const req = ++searchPageReq;
  if (q.length < 2) {
    el.innerHTML = `<p class="notice muted">Type at least two characters to search.</p>`;
    return;
  }
  if (mode === "general") {
    renderGeneralResults(el, q);
    if (looksLikeAltGeneId(q)) runGeneralAX2(el, q, req);
  }
  else if (mode === "phenotype") runPhenotypeSearch(el, q, req);
  else if (mode === "go") runGOTermSearch(el, q, null, req);
  else if (mode === "localization") runGOTermSearch(el, q, "cellular_component", req);
}

// An AX2-214 gene id has no local record, so the general search asks the server
// for its AX4 ortholog(s) (orthogroup-level, Holland*, Ahmed* et al. 2025) and
// shows them as the Genes section, in place of "nothing matches".
async function runGeneralAX2(el, q, req) {
  el.innerHTML = `<p class="notice muted">Looking up ${looksLikeAX2(q) ? "AX2-214 gene" : "dictyBase feature ID"} ${escapeHtml(normalizeAltGeneId(q))}…</p>`;
  let hits = [];
  try {
    const data = await (await fetch(`/api/search?q=${encodeURIComponent(normalizeAltGeneId(q))}&limit=40`)).json();
    hits = (data.results || []).filter((r) => r.via && /^DDB_G\d+$/.test(r.ddb || ""));
  } catch { /* handled below */ }
  if (req !== searchPageReq) return;   // a newer query has started
  if (!hits.length) {
    el.innerHTML = `<p class="notice">No AX4 gene found for ${looksLikeAX2(q) ? "AX2-214 gene" : "dictyBase feature ID"} ${escapeHtml(normalizeAltGeneId(q))}.</p>`;
    return;
  }
  const id = hits[0].via.id;
  const note = hits.length > 1
    ? `<p class="notice muted" style="margin:0 0 10px">${escapeHtml(id)} is in an orthogroup with ${hits.length} AX4 genes, so all are listed.</p>`
    : "";
  el.innerHTML = `
    <div class="data-block" style="margin-bottom:14px">
      <h3 style="font-size:0.9375rem">Genes <span style="font-weight:500;color:var(--muted,#6b7280)">· ${hits.length} · ${hits[0].via.source === "AX2-214" ? "AX4 ortholog of AX2-214" : "gene for dictyBase feature ID"} ${escapeHtml(id)}</span></h3>
      ${note}
      <div class="technique-links">${hits.map((r) =>
        `<a class="technique-link curated-xref" data-ddb-ref="${escapeHtml(r.ddb)}" href="/gene/${encodeURIComponent(r.symbol || r.ddb)}"><span>${escapeHtml(r.symbol)}</span><small>${escapeHtml(r.name || r.ddb)}</small></a>`).join("")}</div>
    </div>`;
}

// Site-wide search: genes plus any site page/tool/organism/research entry.
function renderGeneralResults(el, q) {
  // Curated gene records first, then the rest of the catalog (deduped by NCBI
  // id) so a result opens the same record the user would reach anywhere else.
  const local = rankedGenes(q);
  const localKeys = new Set(local.map((g) => g.ncbiGene));
  const indexed = geneIndex.length ? searchIndex(q, 60).filter((g) => !localKeys.has(g.ncbiGene)) : [];
  const geneTotal = local.length + indexed.length;
  const pages = searchSitePages(q);

  if (!geneTotal && !pages.length) {
    const stillLoading = !geneIndex.length && local.length === 0;
    el.innerHTML = stillLoading
      ? `<p class="notice muted">Loading the gene catalog… try again in a moment.</p>`
      : `<p class="notice">Nothing on the site matches “${escapeHtml(q)}”.</p>`;
    return;
  }

  const geneCard = (g, attr) =>
    `<a class="technique-link" ${attr} href="/gene/${encodeURIComponent(g.symbol)}"><span>${escapeHtml(g.symbol)}</span><small>${escapeHtml(g.name || g.id)}</small></a>`;
  const section = (title, count, inner) => `
    <div class="data-block" style="margin-bottom:14px">
      <h3 style="font-size:0.9375rem">${escapeHtml(title)} <span style="font-weight:500;color:var(--muted,#6b7280)">· ${count}</span></h3>
      <div class="technique-links">${inner}</div>
    </div>`;

  let html = "";
  if (geneTotal) {
    html += section("Genes", geneTotal,
      local.map((g) => geneCard(g, `data-gene="${escapeHtml(g.id)}"`)).join("") +
      indexed.map((g) => geneCard(g, `data-ncbi-gene="${escapeHtml(g.ncbiGene)}"`)).join(""));
  }
  if (pages.length) {
    html += section("Pages & tools", pages.length, pages.map((p) =>
      `<a class="technique-link" href="${escapeHtml(p.href)}"${p.external ? ' target="_blank" rel="noopener"' : ""}>
        <span>${escapeHtml(p.title)}${p.external ? " ↗" : ""}</span>
        <small>${escapeHtml(p.group)}${p.description ? " · " + escapeHtml(p.description) : ""}</small>
      </a>`).join(""));
  }
  el.innerHTML = html;
}

let phenoOntologyData = null;
// Dicty Phenotype/Anatomy Ontology (DDPHENO) term -> definition + synonyms,
// loaded once. Lets phenotype search explain each term.
async function ensurePhenotypeOntology() {
  if (phenoOntologyData) return phenoOntologyData;
  try { phenoOntologyData = await fetch("/assets/phenotype_ontology.json").then((r) => r.json()); }
  catch { phenoOntologyData = {}; }
  return phenoOntologyData;
}

// Download the resulting gene list (ddb, symbol, matched phenotypes) as TSV.
function wirePhenotypeDownload(el, genes, base) {
  const btn = el.querySelector("#pheno-dl");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const tsv = ["ddb_g\tsymbol\tphenotypes",
      ...genes.map((g) => `${g.ddb}\t${g.symbol}\t${(g.phenotypes || []).join("; ")}`)].join("\n") + "\n";
    basketDownload(tsv, `${base}_${stamp}.tsv`, "text/tab-separated-values");
  });
}
const phenoDlBtn = `<button type="button" id="pheno-dl" class="button" style="font-size:0.8125rem;padding:6px 10px">Download genes (TSV)</button>`;

// One phenotype-search row: the gene, plus its annotation detail for this
// phenotype — condition/note and the PMID reference, matching what the legacy
// dictyBase phenotype page showed. A gene with no note or reference is just the
// linked symbol. Multiple annotation rows for the gene are each shown.
function phenoGeneRow(g) {
  const geneLink = `<a class="text-link curated-xref" data-ddb-ref="${escapeHtml(g.ddb)}" href="/gene/${encodeURIComponent(g.symbol)}">${escapeHtml(g.symbol)}</a>`;
  const lines = (g.annotations || []).map((a) => {
    // Strip the "[strain ID: ...]" bookkeeping the way the strain page does.
    const note = String(a.note || "").replace(/\s*\[strain ID:[^\]]*\]/gi, "").trim();
    const text = [a.condition, note].map((s) => (s || "").trim()).filter(Boolean).map(escapeHtml).join(" · ");
    const ref = a.pmid
      ? `<a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/${escapeHtml(a.pmid)}/" target="_blank" rel="noopener">PMID ${escapeHtml(a.pmid)}</a>`
      : "";
    return [text, ref].filter(Boolean).join(" · ");
  }).filter(Boolean);
  const detail = lines.length ? `<span>${lines.join("<br>")}</span>` : "";
  return `<li><strong>${geneLink}</strong>${detail}</li>`;
}

async function runPhenotypeSearch(el, q, req) {
  const terms = q.split(";").map((t) => t.trim()).filter((t) => t.length >= 2);
  if (terms.length >= 2) return runPhenotypeCombine(el, terms, req);
  el.innerHTML = `<p class="notice muted">Searching phenotypes…</p>`;
  try {
    const [data, onto] = await Promise.all([
      (await fetch(`/api/phenotype-search?q=${encodeURIComponent(terms[0] || q.trim())}&limit=40`)).json(),
      ensurePhenotypeOntology(),
    ]);
    if (req !== searchPageReq) return;
    if (!data.terms || !data.terms.length) {
      el.innerHTML = `<p class="notice">No curated phenotypes match “${escapeHtml(q)}”.</p>`;
      return;
    }
    const shown = data.count < data.totalTerms ? ` (showing ${data.count})` : "";
    // Unique genes across the shown terms, each with the term(s) it appears under.
    const byGene = new Map();
    data.terms.forEach((t) => t.genes.forEach((g) => {
      const e = byGene.get(g.ddb) || { ddb: g.ddb, symbol: g.symbol, phenotypes: [] };
      if (!e.phenotypes.includes(t.term)) e.phenotypes.push(t.term);
      byGene.set(g.ddb, e);
    }));
    const dlGenes = [...byGene.values()];
    el.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px">
        <p class="notice muted" style="margin:0">${data.totalTerms} phenotype${data.totalTerms === 1 ? "" : "s"} matching “${escapeHtml(q)}”${shown} · ${dlGenes.length} gene${dlGenes.length === 1 ? "" : "s"}.</p>
        ${phenoDlBtn}
      </div>
      ${data.terms.map((t) => {
        const o = onto[(t.term || "").toLowerCase()];
        const def = o && o.definition
          ? `<p style="font-size:.8125rem;color:var(--muted,#6b7280);margin:2px 0 8px">${escapeHtml(o.definition)}${o.synonyms && o.synonyms.length ? ` <span style="opacity:.85">(also: ${o.synonyms.slice(0, 3).map(escapeHtml).join(", ")})</span>` : ""}</p>`
          : "";
        const CAP = 100;                       // keep the DOM sane for common phenotypes
        const shownGenes = t.genes.slice(0, CAP);
        const more = t.genes.length - shownGenes.length;
        return `
        <div class="data-block" style="margin-bottom:14px">
          <h3 style="font-size:0.9375rem">${escapeHtml(t.term)} <span style="font-weight:500;color:var(--muted,#6b7280)">· ${t.genes.length} gene${t.genes.length === 1 ? "" : "s"}</span></h3>
          ${def}
          <ul class="list">
            ${shownGenes.map((g) => phenoGeneRow(g)).join("")}
          </ul>
          ${more > 0 ? `<p style="font-size:.78rem;color:var(--muted,#6b7280);margin:8px 0 0">+${more} more gene${more === 1 ? "" : "s"} — use “Download genes (TSV)” for the full list.</p>` : ""}
        </div>`;
      }).join("")}`;
    wirePhenotypeDownload(el, dlGenes, `phenotype_${(terms[0] || q).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || "search"}`);
  } catch {
    if (req !== searchPageReq) return;
    el.innerHTML = `<p class="notice">Phenotype search is unavailable right now.</p>`;
  }
}

// Combinatorial phenotype search: genes with all (AND) / any (OR) of several terms.
async function runPhenotypeCombine(el, terms, req) {
  el.innerHTML = `<p class="notice muted">Combining ${terms.length} phenotypes…</p>`;
  try {
    const data = await (await fetch(`/api/phenotype-combine?terms=${encodeURIComponent(terms.join(";"))}&op=${phenoCombineOp}`)).json();
    if (req !== searchPageReq) return;
    if (data.error) { el.innerHTML = `<p class="notice">${escapeHtml(data.error)}</p>`; return; }
    const glue = data.op === "and" ? " and " : " or ";
    const summary = (data.inputs || []).map((i) => `“${escapeHtml(i.query)}” (${i.geneCount})`).join(glue);
    const opWord = data.op === "and" ? "all" : "any";
    if (!data.count) {
      el.innerHTML = `<p class="notice">No genes have ${opWord} of: ${summary}.</p>`;
      return;
    }
    el.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:10px">
        <p class="notice muted" style="margin:0"><strong>${data.count}</strong> gene${data.count === 1 ? "" : "s"} with ${opWord} of: ${summary}.</p>
        ${phenoDlBtn}
      </div>
      <div class="technique-links">
        ${data.genes.map((g) => `<a class="technique-link curated-xref" data-ddb-ref="${escapeHtml(g.ddb)}" href="/gene/${encodeURIComponent(g.symbol)}" title="${escapeHtml((g.phenotypes || []).join('; '))}"><span>${escapeHtml(g.symbol)}</span><small>${escapeHtml((g.phenotypes || []).slice(0, 2).join('; '))}${(g.phenotypes || []).length > 2 ? '…' : ''}</small></a>`).join("")}
      </div>`;
    wirePhenotypeDownload(el, data.genes, `phenotype_combo_${data.op}`);
  } catch {
    if (req !== searchPageReq) return;
    el.innerHTML = `<p class="notice">Phenotype search is unavailable right now.</p>`;
  }
}

async function runGOTermSearch(el, q, aspectFilter, req) {
  el.innerHTML = `<p class="notice muted">Searching the Gene Ontology…</p>`;
  try {
    const url = `https://www.ebi.ac.uk/QuickGO/services/ontology/go/search?query=${encodeURIComponent(q)}&limit=25&page=1`;
    const data = await (await fetch(url, { headers: { Accept: "application/json" } })).json();
    if (req !== searchPageReq) return;
    let results = (data.results || []).filter((r) => !r.isObsolete);
    if (aspectFilter) results = results.filter((r) => r.aspect === aspectFilter);
    if (!results.length) {
      el.innerHTML = `<p class="notice">No ${aspectFilter ? "localization" : "GO"} terms match “${escapeHtml(q)}”.</p>`;
      return;
    }
    el.innerHTML = `
      <p class="notice muted">${results.length} term${results.length === 1 ? "" : "s"} matching “${escapeHtml(q)}”. Select one to see the annotated <em>D. discoideum</em> genes.</p>
      <ul class="list">
        ${results.map((r) => `
          <li>
            <strong><a class="go-search-link" data-go-ref="${escapeHtml(r.id)}" href="/go/${encodeURIComponent(r.id)}">${escapeHtml(r.name)}</a></strong>
            <span>${escapeHtml(r.id)} · ${escapeHtml(GO_ASPECT_LABEL[r.aspect] || r.aspect || "")}${r.definition?.text ? ` — ${escapeHtml(r.definition.text)}` : ""}</span>
          </li>`).join("")}
      </ul>`;
  } catch {
    if (req !== searchPageReq) return;
    el.innerHTML = `<p class="notice">${aspectFilter ? "Localization" : "GO term"} search is unavailable right now.</p>`;
  }
}

// --- OMA orthologs ---
const omaCache = new Map();

async function loadOMAResults(gene) {
  const container = document.querySelector("[data-oma-results]");
  if (!container) return;
  if (!gene.uniprot) {
    container.innerHTML = `<p class="notice">No UniProt ID available — ortholog lookup requires a UniProt accession.</p>`;
    return;
  }
  try {
    if (omaCache.has(gene.id)) {
      renderOMAResults(gene, omaCache.get(gene.id), container);
      return;
    }
    const res = await fetch(`https://omabrowser.org/api/protein/${encodeURIComponent(gene.uniprot)}/orthologs/?format=json`);
    if (!res.ok) throw new Error("OMA fetch failed");
    const data = await res.json();
    const orthologs = Array.isArray(data) ? data : data.results || [];
    omaCache.set(gene.id, orthologs);
    renderOMAResults(gene, orthologs, container);
  } catch {
    container.innerHTML = `<p class="notice">OMA ortholog data could not be loaded.</p>`;
  }
}

// Key model organisms, in display priority order. Matched against the OMA
// scientific name (substring). The most useful row for a curator is almost
// always the human 1:1 ortholog, so Human leads.
const OMA_MODEL_ORGANISMS = [
  { match: "Homo sapiens", label: "Human" },
  { match: "Mus musculus", label: "Mouse" },
  { match: "Rattus norvegicus", label: "Rat" },
  { match: "Danio rerio", label: "Zebrafish" },
  { match: "Xenopus tropicalis", label: "Frog (X. tropicalis)" },
  { match: "Xenopus laevis", label: "Frog (X. laevis)" },
  { match: "Drosophila melanogaster", label: "Fruit fly" },
  { match: "Caenorhabditis elegans", label: "C. elegans" },
  { match: "Saccharomyces cerevisiae", label: "Budding yeast" },
  { match: "Schizosaccharomyces pombe", label: "Fission yeast" },
  { match: "Arabidopsis thaliana", label: "Arabidopsis" },
  { match: "Dictyostelium", label: "Dictyostelid" },
  { match: "Polysphondylium", label: "Dictyostelid" },
  { match: "Cavenderia", label: "Dictyostelid" },
  { match: "Heterostelium", label: "Dictyostelid" },
];

// A 1:1 ortholog is the cleanest evolutionary correspondence; rank it first.
const OMA_REL_RANK = { "1:1": 0, "1:n": 1, "m:1": 2, "m:n": 3 };

function omaRelBadge(rel) {
  if (!rel) return "";
  const one2one = rel === "1:1";
  const bg = one2one ? "var(--accent-soft,#d1fae5)" : "var(--surface-2,#f3f4f6)";
  const fg = one2one ? "var(--accent-strong,#065f46)" : "var(--muted,#6b7280)";
  return `<span title="OMA orthology relationship type" style="display:inline-block;margin-left:8px;padding:1px 6px;border-radius:6px;font-size:0.6875rem;font-weight:600;background:${bg};color:${fg}">${escapeHtml(rel)}</span>`;
}

function renderOMAResults(gene, orthologs, container) {
  if (!orthologs.length) {
    container.innerHTML = `<p class="notice">No orthologs found in OMA for ${escapeHtml(gene.uniprot)}.</p>`;
    return;
  }
  // Normalize each ortholog and tag it with its model-organism rank (if any).
  const rows = orthologs.map((o) => {
    const sci = o.species?.species || o.species?.sciname || "Unknown species";
    const modelIdx = OMA_MODEL_ORGANISMS.findIndex((m) => sci.includes(m.match));
    return {
      omaid: o.omaid,
      canonicalid: o.canonicalid || "",
      sci,
      rel: o.rel_type || "",
      distance: typeof o.distance === "number" ? o.distance : Infinity,
      modelIdx,
      modelLabel: modelIdx >= 0 ? OMA_MODEL_ORGANISMS[modelIdx].label : "",
    };
  });

  const relRank = (r) => (r.rel in OMA_REL_RANK ? OMA_REL_RANK[r.rel] : 9);

  const models = rows
    .filter((r) => r.modelIdx >= 0)
    .sort((a, b) => a.modelIdx - b.modelIdx || relRank(a) - relRank(b) || a.distance - b.distance);

  const others = rows
    .filter((r) => r.modelIdx < 0)
    .sort((a, b) => relRank(a) - relRank(b) || a.distance - b.distance);
  const oneToOne = rows.filter((r) => r.rel === "1:1").length;

  const CAP = 100; // keep the DOM light; the search box + OMA link cover the long tail
  const rowHtml = (r) => `<li>
    <strong><a href="https://omabrowser.org/oma/vps/${encodeURIComponent(r.omaid)}/" target="_blank" rel="noopener">${escapeHtml(r.canonicalid || r.omaid)}</a></strong>${omaRelBadge(r.rel)}
    <span>${r.modelLabel ? `<span style="font-weight:600;color:var(--text,#111827)">${escapeHtml(r.modelLabel)}</span> · ` : ""}${escapeHtml(r.sci)}</span>
  </li>`;
  const sectionHead = (txt) => `<h4 class="oma-subhead">${escapeHtml(txt)}</h4>`;
  const listBlock = (arr) => `<ul class="list">${arr.map(rowHtml).join("")}</ul>`;

  container.innerHTML = `
    <p class="oma-summary">${orthologs.length.toLocaleString()} orthologs across all species${oneToOne ? ` · ${oneToOne} one-to-one` : ""}.</p>
    <input type="search" class="oma-search" placeholder="Search orthologs by organism or id…" aria-label="Search orthologs">
    <div class="oma-list"></div>
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin-top:14px">
      <a class="text-link" href="https://omabrowser.org/oma/vps/${encodeURIComponent(gene.uniprot)}/" target="_blank" rel="noopener">View all ${orthologs.length} orthologs on OMA Browser →</a>
    </p>`;

  const listEl = container.querySelector(".oma-list");
  const searchEl = container.querySelector(".oma-search");
  let expanded = false;

  const paint = () => {
    const q = searchEl.value.trim().toLowerCase();
    if (q) {
      const hits = rows
        .filter((r) =>
          r.sci.toLowerCase().includes(q) ||
          (r.canonicalid || "").toLowerCase().includes(q) ||
          (r.omaid || "").toLowerCase().includes(q) ||
          (r.modelLabel || "").toLowerCase().includes(q))
        .sort((a, b) => (a.modelIdx < 0) - (b.modelIdx < 0) || relRank(a) - relRank(b) || a.distance - b.distance);
      if (!hits.length) {
        listEl.innerHTML = `<p class="notice muted">No orthologs match “${escapeHtml(searchEl.value.trim())}”.</p>`;
        return;
      }
      listEl.innerHTML =
        `<p class="oma-count">${hits.length} match${hits.length === 1 ? "" : "es"}${hits.length > CAP ? ` · showing ${CAP}` : ""}</p>` +
        listBlock(hits.slice(0, CAP));
      return;
    }
    if (!expanded) {
      listEl.innerHTML = `<button type="button" class="oma-toggle" data-oma-toggle="open">Show all ${rows.length.toLocaleString()} orthologs ▾</button>`;
      return;
    }
    const modelsHtml = models.length ? sectionHead("Model organisms") + listBlock(models) : "";
    let othersHtml = "";
    if (others.length) {
      othersHtml = sectionHead(`Other species (${others.length})`) + listBlock(others.slice(0, CAP)) +
        (others.length > CAP ? `<p class="oma-count">Showing ${CAP} of ${others.length} — search above or use OMA Browser for the rest.</p>` : "");
    }
    listEl.innerHTML = modelsHtml + othersHtml +
      `<button type="button" class="oma-toggle" data-oma-toggle="close" style="margin-top:12px">Show less ▴</button>`;
  };

  searchEl.addEventListener("input", paint);
  listEl.addEventListener("click", (e) => {
    const t = e.target.closest("[data-oma-toggle]");
    if (!t) return;
    expanded = t.dataset.omaToggle === "open";
    paint();
  });
  paint();
}

// --- Post-translational modifications (UniProt sequence features) ---
const ptmCache = new Map();
const PTM_TYPES = new Set(["Modified residue", "Glycosylation", "Lipidation", "Disulfide bond", "Cross-link"]);

async function loadPTMs(gene) {
  const container = document.querySelector("[data-ptm-results]");
  if (!container) return;
  if (!gene.uniprot) {
    container.innerHTML = `<p class="notice">No UniProt accession for ${escapeHtml(gene.symbol)} — PTM annotations require a UniProt entry.</p>`;
    return;
  }
  try {
    let features;
    if (ptmCache.has(gene.id)) {
      features = ptmCache.get(gene.id);
    } else {
      const res = await fetch(`https://rest.uniprot.org/uniprotkb/${encodeURIComponent(gene.uniprot)}.json?fields=ft_mod_res,ft_carbohyd,ft_lipid,ft_disulfid,ft_crosslnk`);
      if (!res.ok) throw new Error("UniProt fetch failed");
      const data = await res.json();
      features = (data.features || []).filter((f) => PTM_TYPES.has(f.type));
      ptmCache.set(gene.id, features);
    }
    if (state.activeGene !== gene || state.activeTab !== "PTMs") return;
    if (!features.length) {
      container.innerHTML = `<p class="notice">No post-translational modifications are annotated in UniProt for ${escapeHtml(gene.uniprot)}.</p>`;
      return;
    }
    const byType = {};
    for (const f of features) (byType[f.type] = byType[f.type] || []).push(f);
    const order = ["Modified residue", "Glycosylation", "Lipidation", "Disulfide bond", "Cross-link"].filter((t) => byType[t]);
    container.innerHTML = order.map((t) => `
      <div style="margin-bottom:20px">
        <h4 style="margin:0 0 8px;font-size:0.875rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted,#6b7280)">${escapeHtml(t)} <span style="font-weight:500;text-transform:none;letter-spacing:0">(${byType[t].length})</span></h4>
        <ul class="list">
          ${byType[t].map((f) => {
            const s = f.location?.start?.value, e = f.location?.end?.value;
            const pos = (s && e && s !== e) ? `${s}–${e}` : `${s ?? "?"}`;
            const refs = [...new Set((f.evidences || []).filter((ev) => ev.source === "PubMed" && ev.id)
              .map((ev) => `<a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/${escapeHtml(ev.id)}/" target="_blank" rel="noopener">PMID ${escapeHtml(ev.id)}</a>`))].join(", ");
            return `<li>
              <strong>${escapeHtml(f.description || t)}</strong>
              <span>Position ${escapeHtml(pos)}${refs ? " · " + refs : ""}</span>
            </li>`;
          }).join("")}
        </ul>
      </div>`).join("") +
      `<p style="font-size:0.75rem;color:var(--muted,#6b7280);margin-top:4px">Source: <a class="text-link" href="https://www.uniprot.org/uniprotkb/${escapeHtml(gene.uniprot)}/entry#ptm_processing" target="_blank" rel="noopener">UniProt ${escapeHtml(gene.uniprot)}</a> sequence annotations.</p>`;
  } catch {
    container.innerHTML = `<p class="notice">PTM annotations could not be loaded right now.</p>`;
  }
}

const pdbCache = new Map();

async function fetchPDBResults(gene) {
  if (pdbCache.has(gene.id)) return pdbCache.get(gene.id);
  if (!gene.uniprot) { pdbCache.set(gene.id, []); return []; }

  const query = {
    query: {
      type: "terminal",
      service: "text",
      parameters: {
        attribute: "rcsb_polymer_entity_container_identifiers.reference_sequence_identifiers.database_accession",
        operator: "exact_match",
        value: gene.uniprot
      }
    },
    return_type: "entry"
  };

  // GET form (?json=) of the RCSB search so it routes through our /api/ext
  // proxy like the other external calls (the v2 API accepts either).
  const response = await fetch("https://search.rcsb.org/rcsbsearch/v2/query?json=" +
    encodeURIComponent(JSON.stringify(query)));
  if (response.status === 204) { pdbCache.set(gene.id, []); return []; }
  if (!response.ok) throw new Error("PDB search failed");
  const data = await response.json();
  const ids = (data.result_set || []).map((r) => r.identifier);

  if (!ids.length) { pdbCache.set(gene.id, []); return []; }

  const details = await Promise.all(ids.map(async (pdbId) => {
    try {
      const r = await fetch(`https://data.rcsb.org/rest/v1/core/entry/${pdbId}`);
      if (!r.ok) return { pdbId, title: pdbId, method: "", resolution: "" };
      const d = await r.json();
      return {
        pdbId,
        title: d.struct?.title || pdbId,
        method: d.exptl?.[0]?.method || "",
        resolution: d.refine?.[0]?.ls_d_res_high ? `${d.refine[0].ls_d_res_high} Å` : ""
      };
    } catch {
      return { pdbId, title: pdbId, method: "", resolution: "" };
    }
  }));

  pdbCache.set(gene.id, details);
  return details;
}

const DOMAIN_COLORS = ["#0b746a", "#6b2fb3", "#b45309", "#1d4ed8", "#be123c", "#047857", "#7c3aed", "#0891b2"];
function domainColor(s) {
  let h = 0;
  for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return DOMAIN_COLORS[h % DOMAIN_COLORS.length];
}

// Per-residue protein conservation across the dictyostelid genomes (on-demand).
function loadConservation(gene) {
  const el = document.querySelector("[data-conservation]");
  if (!el) return;
  if (!gene.uniprot && !/^DDB_G\d+$/.test(gene.veupath || gene.ddb || "")) { el.innerHTML = ""; return; }
  el.innerHTML = `
    <h3>Conservation across dictyostelids <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— tblastn across species</span></h3>
    <p style="font-size:0.8125rem;color:var(--muted,#6b7280);margin:0 0 10px">Per-residue protein conservation across the sequenced dictyostelids — darker = more conserved. Runs on demand.</p>
    <button type="button" id="conservation-run">Compute conservation</button>
    <div data-conservation-results style="margin-top:12px"></div>`;
  const btn = document.getElementById("conservation-run");
  if (btn) btn.addEventListener("click", () => runConservation(gene));
}

async function runConservation(gene) {
  const out = document.querySelector("[data-conservation-results]");
  const btn = document.getElementById("conservation-run");
  if (!out || (btn && btn.disabled)) return;
  if (btn) { btn.disabled = true; btn.textContent = "Computing…"; }
  const ddb = gene.veupath || gene.ddb;
  out.innerHTML = `<p class="notice muted">Running tblastn across the sequenced species…</p>`;
  let data;
  try {
    data = await pollJob(() => fetch(`/api/conservation?ddb=${encodeURIComponent(ddb)}&async=1`).then((r) => r.json()));
    if (data.error) throw new Error(data.error);
  } catch {
    out.innerHTML = `<p class="notice">Conservation could not be computed.</p>`;
    if (btn) { btn.disabled = false; btn.textContent = "Compute conservation"; }
    return;
  }
  if (state.activeGene !== gene || state.activeTab !== "Structures") return;
  const c = data.conservation || [];
  const L = data.length || c.length;
  if (!L || !data.homologs) { out.innerHTML = `<p class="notice muted">No homologs found in the other genomes.</p>`; if (btn) { btn.disabled = false; btn.textContent = "Compute conservation"; } return; }
  const W = 760, H = 30, pad = 4, cols = Math.min(L, 600), colW = (W - 2 * pad) / cols;
  const shade = (f) => `rgb(${Math.round(231 - f * 231)}, ${Math.round(238 - f * 155)}, ${Math.round(247 - f * 92)})`; // light -> navy
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="none" role="img" aria-label="Conservation track">`;
  for (let i = 0; i < cols; i++) {
    const a = Math.floor(i * L / cols), b = Math.max(a + 1, Math.floor((i + 1) * L / cols));
    let s = 0; for (let j = a; j < b; j++) s += c[j] || 0;
    const f = s / (b - a);
    svg += `<rect x="${(pad + i * colW).toFixed(2)}" y="4" width="${(colW + 0.5).toFixed(2)}" height="${H - 8}" fill="${shade(f)}"/>`;
  }
  svg += `</svg>`;
  const mean = c.reduce((a, b) => a + b, 0) / (c.length || 1);
  out.innerHTML = `${svg}
    <p style="font-size:0.72rem;color:var(--muted,#6b7280);margin:6px 0 0">${data.homologs} dictyostelid homolog${data.homologs === 1 ? "" : "s"} · mean conservation ${(mean * 100).toFixed(0)}% · darker = identical across more species. Query-anchored from pairwise tblastn alignments (not a multiple alignment).</p>`;
  if (btn) { btn.disabled = false; btn.textContent = "Re-run"; }
}

async function loadProteinProps(gene) {
  const el = document.querySelector("[data-protein-props]");
  if (!el) return;
  const ddb = gene.veupath || gene.ddb || "";
  if (!/^DDB_G\d+$/.test(ddb)) { el.innerHTML = ""; return; }
  el.innerHTML = `<h3>Protein properties</h3><p class="notice muted">Computing…</p>`;
  let d;
  try { d = await (await fetch(`/api/protein-props?ddb=${encodeURIComponent(ddb)}`)).json(); }
  catch { el.innerHTML = ""; return; }
  if (state.activeGene !== gene || state.activeTab !== "Structures") return;
  if (!d || d.error || !d.length) { el.innerHTML = ""; return; }
  const water = d.gravy > 0 ? "hydrophobic" : "hydrophilic";
  const item = (v, l) => `<span style="display:inline-block"><strong style="font-size:1.05rem">${v}</strong> <span style="color:var(--muted,#6b7280);font-size:.8125rem">${l}</span></span>`;
  el.innerHTML = `
    <h3>Protein properties <span style="font-size:0.75rem;font-weight:500;color:var(--muted,#6b7280)">— computed from the sequence</span></h3>
    <div style="display:flex;gap:22px;flex-wrap:wrap;align-items:baseline">
      ${item(d.length.toLocaleString(), "residues")}
      ${item(d.mw_kda + " kDa", "mol. weight")}
      ${item(d.pi, "isoelectric point")}
      ${item(d.gravy, `GRAVY · ${water}`)}
    </div>`;
}

async function loadDomains(gene) {
  const el = document.querySelector("[data-domains]");
  if (!el) return;
  const ddb = (gene.veupath || gene.ddb || "").toUpperCase();
  let data;
  try {
    // Prefer the precomputed store (server reads domains.json, ~2 KB per gene);
    // fall back to the live InterPro proxy for genes not yet cached.
    let res = ddb ? await fetch(`/api/domains?ddb=${encodeURIComponent(ddb)}`) : null;
    if (res && res.ok) {
      data = await res.json();
    } else if (gene.uniprot) {
      res = await fetch(`/api/domains?acc=${encodeURIComponent(gene.uniprot)}`);
      data = await res.json();
      if (!res.ok) throw new Error(data.error || "failed");
    } else {
      data = { length: 0, domains: [] };
    }
  } catch {
    if (state.activeGene === gene && state.activeTab === "Structures") {
      el.innerHTML = `<p class="notice muted">Domain data could not be loaded.</p>`;
    }
    return;
  }
  if (state.activeGene !== gene || state.activeTab !== "Structures") return;
  const len = data.length || 0;
  const all = data.domains || [];
  if (!len || !all.length) {
    // Fall back to dictyBase's own InterPro domain table for genes the primary
    // (UniProt/InterPro) store doesn't cover.
    const extras = await fetchGeneExtras(ddb);
    if (state.activeGene !== gene || state.activeTab !== "Structures") return;
    const dd = (extras && extras.domains) || [];
    el.innerHTML = dd.length
      ? `<h3>Protein domains <span style="${SUB}">— dictyBase / InterPro</span></h3>
         <ul class="list">${dd.map((d) => `<li><strong>${escapeHtml(d.name || d.id)}</strong><span>${escapeHtml(d.db || "")}${d.interpro ? ` · ${escapeHtml(d.interpro)}` : ""}${d.start != null ? ` · ${d.start}–${d.end}` : ""}</span></li>`).join("")}</ul>`
      : `<p class="notice muted">No domain annotations found${gene.uniprot ? ` for ${escapeHtml(gene.uniprot)}` : ""}.</p>`;
    return;
  }

  // Domains for the architecture bar: prefer InterPro's integrated,
  // non-redundant domain set (covers e.g. the myosin tail that Pfam omits),
  // then Pfam, then CDD, then anything positional.
  const positional = (db) => all.filter((d) => d.db === db && (d.type === "domain" || d.type === "repeat"));
  let boxes = positional("interpro");
  if (!boxes.length) boxes = positional("pfam");
  if (!boxes.length) boxes = positional("cdd");
  if (!boxes.length) boxes = all.filter((d) => (d.type === "domain" || d.type === "repeat"));

  const W = 600, H = 44, pad = 4, ty = 18, th = 12;
  const x = (p) => pad + (Math.max(0, Math.min(len, p)) / len) * (W - 2 * pad);
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="xMinYMid meet" role="img" aria-label="Protein domain architecture, ${len} amino acids">`;
  svg += `<line x1="${pad}" y1="${ty + th / 2}" x2="${W - pad}" y2="${ty + th / 2}" stroke="#d7dee0" stroke-width="2"/>`;
  for (const d of boxes) {
    const bx = x(d.start), bw = Math.max(2, x(d.end) - x(d.start));
    svg += `<rect x="${bx.toFixed(1)}" y="${ty}" width="${bw.toFixed(1)}" height="${th}" rx="2" fill="${domainColor(d.accession || d.name)}"><title>${escapeHtml(d.name || d.accession)} (${d.start}–${d.end})</title></rect>`;
  }
  svg += `<text x="${pad}" y="${ty - 4}" font-size="9" fill="#6b7280">1</text>`;
  svg += `<text x="${W - pad}" y="${ty - 4}" font-size="9" fill="#6b7280" text-anchor="end">${len} aa</text>`;
  svg += `</svg>`;

  // Legend / full list (domains first, then families/superfamilies), deduped.
  const seen = new Set();
  const list = all
    .filter((d) => { const k = d.accession + d.start + d.end; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.start - b.start)
    .map((d) => {
      const url = d.db === "pfam" ? `https://www.ebi.ac.uk/interpro/entry/pfam/${d.accession}/`
        : d.db === "interpro" ? `https://www.ebi.ac.uk/interpro/entry/InterPro/${d.accession}/` : "";
      const sw = (d.type === "domain" || d.type === "repeat") ? `<span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${domainColor(d.accession || d.name)};margin-right:6px"></span>` : `<span style="display:inline-block;width:9px;height:9px;margin-right:6px"></span>`;
      const nm = url ? `<a class="text-link" href="${url}" target="_blank" rel="noopener">${escapeHtml(d.name || d.accession)}</a>` : escapeHtml(d.name || d.accession);
      return `<li>${sw}${nm} <span style="color:var(--muted,#6b7280)">· ${escapeHtml(d.type)} · ${escapeHtml(d.db)} · ${d.start}–${d.end}</span></li>`;
    }).join("");
  el.innerHTML = `<div style="margin-bottom:10px">${svg}</div><ul class="list" style="font-size:0.8125rem">${list}</ul>`;
}

async function loadPDBResults(gene) {
  const container = document.querySelector("[data-pdb-results]");
  if (!container) return;
  try {
    const entries = await fetchPDBResults(gene);
    if (state.activeGene !== gene || state.activeTab !== "Structures") return;
    if (!entries.length) {
      container.innerHTML = `<p class="notice">No experimental structures found in PDB for UniProt ${escapeHtml(gene.uniprot)}.</p>`;
      return;
    }
    container.innerHTML = `
      <ul class="list pubmed-list">
        ${entries.map((e) => `
          <li>
            <strong><a href="https://www.rcsb.org/structure/${escapeHtml(e.pdbId)}" target="_blank" rel="noopener">${escapeHtml(e.pdbId)}</a></strong>
            <span>${escapeHtml([e.title, e.method, e.resolution].filter(Boolean).join(" · "))}</span>
          </li>
        `).join("")}
      </ul>
    `;
  } catch {
    container.innerHTML = `<p class="notice">PDB results could not be loaded right now.</p>`;
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const first = rankedGenes(input.value)[0];
  if (first) {
    openGene(first);
    suggestions.innerHTML = "";
    return;
  }
  const query = input.value.trim();
  if (!query) return;

  // Full-catalog match (e.g. "dscA-1") — open via the rich NCBI/UniProt path.
  const indexFirst = searchIndex(query, 1)[0];
  if (indexFirst) {
    suggestions.innerHTML = "";
    openRemoteGene(indexFirst.ncbiGene);
    return;
  }

  // UniProt ID shortcut
  if (looksLikeUniProt(query)) {
    suggestions.innerHTML = "";
    openUniProtGene(query);
    return;
  }

  // AX2-214 gene id — resolve through the orthogroups (server) and open the AX4
  // gene. One hit navigates straight there; several (a paralog family) open the
  // suggestion list so the user picks.
  if (looksLikeAltGeneId(query)) {
    try {
      const data = await (await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=10`)).json();
      const hits = (data.results || []).filter((r) => r.via && /^DDB_G\d+$/.test(r.ddb || ""));
      if (hits.length === 1) {
        suggestions.innerHTML = "";
        history.pushState(null, "", `/gene/${encodeURIComponent(hits[0].symbol || hits[0].ddb)}`);
        hydrateFromRoute();
        return;
      }
      if (hits.length > 1) { fetchAX2Suggestions(query); input.focus(); return; }
    } catch { /* fall through to NCBI */ }
  }

  // No gene matched — if the query names a tool or page, go there instead of NCBI.
  const pageHit = matchSitePages(query, 1)[0];
  if (pageHit) {
    suggestions.innerHTML = "";
    if (/^https?:/.test(pageHit.href)) { window.open(pageHit.href, "_blank", "noopener"); }
    else { history.pushState(null, "", pageHit.href); hydrateFromRoute(); }
    return;
  }

  // Fall back to NCBI search
  showHomeChrome(false);
  recordShell.removeAttribute("hidden");
  recordShell.innerHTML = `<div class="empty-state"><p class="notice muted">Searching NCBI for <em>${escapeHtml(query)}</em>…</p></div>`;
  scrollToEl(recordShell);
  try {
    const searchParams = new URLSearchParams({ db: "gene", retmax: "1", retmode: "json", term: buildNCBITerm(query) });
    const res = await fetch(`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${searchParams}`);
    const data = await res.json();
    let id = data.esearchresult?.idlist?.[0];
    if (id) {
      openRemoteGene(id);
    } else {
      recordShell.innerHTML = `<div class="empty-state"><h2>No results for "${escapeHtml(query)}"</h2><p>Try a gene symbol, DDB ID, UniProt accession, or protein name.</p></div>`;
    }
  } catch {
    recordShell.innerHTML = `<div class="empty-state"><p class="notice">Search failed. Check your connection and try again.</p></div>`;
  }
});

input.addEventListener("input", () => renderSuggestions(input.value));

// --- Accessible combobox keyboard navigation for the gene-search autocomplete ---
// The suggestion dropdown is rendered as `.suggestion` buttons inside
// `#suggestions` by several code paths (renderSuggestions / fetchNCBISuggestions).
// Rather than touch each render site, a MutationObserver re-applies the listbox
// ARIA wiring (role="option" + unique ids) whenever the dropdown contents change.
let suggestionActiveIndex = -1;

function suggestionOptions() {
  return Array.from(suggestions.querySelectorAll(".suggestion"));
}

function decorateSuggestionOptions() {
  const opts = suggestionOptions();
  opts.forEach((opt, i) => {
    opt.setAttribute("role", "option");
    if (!opt.id) opt.id = `suggestion-option-${i}`;
    opt.setAttribute("aria-selected", "false");
  });
  input.setAttribute("aria-expanded", opts.length ? "true" : "false");
  // The DOM was just replaced — any previous highlight is gone.
  suggestionActiveIndex = -1;
  input.removeAttribute("aria-activedescendant");
}

const suggestionObserver = new MutationObserver(decorateSuggestionOptions);
suggestionObserver.observe(suggestions, { childList: true });

function setActiveSuggestion(index) {
  const opts = suggestionOptions();
  if (!opts.length) return;
  // Wrap at the ends.
  if (index < 0) index = opts.length - 1;
  if (index >= opts.length) index = 0;
  opts.forEach((opt, i) => opt.setAttribute("aria-selected", i === index ? "true" : "false"));
  opts.forEach((opt) => opt.classList.remove("is-active"));
  const active = opts[index];
  active.classList.add("is-active");
  active.scrollIntoView({ block: "nearest" });
  input.setAttribute("aria-activedescendant", active.id);
  suggestionActiveIndex = index;
}

function clearSuggestions() {
  suggestions.innerHTML = "";
  suggestionActiveIndex = -1;
  input.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
}

input.addEventListener("keydown", (event) => {
  const opts = suggestionOptions();
  switch (event.key) {
    case "ArrowDown":
      if (!opts.length) return;
      event.preventDefault();
      setActiveSuggestion(suggestionActiveIndex + 1);
      break;
    case "ArrowUp":
      if (!opts.length) return;
      event.preventDefault();
      setActiveSuggestion(suggestionActiveIndex - 1);
      break;
    case "Enter":
      // Activate the highlighted suggestion via the existing click path.
      // With nothing highlighted, fall through to the form's submit handler.
      if (suggestionActiveIndex >= 0 && opts[suggestionActiveIndex]) {
        event.preventDefault();
        opts[suggestionActiveIndex].click();
      }
      break;
    case "Escape":
      if (opts.length) {
        event.preventDefault();
        clearSuggestions();
        input.focus();
      }
      break;
  }
});

// On tool, search, screen and Gomer pages, a result link (gene / GO term /
// strain / organism) opens in a NEW TAB, so returning to the page doesn't wipe
// the query and results and force the user to run the search again. Capture
// phase + stopPropagation so this wins over the in-app navigation handlers.
// Modifier/middle clicks and other pages keep normal behavior.
document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0
      || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href^="/gene/"], a[href^="/go/"], a[href^="/strain/"], a[href^="/organisms/"]');
  if (!link) return;
  if (!/^\/(tools|search|screens|gomer)(\/|$)/.test(location.pathname)) return;
  event.preventDefault();
  event.stopPropagation();
  window.open(link.getAttribute("href"), "_blank", "noopener");
}, true);

document.addEventListener("click", (event) => {
  const mobileToggle = event.target.closest(".mobile-menu-toggle");
  if (mobileToggle && mobileMenu) {
    const isOpen = mobileMenu.classList.toggle("open");
    mobileToggle.setAttribute("aria-expanded", String(isOpen));
    return;
  }

  const navTrigger = event.target.closest(".nav-trigger");
  if (navTrigger) {
    const item = navTrigger.closest(".nav-item");
    const wasOpen = item.classList.contains("open");
    document.querySelectorAll(".nav-item.open").forEach((openItem) => {
      openItem.classList.remove("open");
      openItem.querySelector(".nav-trigger")?.setAttribute("aria-expanded", "false");
    });
    if (!wasOpen) {
      item.classList.add("open");
      navTrigger.setAttribute("aria-expanded", "true");
    }
    return;
  }

  if (!event.target.closest(".nav-item")) {
    document.querySelectorAll(".nav-item.open").forEach((openItem) => {
      openItem.classList.remove("open");
      openItem.querySelector(".nav-trigger")?.setAttribute("aria-expanded", "false");
    });
  }

  const researchDropdownTrigger = event.target.closest("[data-research-dropdown-trigger]");
  if (researchDropdownTrigger) {
    const dropdown = researchDropdownTrigger.closest(".research-dropdown");
    const isOpen = dropdown.classList.toggle("open");
    researchDropdownTrigger.setAttribute("aria-expanded", String(isOpen));
    return;
  }

  if (!event.target.closest(".research-dropdown")) {
    document.querySelectorAll(".research-dropdown.open").forEach((dropdown) => {
      dropdown.classList.remove("open");
      dropdown.querySelector("[data-research-dropdown-trigger]")?.setAttribute("aria-expanded", "false");
    });
  }

  if (event.target.closest(".menu-option")) {
    document.querySelectorAll(".nav-item.open").forEach((openItem) => {
      openItem.classList.remove("open");
      openItem.querySelector(".nav-trigger")?.setAttribute("aria-expanded", "false");
    });
    mobileMenu?.classList.remove("open");
    mobileMenuToggle?.setAttribute("aria-expanded", "false");
  }

  const techniqueLink = event.target.closest('a[href^="/research/techniques/"]');
  if (techniqueLink) {
    const slug = techniqueLink.getAttribute("href").split("/").filter(Boolean).pop();
    const technique = findTechniqueByToken(slug);
    if (technique) {
      event.preventDefault();
      openTechnique(technique);
    }
    return;
  }

  const toolLink = event.target.closest('a[href^="/tools/"]');
  if (toolLink) {
    const slug = toolLink.getAttribute("href").split("/").filter(Boolean).pop();
    if (["genome-browser", "blast", "proteomics", "spatial", "heatstress", "downloads", "enrichment", "api", "lab", "expression", "basket", "convert", "sequence", "geneset", "stats", "ai", "curate"].includes(slug)) {
      event.preventDefault();
      openTool(slug);
      return;
    }
  }

  const advLink = event.target.closest('a[href="/search/advanced"]');
  if (advLink) {
    event.preventDefault();
    openAdvancedFinder();
    return;
  }

  const citeToggle = event.target.closest(".cite-toggle");
  if (citeToggle) {
    const sym = citeToggle.dataset.citeSymbol || "";
    const existing = citeToggle.parentElement.querySelector(".cite-box");
    if (existing) { existing.remove(); return; }
    const today = new Date().toISOString().slice(0, 10);
    const box = document.createElement("span");
    box.className = "cite-box";
    box.style.cssText = "display:block;margin-top:6px;padding:8px 10px;background:var(--soft,#e7eef7);border-radius:6px;color:var(--ink,#1f2937);font-size:0.75rem;line-height:1.5";
    box.textContent = `dictyBase. ${sym} gene record. Duke University. Retrieved ${today} from ${location.origin}/gene/${sym}`;
    citeToggle.parentElement.appendChild(box);
    return;
  }

  const blastClear = event.target.closest("#blast-clear");
  if (blastClear) {
    const f = document.getElementById("blast-form");
    if (f) f.reset();
    return;
  }

  const organismLink = event.target.closest('a[href^="/organisms/"]');
  if (organismLink) {
    event.preventDefault();
    const id = organismLink.getAttribute("href").split("/").filter(Boolean).pop();
    openOrganism(id);
    return;
  }

  const eduLink = event.target.closest('a[href="/education"]');
  if (eduLink) {
    event.preventDefault();
    openEducation();
    return;
  }

  const startLink = event.target.closest('a[href="/start"]');
  if (startLink) {
    event.preventDefault();
    openStart();
    return;
  }

  const guideDismiss = event.target.closest(".search-guide-x");
  if (guideDismiss) {
    event.preventDefault();
    markGuideSeen();
    return;
  }

  const guideLink = event.target.closest('a[href="/guide"]');
  if (guideLink) {
    event.preventDefault();
    openGuide();
    return;
  }

  const areasLink = event.target.closest('a[href="/research-areas"]');
  if (areasLink) {
    event.preventDefault();
    openResearchAreas();
    return;
  }

  const communityLink = event.target.closest('a[href^="/community/"]');
  if (communityLink) {
    event.preventDefault();
    // Parse as a URL so a "?pi=" query (deep-link to a specific lab)
    // survives instead of being folded into the section slug.
    const u = new URL(communityLink.getAttribute("href"), location.origin);
    const slug = u.pathname.split("/").filter(Boolean).pop();
    history.pushState(null, "", u.pathname + u.search);
    openCommunity(slug, false);
    return;
  }

  const goLink = event.target.closest('a[href^="/go/"]');
  if (goLink) {
    event.preventDefault();
    openGOTerm(decodeURIComponent(goLink.getAttribute("href").split("/").filter(Boolean).pop()));
    return;
  }

  const strainLink = event.target.closest('a[href^="/strain/"]');
  if (strainLink) {
    event.preventDefault();
    openStrain(decodeURIComponent(strainLink.getAttribute("href").split("/").filter(Boolean).pop()));
    return;
  }

  const dataLink = event.target.closest('a[href="/data"]');
  if (dataLink) {
    event.preventDefault();
    openDataPage();
    return;
  }

  const citeLink = event.target.closest('a[href="/cite"]');
  if (citeLink) {
    event.preventDefault();
    openCite();
    return;
  }

  const newsArchiveLink = event.target.closest('a[href="/news/archive"]');
  if (newsArchiveLink) {
    event.preventDefault();
    openNewsArchive();
    return;
  }

  const newsLink = event.target.closest('a[href="/news"]');
  if (newsLink) {
    event.preventDefault();
    openNews();
    return;
  }

  const viewBrowserBtn = event.target.closest("[data-view-browser]");
  if (viewBrowserBtn) {
    event.preventDefault();
    if (state.activeGene) viewInBrowser(state.activeGene);
    return;
  }

  const toolsIndexLink = event.target.closest('a[href="/tools"]');
  if (toolsIndexLink) {
    event.preventDefault();
    openToolsIndex();
    return;
  }

  const researchLink = event.target.closest('a[href^="/research/"]');
  if (researchLink) {
    document.querySelectorAll(".research-dropdown.open").forEach((dropdown) => {
      dropdown.classList.remove("open");
      dropdown.querySelector("[data-research-dropdown-trigger]")?.setAttribute("aria-expanded", "false");
    });
    const slug = researchLink.getAttribute("href").split("/").filter(Boolean).pop();
    const resource = findResearchByToken(slug);
    if (resource) {
      event.preventDefault();
      openResearch(resource);
    }
    return;
  }

  const queryButton = event.target.closest("[data-query]");
  if (queryButton) {
    input.value = queryButton.dataset.query;
    const match = rankedGenes(input.value)[0];
    if (match) openGene(match);
    renderSuggestions("");
    return;
  }

  const xref = event.target.closest(".curated-xref");
  if (xref) {
    event.preventDefault();
    const ddb = xref.dataset.ddbRef;
    const hit = geneIndex.find((g) => g.id === ddb);
    suggestions.innerHTML = "";
    if (hit && hit.ncbiGene) {
      openRemoteGene(hit.ncbiGene);
    } else {
      // exact matches only: a link must open the gene it names, or say it cannot
      const label = xref.textContent.trim(), wanted = normalize(label);
      const featured = findGeneByToken(label);
      const listed = featured ? null : geneIndex.find((g) => normalize(g.id) === wanted || normalize(g.symbol) === wanted);
      if (featured) openGene(featured);
      else if (listed && listed.ncbiGene) openRemoteGene(listed.ncbiGene);
      else showNotFound({ kind: "gene", token: label });
    }
    return;
  }

  const hrefButton = event.target.closest(".suggestion[data-href]");
  if (hrefButton) {
    event.preventDefault();
    suggestions.innerHTML = "";
    if (input) input.value = "";
    const href = hrefButton.dataset.href;
    if (/^https?:/.test(href)) { window.open(href, "_blank", "noopener"); }
    else { history.pushState(null, "", href); hydrateFromRoute(); }
    return;
  }

  const geneButton = event.target.closest("[data-gene]");
  if (geneButton) {
    event.preventDefault();
    const gene = genes.find((item) => item.id === geneButton.dataset.gene);
    if (gene) {
      input.value = gene.symbol;
      openGene(gene);
      suggestions.innerHTML = "";
    }
    return;
  }

  const ncbiButton = event.target.closest("[data-ncbi-gene]");
  if (ncbiButton) {
    event.preventDefault();
    suggestions.innerHTML = "";
    openRemoteGene(ncbiButton.dataset.ncbiGene);
    return;
  }

  const uniprotButton = event.target.closest("[data-uniprot-gene]");
  if (uniprotButton) {
    suggestions.innerHTML = "";
    openUniProtGene(uniprotButton.dataset.uniprotGene);
    return;
  }

  const tabButton = event.target.closest("[data-tab]");
  if (tabButton && state.activeGene) {
    switchTab(tabButton.dataset.tab);
    setRoute(state.activeGene, state.activeTab);
  }

  const researchTab = event.target.closest("[data-research-tab]");
  if (researchTab) {
    const resource = findResearchByToken(researchTab.dataset.researchTab);
    if (resource) openResearch(resource);
  }

  const searchTab = event.target.closest("[data-search-tab]");
  if (searchTab) {
    openSearchPage(searchTab.dataset.searchTab);
    return;
  }

  const layerPill = event.target.closest("[data-layer]");
  if (layerPill) {
    toggleCurationLayer(layerPill.dataset.layer);
    paintGOTab();
    return;
  }

  const goRef = event.target.closest("[data-go-ref]");
  if (goRef) {
    event.preventDefault();
    openGOTerm(goRef.dataset.goRef);
    return;
  }
});

// Standard ARIA tabs keyboard pattern for the gene-record tab strip:
// Left/Right (and Home/End) move focus between tabs and activate the focused
// tab; Enter/Space activate the focused tab. Activation reuses switchTab so the
// existing lazy-load-on-open behavior is preserved.
recordShell.addEventListener("keydown", (event) => {
  const tab = event.target.closest('[role="tab"][data-tab]');
  if (!tab || !state.activeGene) return;
  const tabsList = Array.from(recordShell.querySelectorAll('[role="tab"][data-tab]'));
  const current = tabsList.indexOf(tab);
  let nextIndex = -1;
  switch (event.key) {
    case "ArrowRight":
    case "ArrowDown":
      nextIndex = (current + 1) % tabsList.length;
      break;
    case "ArrowLeft":
    case "ArrowUp":
      nextIndex = (current - 1 + tabsList.length) % tabsList.length;
      break;
    case "Home":
      nextIndex = 0;
      break;
    case "End":
      nextIndex = tabsList.length - 1;
      break;
    case "Enter":
    case " ":
      event.preventDefault();
      switchTab(tab.dataset.tab);
      setRoute(state.activeGene, state.activeTab);
      return;
    default:
      return;
  }
  event.preventDefault();
  const target = tabsList[nextIndex];
  if (!target) return;
  // Activate on focus (standard automatic-activation tabs pattern).
  switchTab(target.dataset.tab);
  setRoute(state.activeGene, state.activeTab);
  // switchTab rewrites tabindex; re-query and focus the now-active tab.
  recordShell.querySelector(`[role="tab"][data-tab="${target.dataset.tab}"]`)?.focus();
});

// A same-page #section link (e.g. a Downloads menu item while on /downloads)
// fires popstate too. Re-rendering then fights the jump to the section and
// overshoots, so when only the hash changed and its target is on the page,
// just scroll there.
window.addEventListener("popstate", () => {
  const sameRoute = window.location.pathname + window.location.search === lastRoutedPath;
  const target = sameRoute && window.location.hash && document.getElementById(window.location.hash.slice(1));
  if (target) { scrollToEl(target); return; }
  hydrateFromRoute();
});

// A proper not-found view (instead of silently showing the home page) for an
// unknown route or an unresolvable /gene/<token>. Offers a search box + the main
// destinations so a dead link is recoverable.
function renderNotFoundPage(opts) {
  const isGene = (opts && opts.kind) === "gene";
  const tok = (opts && opts.token) || window.location.pathname;
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">404</p>
        <h2>${isGene ? "Gene not found" : "Page not found"}</h2>
        <p>${isGene
          ? `No gene matching <strong>${escapeHtml(tok)}</strong> is in the catalog. It may be an outdated name — try a search, or the advanced finder.`
          : `<strong>${escapeHtml(tok)}</strong> isn’t a page on this site. Try a search or one of these:`}</p>
      </div></header>
      <div class="record-body">
        <form data-nf-search style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px">
          <input name="q" placeholder="Search genes (e.g. cln5, mhcA, rasG)" aria-label="Search genes" style="flex:1;min-width:240px;${FIELD}">
          <button type="submit" class="button primary">Search</button>
        </form>
        <ul class="list">
          <li><strong><a class="text-link" href="/">Home</a></strong><span>Gene search and overview</span></li>
          <li><strong><a class="text-link" href="/search/advanced">Advanced gene finder</a></strong><span>Filter the catalog by phenotype, ortholog, disease, expression</span></li>
          <li><strong><a class="text-link" href="/tools/blast">BLAST</a></strong><span>Search by sequence</span></li>
          <li><strong><a class="text-link" href="/start">Start here</a></strong><span>New to <em>Dictyostelium</em>?</span></li>
        </ul>
      </div>
    </article>`;
}

function showNotFound(opts) {
  hideContentSections();
  if (!toolsShell) return;
  toolsShell.innerHTML = renderNotFoundPage(opts);
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  const form = toolsShell.querySelector("[data-nf-search]");
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = (form.querySelector("input").value || "").trim();
    if (!q) return;
    history.pushState(null, "", `/search?q=${encodeURIComponent(q)}`);
    hydrateFromRoute();
  });
}

// --- Author-facing paper curation session (Phase 2, linked from invitations) --
function openPaperSession() {
  showHomeChrome(false);
  hideContentSections();
  if (!toolsShell) return;
  const token = new URLSearchParams(location.search).get("t") || "";
  toolsShell.innerHTML = `<article class="record-card research-card" style="max-width:820px;margin:16px auto"><div class="record-body" id="paper-session"><p class="notice muted">Loading…</p></div></article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(0);
  loadPaperSession(token);
}

async function loadPaperSession(token) {
  const el = document.getElementById("paper-session");
  if (!el) return;
  let s;
  try {
    const r = await fetch(`/api/paper-session?t=${encodeURIComponent(token)}`);
    s = await r.json();
    if (!r.ok) throw new Error(s.error || "This curation link is not valid.");
  } catch (e) {
    el.innerHTML = `<p class="notice">${escapeHtml((e && e.message) || "This curation link is not valid.")}</p>`;
    return;
  }
  renderPaperSessionForm(el, token, s);
}

// Hover/focus tooltip for the author curation page. Two jobs: show the section
// help text (a plain title="" attribute was unreliable here and authors reported
// seeing nothing), and let a long phenotype or GO term be read in full without
// making every field wide. Only fires for values that are actually clipped.
function attachCurationTips(scope) {
  let tip = document.getElementById("ps-tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.id = "ps-tip";
    tip.setAttribute("role", "tooltip");
    tip.style.cssText = "position:fixed;z-index:200;display:none;opacity:0;max-width:min(460px,92vw);" +
      "padding:9px 12px;background:#0f172a;color:#f8fafc;font-size:12.5px;line-height:1.55;" +
      "border-radius:8px;box-shadow:0 8px 24px rgba(15,23,42,.3);pointer-events:none;" +
      "white-space:pre-wrap;transition:opacity .12s";
    document.body.appendChild(tip);
  }
  const hide = () => { tip.style.opacity = "0"; tip.style.display = "none"; };
  const textFor = (t) => {
    if (t.dataset.tip) return t.dataset.tip;
    if (t.dataset.tipValue === undefined) return "";
    const v = (t.value || "").trim();
    const clipped = t.scrollWidth > t.clientWidth + 2 || t.scrollHeight > t.clientHeight + 2;
    return v && clipped ? v : "";          // nothing to add when it all fits
  };
  const show = (t) => {
    const text = textFor(t);
    if (!text) return hide();
    tip.textContent = text;
    tip.style.display = "block";
    tip.style.left = "0px"; tip.style.top = "0px";     // measure before placing
    const r = t.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const left = Math.min(Math.max(8, r.left), Math.max(8, window.innerWidth - w - 8));
    let top = r.top - h - 8;
    if (top < 8) top = Math.min(r.bottom + 8, window.innerHeight - h - 8);
    tip.style.left = `${left}px`; tip.style.top = `${top}px`; tip.style.opacity = "1";
  };
  const hit = (e) => e.target.closest && e.target.closest("[data-tip],[data-tip-value]");
  scope.addEventListener("mouseover", (e) => { const t = hit(e); if (t) show(t); });
  scope.addEventListener("mouseout", (e) => { if (hit(e)) hide(); });
  scope.addEventListener("focusin", (e) => { const t = hit(e); if (t) show(t); });
  scope.addEventListener("focusout", hide);
  scope.addEventListener("input", hide);      // stop covering a field being typed in
  window.addEventListener("scroll", hide, { passive: true });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
}

// ISO 7064 MOD 11-2, the same check the server runs. Doing it here too means a
// mistyped iD is caught before the author clicks submit rather than after.
function orcidChecksumOk(value) {
  const id = String(value || "").trim().replace(/^https?:\/\/(sandbox\.)?orcid\.org\//i, "").toUpperCase();
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(id)) return false;
  const digits = id.replace(/-/g, "");
  let total = 0;
  for (const ch of digits.slice(0, -1)) total = (total + Number(ch)) * 2;
  const check = (12 - (total % 11)) % 11;
  return (check === 10 ? "X" : String(check)) === digits.slice(-1);
}

// What sits in a GO row's id column. With a term chosen it shows the id and a
// way to change it; without one it shows the search button in place of the "no
// term yet" text, so the fix is where the problem is stated.
function goIdCell(goId) {
  const btn = (label) => `<button type="button" class="go-find" style="font-size:11px;margin-left:4px;padding:1px 7px;border:1px solid #d7dee0;border-radius:4px;background:#fff;cursor:pointer;white-space:nowrap">${label}</button>`;
  return goId
    ? `<a class="text-link" href="https://www.ebi.ac.uk/QuickGO/term/${goId}" target="_blank" rel="noopener">${goId}</a>${btn("change")}`
    : `${btn("🔍 Find the GO term")}`;
}

// Gene Ontology autocomplete for the author form. Searching happens server-side
// against the full ontology (assets/go_terms.json); choosing a term records its
// GO id and aspect on the row, so what the author submits is a real annotation
// rather than a phrase somebody has to look up later. Typing without choosing is
// still allowed: a description with no id is better than a lost observation, and
// the curator resolves it.
function attachGoAutocomplete(scope) {
  scope.querySelectorAll(".ps-go").forEach((row) => {
    const input = row.querySelector(".t");
    const menu = row.querySelector(".go-ac");
    const idCell = row.querySelector(".go-id");
    const aspectSel = row.querySelector("select.a");
    if (!input || !menu) return;
    let items = [], active = -1, timer = null, seq = 0, note = "";

    const close = () => { menu.hidden = true; menu.innerHTML = ""; items = []; active = -1; input.setAttribute("aria-expanded", "false"); };
    const setId = (goId) => {
      row.dataset.goId = goId || "";
      idCell.innerHTML = goIdCell(goId);
      wireFind();
    };
    const wireFind = () => {
      const b = row.querySelector(".go-find");
      if (b) b.addEventListener("click", () => { input.focus(); input.select(); search(); });
    };
    const choose = (t) => {
      input.value = t.name;
      setId(t.id);
      if (aspectSel) aspectSel.value = t.aspect;   // aspect comes from the ontology
      close();
    };
    const ASPECT_WORD = { P: "biological process", F: "molecular function", C: "cellular component" };
    const paint = () => {
      const head = note
        ? `<div style="padding:6px 9px;font-size:11.5px;color:#92400e;background:#fffbeb;border-bottom:1px solid #fde68a">No term matches that whole phrase, so these are matches for <strong>${escapeHtml(note)}</strong>. Pick one only if it genuinely describes the gene.</div>`
        : "";
      const list = items.map((t, i) => `<div class="go-ac-item" data-i="${i}" style="padding:6px 9px;cursor:pointer;font-size:13px;line-height:1.35${i === active ? ";background:#eef2f7" : ""}">
          ${escapeHtml(t.name)} <span class="muted" style="font-size:11px">${t.id} · ${ASPECT_WORD[t.aspect] || t.aspect}</span></div>`).join("");
      menu.innerHTML = head + (list || `<div style="padding:8px 10px;font-size:12.5px;color:#6b7280;line-height:1.5">
          <strong>No Gene Ontology term matches this.</strong><br>That is common and often correct: GO describes what a gene does, not what a mutant looks like. Leave your wording for a curator, or untick this row if it belongs in Phenotypes instead.</div>`);
      menu.hidden = false;
      input.setAttribute("aria-expanded", "true");
    };
    const search = async () => {
      const q = input.value.trim();
      if (q.length < 3) return close();
      const mine = ++seq;
      try {
        const r = await fetch(`/api/go-search?q=${encodeURIComponent(q)}`);
        const d = await r.json();
        if (mine !== seq) return;                  // a later keystroke won
        items = d.terms || [];
        note = d.relaxed ? d.searched : "";        // say so when we widened the search
        active = -1; paint();
      } catch { close(); }
    };

    input.addEventListener("input", () => {
      setId("");                                   // edited by hand, so the id no longer applies
      clearTimeout(timer); timer = setTimeout(search, 180);
    });
    // Focusing a row that still holds our wording searches straight away, so the
    // author sees candidates without having to guess that the box is searchable.
    input.addEventListener("focus", () => { if (input.value.trim().length > 2) search(); });
    wireFind();
    input.addEventListener("keydown", (e) => {
      if (menu.hidden || !items.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        active = (active + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
        paint();
      } else if (e.key === "Enter" && active >= 0) {
        e.preventDefault(); choose(items[active]);
      } else if (e.key === "Escape") { close(); }
    });
    menu.addEventListener("mousedown", (e) => {   // mousedown, so it beats blur
      const it = e.target.closest(".go-ac-item");
      if (it) { e.preventDefault(); choose(items[Number(it.dataset.i)]); }
    });
    input.addEventListener("blur", () => setTimeout(close, 120));
  });
}

// Snapshot / restore the author curation form so the ORCID sign-in round-trip
// (which navigates away to orcid.org and re-renders the page) doesn't wipe what
// the author already entered. Keyed by the session token in sessionStorage.
function paperFormState(el) {
  const rows = (sel, fields) => [...el.querySelectorAll(sel)].map((r) => {
    const o = {};
    const q = (c) => r.querySelector(c);
    if (q(".keep")) o.keep = q(".keep").checked;
    if (q(".unsure")) o.unsure = q(".unsure").checked;
    if (q(".neg")) o.neg = q(".neg").checked;
    if (q(".fig")) o.fig = q(".fig").value;
    if (r.dataset.goId) o.goId = r.dataset.goId;
    for (const [k, c] of Object.entries(fields)) { const f = q(c); if (f) o[k] = f.value; }
    return o;
  });
  const val = (id) => { const e = document.getElementById(id); return e ? e.value : undefined; };
  return {
    gs: rows(".ps-gs", { g: ".g", ss: ".ss" }),
    go: rows(".ps-go", { g: ".g", t: ".t", a: ".a" }),
    ph: rows(".ps-ph", { g: ".g", p: ".p" }),
    ix: rows(".ps-in", { a1: ".a1", a2: ".a2", ty: ".ty" }),
    note: val("ps-note"), name: val("ps-name"), orcid: val("ps-orcid"),
  };
}

function restorePaperFormState(el, st) {
  const setRows = (sel, arr, fields) => {
    const els = [...el.querySelectorAll(sel)];
    (arr || []).forEach((o, i) => {
      const r = els[i]; if (!r) return;
      const q = (c) => r.querySelector(c);
      if (q(".keep") && o.keep != null) q(".keep").checked = o.keep;
      if (q(".unsure") && o.unsure != null) q(".unsure").checked = o.unsure;
      if (q(".neg") && o.neg != null) q(".neg").checked = o.neg;
      if (q(".fig") && o.fig != null) q(".fig").value = o.fig;
      if (o.goId) r.dataset.goId = o.goId;
      for (const [k, c] of Object.entries(fields)) { const f = q(c); if (f && o[k] != null) f.value = o[k]; }
    });
  };
  setRows(".ps-gs", st.gs, { g: ".g", ss: ".ss" });
  setRows(".ps-go", st.go, { g: ".g", t: ".t", a: ".a" });
  setRows(".ps-ph", st.ph, { g: ".g", p: ".p" });
  setRows(".ps-in", st.ix, { a1: ".a1", a2: ".a2", ty: ".ty" });
  const setVal = (id, v, onlyIfEmpty) => { const e = document.getElementById(id); if (e && v != null && (!onlyIfEmpty || !e.value)) e.value = v; };
  setVal("ps-note", st.note);
  setVal("ps-name", st.name, true);   // don't clobber an ORCID-provided name
  setVal("ps-orcid", st.orcid);
}

function renderPaperSessionForm(el, token, s) {
  const esc = escapeHtml;
  // Spell the GO aspects out. "F/P/C" means nothing to an author being asked to
  // check someone else's annotation.
  const ASPECTS = { F: "Function (F)", P: "Process (P)", C: "Component (C)" };
  const aspOpt = (v) => Object.entries(ASPECTS).map(([a, label]) =>
    `<option value="${a}"${a === (v || "F") ? " selected" : ""}>${label}</option>`).join("");
  const typeOpt = (v) => ["physical", "genetic"].map((t) => `<option value="${t}"${t === (v || "physical") ? " selected" : ""}>${t}</option>`).join("");
  // A curator can accept, reject, or query each entry. A query is shown against
  // the entry it is about; editing it and submitting again is the answer.
  const decNote = (x) => {
    const dec = x.decision || {};
    if (dec.state === "clarify") {
      return `<div style="flex-basis:100%;margin:3px 0 7px 22px;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:7px 10px;font-size:12.5px;line-height:1.5">
        <strong>A curator asked about this entry:</strong> ${esc(dec.note || "Please take another look at this one.")}
        <div class="muted" style="font-size:11px;margin-top:3px">Edit it to answer, then submit again at the bottom.</div></div>`;
    }
    if (dec.state === "rejected") {
      return `<div style="flex-basis:100%;margin:2px 0 6px 22px;font-size:12px;color:#b91c1c">A curator set this one aside${dec.note ? `: ${esc(dec.note)}` : ""}. It is unchecked, and stays out unless you tick it again.</div>`;
    }
    if (dec.state === "accepted") {
      return `<div style="flex-basis:100%;margin:0 0 5px 22px;font-size:11.5px;color:#047857">✓ Accepted by a curator</div>`;
    }
    return "";
  };
  // What the author was handed, so we can tell whether they altered it. Stored
  // on the row and compared on submit: anything they touched is flagged for the
  // curator, because an author's edit is the most interesting thing on the page.
  const orig = (vals) => ` data-orig="${esc(JSON.stringify(vals.map((v) => String(v == null ? "" : v))))}"`;
  const unsure = (x, marginTop = "") => `<label data-tip="Tick this if you are not certain. The entry is held back from the gene page and a curator reviews it with you. Please use it freely: an unchecked or flagged entry costs nothing, a wrong one that goes public costs a lot." style="display:flex;gap:4px;align-items:center;font-size:11.5px;color:#92400e;white-space:nowrap;cursor:help${marginTop}">
        <input type="checkbox" class="unsure"${x.unsure ? " checked" : ""}> not sure</label>`;
  // Nothing arrives pre-confirmed. A draft we wrote automatically starts unticked,
  // so confirming is something the author does rather than something that happens
  // when they do not read. Only their own earlier submission comes back ticked,
  // because they ticked it.
  const preTicked = !!s.showing_your_submission;
  const keep = (x, extra = "", marginTop = "") => `<label data-tip="Tick this to confirm the entry belongs. Leave it unticked and it is dropped." style="display:flex;gap:4px;align-items:center;font-size:11.5px;color:#047857;white-space:nowrap;cursor:help${marginTop}">
        <input type="checkbox" class="keep"${preTicked && (x.decision || {}).state !== "rejected" ? " checked" : ""}${extra}> confirm</label>`;
  // Where the paper shows it. Required for anything confirmed without a "not sure"
  // flag: naming a figure is the one part of this form that cannot be answered
  // without having looked, and it is useful curation evidence in its own right.
  const fig = (x, marginTop = "") => `<input class="fig" value="${esc(x.figure || "")}" placeholder="Fig?" aria-label="Figure or table showing this" data-tip="Where in the paper is this shown? A figure, table or panel, for example 'Fig 3B' or 'Table 1'. Needed for anything you confirm, unless you tick 'not sure'." style="${FIELD};width:62px;font-size:12px;cursor:help${marginTop}">`;
  const rowTint = (x) => {
    const st = (x.decision || {}).state;
    return st === "clarify" ? ";background:#fffdf5" : st === "rejected" ? ";opacity:.72" : "";
  };
  const gsRows = (s.gene_summaries || []).map((x) => `<div class="ps-gs"${orig([x.gene, x.sentence])} style="display:flex;gap:6px;align-items:flex-start;margin:5px 0;flex-wrap:wrap${rowTint(x)}">
      ${keep(x, "", ";margin-top:11px")}
      <input class="g" value="${esc(x.gene || "")}" placeholder="gene" style="${FIELD};width:76px">
      <textarea class="ss" rows="3" data-tip-value placeholder="what this paper shows the gene does" style="${FIELD};flex:1;min-width:300px;resize:vertical;line-height:1.5;field-sizing:content">${esc(x.sentence || "")}</textarea>
      ${fig(x, ";margin-top:11px")}
      ${unsure(x, ";margin-top:11px")}
      ${decNote(x)}</div>`).join("");
  // The term box is an autocomplete over the real Gene Ontology. Picking a term
  // stores its GO id and sets the aspect, which is what lets the annotation
  // reach the GAF export instead of dying as prose a curator must translate.
  const goRows = (s.go || []).map((x, i) => `<div class="ps-go" data-go-id="${esc(x.go_id || "")}"${orig([x.gene, x.term, x.aspect, x.go_id])} style="display:flex;gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap${rowTint(x)}">
      ${keep(x)}
      <input class="g" value="${esc(x.gene || "")}" placeholder="gene" style="${FIELD};width:76px">
      <span style="position:relative;flex:1;min-width:196px">
        <input class="t" value="${esc(x.term || "")}" data-tip-value autocomplete="off" role="combobox" aria-expanded="false" aria-controls="go-ac-${i}" placeholder="start typing, e.g. phagocytosis" style="${FIELD};width:100%">
        <div class="go-ac" id="go-ac-${i}" hidden style="position:absolute;z-index:60;left:0;right:0;top:100%;background:#fff;border:1px solid var(--line,#d7dee0);border-radius:8px;box-shadow:0 8px 20px rgba(15,23,42,.16);max-height:230px;overflow:auto"></div>
      </span>
      <span class="go-id" style="font-size:11.5px;min-width:104px">${goIdCell(x.go_id)}</span>
      <select class="a" style="${FIELD}" aria-label="GO aspect">${aspOpt(x.aspect)}</select>
      ${fig(x)}
      ${unsure(x)}
      ${decNote(x)}</div>`).join("");
  // Phenotype sentences are long. A single-line input showed roughly half of one,
  // so this is a wrapping textarea, and hovering shows the whole thing.
  const phRows = (s.phenotypes || []).map((x) => `<div class="ps-ph"${orig([x.gene, x.phenotype, !!x.negative])} style="display:flex;gap:6px;align-items:flex-start;margin:4px 0;flex-wrap:wrap${rowTint(x)}">
      ${keep(x, "", ";margin-top:11px")}
      <input class="g" value="${esc(x.gene || "")}" placeholder="gene" style="${FIELD};width:76px">
      <textarea class="p" rows="3" data-tip-value placeholder="phenotype" style="${FIELD};flex:1;min-width:300px;resize:vertical;line-height:1.5;field-sizing:content">${esc(x.phenotype || "")}</textarea>
      <label data-tip="Tick this if the paper tested it and found NO change. Negative results are worth recording, so nobody repeats the experiment, but they are listed separately from the mutant's actual phenotypes." style="display:flex;gap:4px;align-items:center;margin-top:11px;font-size:11.5px;color:#6b7280;white-space:nowrap;cursor:help">
        <input type="checkbox" class="neg"${x.negative ? " checked" : ""}> no change</label>
      ${fig(x, ";margin-top:11px")}
      ${unsure(x, ";margin-top:11px")}
      ${decNote(x)}</div>`).join("");
  const inRows = (s.interactions || []).map((x) => `<div class="ps-in"${orig([x.gene_a, x.gene_b, x.type])} style="display:flex;gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap${rowTint(x)}">
      ${keep(x)}
      <input class="a1" value="${esc(x.gene_a || "")}" placeholder="gene A" style="${FIELD};width:100px">
      <input class="a2" value="${esc(x.gene_b || "")}" placeholder="gene B" style="${FIELD};width:100px">
      <select class="ty" style="${FIELD}" aria-label="type">${typeOpt(x.type)}</select>
      ${fig(x)}
      ${unsure(x)}
      ${decNote(x)}</div>`).join("");
  const help = (t) => `<span class="ps-help" tabindex="0" role="note" aria-label="${esc(t)}" data-tip="${esc(t)}" style="display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:50%;background:#e2e8f0;color:#475569;font-size:11px;font-weight:700;margin-left:6px;cursor:help;vertical-align:middle">?</span>`;
  const section = (title, rows, hint, helpText) => rows
    ? `<h3 class="tools-group">${title}${helpText ? help(helpText) : ""}</h3><p class="muted" style="font-size:12px;margin:0 0 4px">${hint}</p>${rows}`
    : "";
  // ORCID credit. Verified sign-in when the server has a client configured,
  // otherwise a typed iD, which is stored only if its check digit is right.
  const orc = s.orcid || {};
  const orcidLink = (id) => `<a class="text-link" href="https://orcid.org/${esc(id)}" target="_blank" rel="noopener">${esc(id)}</a>`;
  const orcidBlock = orc.verified
    ? `<div style="margin-top:12px;background:#f0fdf4;border:1px solid #a7f3d0;border-radius:8px;padding:8px 12px;font-size:13px">
         <strong style="color:#047857">✓ Signed in with ORCID</strong> ${orcidLink(orc.id)}${orc.name ? ` · ${esc(orc.name)}` : ""}
         <div class="muted" style="font-size:11.5px;margin-top:2px">Your curation will be credited to this iD.</div></div>`
    : `<div style="margin-top:12px;border:1px solid var(--line,#e5e9ee);border-radius:8px;padding:8px 12px;font-size:13px">
         <strong>Get credit for this curation</strong> <span class="muted">(optional)</span>
         <div class="muted" style="font-size:11.5px;margin:2px 0 6px">Your iD is shown alongside the curation on the gene page, so the work is attributable to you.</div>
         <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
           ${s.orcid_enabled ? `<a id="ps-orcid-signin" class="button" href="/api/orcid/start?t=${encodeURIComponent(token)}" style="font-size:13px;text-decoration:none">Sign in with ORCID</a><span class="muted" style="font-size:12px">or type it:</span>` : ""}
           <input id="ps-orcid" type="text" value="${esc(orc.id || "")}" placeholder="0000-0002-1825-0097" style="${FIELD};width:190px" aria-label="ORCID iD">
           <span id="ps-orcid-msg" class="muted" style="font-size:12px"></span>
         </div></div>`;
  const genes = (s.genes || []).map((g) => esc(g.symbol || g.ddb)).join(", ");
  el.innerHTML = `
    <p class="eyebrow">Help curate this paper</p>
    <h2 style="margin:2px 0 6px">${esc(s.title || "")}</h2>
    <p class="muted" style="font-size:13px;margin:0 0 10px">${esc(s.journal || "")}${s.pmid ? ` · <a class="text-link" href="${esc(s.url)}" target="_blank" rel="noopener">PMID ${esc(s.pmid)}</a>` : ""}</p>
    <div style="background:#f8fafc;border:1px solid #e5e9ee;border-radius:8px;padding:10px 14px;font-size:13.5px;line-height:1.55;margin:0 0 14px">
      <strong>How to curate your paper</strong> <span class="muted">(about 3 minutes)</span>
      <ol style="margin:6px 0 0;padding-left:20px">
        <li>${s.showing_your_submission
              ? "Below are the entries <strong>you submitted</strong>, with any curator comments attached to them."
              : s.drafted_from === "full_text"
                ? "Below are annotations we drafted automatically by reading the <strong>full text of your paper</strong>, so some may be wrong or incomplete."
                : "We could not obtain the full text of your paper, so we have not drafted annotations for it: we curate only from the full text, never from an abstract. Please add the key findings in the <em>Notes</em> box below and a curator will follow up with you."}</li>
        <li><strong>Nothing is ticked to begin with.</strong> Tick <strong>confirm</strong> only on the entries you have checked and agree with, and edit anything inaccurate. Whatever you leave unticked is simply dropped.</li>
        <li>For each entry you confirm, say <strong>where the paper shows it</strong> in the small box, for example <em>Fig 3B</em>. If you would rather not, tick <strong>not sure</strong> and a curator will take it from there.</li>
        <li>Add anything important we missed in the <em>Notes</em> box at the bottom.</li>
        <li>Click <strong>Submit for review</strong>. Your version goes onto the gene page marked as provisional, and a curator checks it before it becomes part of the curated record.</li>
      </ol>
      <div class="muted" style="font-size:12px;margin-top:6px">Hover the <strong>?</strong> next to each section for what it means. Nothing appears anywhere until you submit. What you submit is shown on the gene page marked <em>awaiting curator review</em>, and joins the curated record once a curator has checked it.</div>
    </div>
    <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:14px 16px;margin:0 0 14px">
      <p style="font-size:17px;line-height:1.45;font-weight:600;margin:0 0 6px;color:#92400e">If you are not sure about something, please do not confirm it.</p>
      <p style="font-size:14px;line-height:1.55;margin:0;color:#78350f">Leave it unticked, or tick it along with <strong>not sure</strong>, and a curator will look at it with you. Anything you mark that way is held back from the gene page until then. We would far rather follow up on a few entries than publish something that is wrong, and you are not expected to know the Gene Ontology.</p>
    </div>
    ${s.awaiting_author
      ? `<p class="notice" style="background:#fffbeb;border:1px solid #fde68a;color:#92400e"><strong>A curator has a question for you.</strong> Look for the highlighted entries below, edit them to answer, then submit again.</p>`
      : s.already_submitted
        ? `<p class="notice" style="background:#ecfdf5;border:1px solid #a7f3d0;color:#047857">Thanks, your submission was received. You can revise it and submit again at any time.</p>`
        : ""}
    ${s.summary ? `<p style="font-size:13px;font-style:italic;color:var(--muted,#6b7280)">${esc(s.summary)}</p>` : ""}
    ${genes ? `<p style="font-size:13px"><strong>Genes detected:</strong> ${genes}</p>` : ""}
    ${section("What each gene does — from this paper", gsRows, "One sentence per gene. Edit freely; a curator may add it to the gene's dictyBase summary.", "A plain-language sentence describing what your paper shows this gene does, or what its mutant reveals. This is the kind of description shown at the top of a gene's page.")}
    ${section("Gene Ontology", goRows, "Each row should be an official Gene Ontology term. <strong>Click a term box and start typing to search the ontology</strong>; choosing a term fills in its GO id and its category for you. Rows still showing our own wording are marked, and you can leave those for a curator. Tick <strong>confirm</strong> only on the rows you agree with; anything left unticked is dropped.", "Gene Ontology terms describe a gene in three ways: its molecular Function (what the protein does, for example actin filament binding), the biological Process it takes part in (for example phagocytosis), or the cellular Component where it acts (for example cell cortex). Only a real GO term can be contributed to the Gene Ontology Consortium, which is why the box searches the ontology. A mutant's observable traits are not GO terms; those belong in Phenotypes.")}
    ${section("Phenotypes", phRows, "Observable traits of a mutant of this gene.", "What a mutant of this gene looks like or does differently, for example 'reduced growth', 'aggregation defect', or 'no fruiting bodies'.")}
    ${section("Interactions", inRows, "Physical or genetic interactions between two genes.", "Two genes or proteins that either physically bind each other (physical) or interact genetically, such as a double-mutant effect (genetic).")}
    ${(gsRows || goRows || phRows || inRows) ? "" : `<p class="notice muted" style="font-size:13px">No draft annotations have been prepared for this paper yet. Please add the key findings for your paper in the notes below.</p>`}
    <h3 class="tools-group">Notes to the curator ${help("A private message to the curator: key findings, corrections, missing genes, answers to their questions, or context. Only curators see it. It is never shown on a gene page or published anywhere.")}<span class="muted" style="font-weight:400;font-size:12px"> (optional, private)</span></h3>
    <p class="muted" style="font-size:12px;margin:0 0 4px">🔒 This box is a private conversation between you and the curator. It is never published on a gene page.</p>
    <textarea id="ps-note" rows="4" style="width:100%;${FIELD};resize:vertical">${esc(s.note || "")}</textarea>
    ${orcidBlock}
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px">
      <input id="ps-name" type="text" value="${esc(orc.verified ? (orc.name || "") : "")}" placeholder="Your name (optional)" style="${FIELD};min-width:200px">
      <button type="button" id="ps-submit" class="button">Submit for review</button>
      <span id="ps-msg" class="muted" style="font-size:13px"></span>
    </div>`;
  attachCurationTips(el);
  attachGoAutocomplete(el);
  // Preserve the author's entries across the ORCID sign-in round-trip (and any
  // reload): restore any saved state, then autosave on every change.
  const FORM_KEY = "ps-form-" + token;
  try { const saved = sessionStorage.getItem(FORM_KEY); if (saved) restorePaperFormState(el, JSON.parse(saved)); } catch { /* ignore */ }
  let saveT = null;
  const saveFormState = () => { try { sessionStorage.setItem(FORM_KEY, JSON.stringify(paperFormState(el))); } catch { /* ignore */ } };
  el.addEventListener("input", () => { clearTimeout(saveT); saveT = setTimeout(saveFormState, 250); });
  el.addEventListener("change", saveFormState);
  const orcidSignin = document.getElementById("ps-orcid-signin");
  if (orcidSignin) orcidSignin.addEventListener("click", saveFormState);   // save before leaving for ORCID
  const orcidEl = document.getElementById("ps-orcid");
  const orcidMsg = document.getElementById("ps-orcid-msg");
  if (orcidEl && orcidMsg) orcidEl.addEventListener("input", () => {
    const v = orcidEl.value.trim();
    if (!v) { orcidMsg.textContent = ""; return; }
    const ok = orcidChecksumOk(v);
    orcidMsg.textContent = ok ? "✓ looks valid" : "check the digits";
    orcidMsg.style.color = ok ? "#047857" : "#b45309";
  });
  // Coming back from ORCID. The page reloads fresh, so say what happened.
  const back = new URLSearchParams(location.search).get("orcid");
  if (back === "failed" && orcidMsg) {
    orcidMsg.textContent = "ORCID sign-in did not complete. Try again, or type your iD.";
    orcidMsg.style.color = "#b91c1c";
  }
  const submitBtn = document.getElementById("ps-submit");
  submitBtn.addEventListener("click", async () => {
    const msg0 = document.getElementById("ps-msg");
    // Confirming an entry means saying where the paper shows it. "Not sure" is
    // always an escape hatch, so nobody is forced to invent a figure number.
    const noFigure = [...el.querySelectorAll(".ps-gs,.ps-go,.ps-ph,.ps-in")].filter((r) =>
      r.querySelector(".keep").checked && !r.querySelector(".unsure").checked
      && !r.querySelector(".fig").value.trim());
    if (noFigure.length) {
      const first = noFigure[0];
      first.querySelector(".fig").focus();
      first.scrollIntoView({ block: "center", behavior: "smooth" });
      noFigure.forEach((r) => { r.querySelector(".fig").style.borderColor = "#dc2626"; });
      msg0.textContent = `${noFigure.length} confirmed ${noFigure.length === 1 ? "entry needs" : "entries need"} a figure or table — or tick “not sure” instead.`;
      msg0.style.color = "#b91c1c";
      return;
    }
    const collect = (sel, map) => [...el.querySelectorAll(sel)].filter((r) => r.querySelector(".keep").checked).map(map);
    const figOf = (r) => r.querySelector(".fig").value.trim();
    const changed = (row, vals) =>
      JSON.stringify(vals.map((v) => String(v == null ? "" : v))) !== (row.dataset.orig || "");
    const curation = {
      gene_summaries: collect(".ps-gs", (r) => ({ gene: r.querySelector(".g").value, sentence: r.querySelector(".ss").value, figure: figOf(r), unsure: r.querySelector(".unsure").checked, edited: changed(r, [r.querySelector(".g").value, r.querySelector(".ss").value]) })),
      go: collect(".ps-go", (r) => ({ gene: r.querySelector(".g").value, term: r.querySelector(".t").value, aspect: r.querySelector(".a").value, go_id: r.dataset.goId || "", figure: figOf(r), unsure: r.querySelector(".unsure").checked, edited: changed(r, [r.querySelector(".g").value, r.querySelector(".t").value, r.querySelector(".a").value, r.dataset.goId || ""]) })),
      phenotypes: collect(".ps-ph", (r) => ({ gene: r.querySelector(".g").value, phenotype: r.querySelector(".p").value, negative: r.querySelector(".neg").checked, figure: figOf(r), unsure: r.querySelector(".unsure").checked, edited: changed(r, [r.querySelector(".g").value, r.querySelector(".p").value, r.querySelector(".neg").checked]) })),
      interactions: collect(".ps-in", (r) => ({ gene_a: r.querySelector(".a1").value, gene_b: r.querySelector(".a2").value, type: r.querySelector(".ty").value, figure: figOf(r), unsure: r.querySelector(".unsure").checked, edited: changed(r, [r.querySelector(".a1").value, r.querySelector(".a2").value, r.querySelector(".ty").value]) })),
    };
    const note = (document.getElementById("ps-note").value || "").trim();
    const submitter = (document.getElementById("ps-name").value || "").trim();
    const orcidEl = document.getElementById("ps-orcid");
    const orcid = orcidEl ? orcidEl.value.trim() : "";
    if (orcid && !orcidChecksumOk(orcid)) {
      const om = document.getElementById("ps-orcid-msg");
      if (om) { om.textContent = "That ORCID iD does not look right — check the digits."; om.style.color = "#b91c1c"; }
      orcidEl.focus();
      return;
    }
    const msg = document.getElementById("ps-msg");
    submitBtn.disabled = true; msg.textContent = "Submitting…";
    try {
      const r = await fetch("/api/paper-session/submit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ t: token, curation, note, submitter, orcid }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "failed");
      try { sessionStorage.removeItem(FORM_KEY); } catch { /* ignore */ }
      el.innerHTML = `<p class="eyebrow">Thank you</p><h2>Submitted for review</h2>
        <p style="font-size:14px;line-height:1.6">Your curation for <em>${esc(s.title || "this paper")}</em> has been sent to the dictyBase curators. They will review it and add it to the gene records. We appreciate your help keeping Dictyostelium annotations accurate.</p>
        <p><a class="text-link" href="/">Return to dictyBase</a></p>`;
      scrollToY(0);
    } catch (e) {
      submitBtn.disabled = false;
      msg.textContent = "Could not submit. " + ((e && e.message) || "");
    }
  });
}

let lastRoutedPath = "";   // path+query of the last render (see the popstate handler)
function hydrateFromRoute() {
  lastRoutedPath = window.location.pathname + window.location.search;
  showHomeChrome(true);  // default; the branch openers below flip it off for non-home views
  const params = new URLSearchParams(window.location.search);
  const pathParts = window.location.pathname.split("/").filter(Boolean);
  if (pathParts[0] === "curate-paper") { openPaperSession(); return; }
  const isGeneRoute = pathParts[0] === "gene" && pathParts[1];
  const isSearchRoute = pathParts[0] === "search";
  const isTechniqueRoute = pathParts[0] === "research" && pathParts[1] === "techniques" && pathParts[2];
  const isResearchRoute = pathParts[0] === "research" && pathParts[1];
  const isToolRoute = pathParts[0] === "tools" && pathParts[1];
  const isOrganismRoute = pathParts[0] === "organisms" && pathParts[1];
  const isCommunityRoute = pathParts[0] === "community" && pathParts[1];
  // A ?gene= query is only a shortcut on the home/search views. On an explicit
  // section route (community, tools, research, organisms) it is context for that
  // page (e.g. /community/corrections?gene=mhcA) and must NOT hijack to the gene.
  const geneQueryOk = !(isCommunityRoute || isToolRoute || isResearchRoute || isOrganismRoute || isTechniqueRoute);
  const gene = isGeneRoute ? findGeneByToken(pathParts[1]) : (geneQueryOk ? findGeneByToken(params.get("gene")) : null);
  if (gene) {
    input.value = gene.symbol;
    openGene(gene, params.get("tab") || "Summary", false);
    return;
  }
  // Non-curated gene reached by direct URL (e.g. a /gene/<sym> link from search
  // results or a crawler): findGeneByToken only covers the curated set, so fall
  // back to the full catalog and open via NCBI. Wait for geneIndex if it's still
  // loading (initial hydration can run before the catalog fetch resolves).
  // /gene/<AX2-214 id> (a link or pasted URL): resolve to the AX4 ortholog. One
  // gene redirects to its page; a paralog family goes to the search listing.
  if (isGeneRoute && looksLikeAltGeneId(decodeURIComponent(pathParts[1] || ""))) {
    const a2 = normalizeAltGeneId(decodeURIComponent(pathParts[1] || ""));
    (async () => {
      let hits = [];
      try {
        const data = await (await fetch(`/api/search?q=${encodeURIComponent(a2)}&limit=40`)).json();
        hits = (data.results || []).filter((r) => r.via && /^DDB_G\d+$/.test(r.ddb || ""));
      } catch { /* handled below */ }
      if (hits.length === 1) history.replaceState(null, "", `/gene/${encodeURIComponent(hits[0].symbol || hits[0].ddb)}`);
      else if (hits.length > 1) history.replaceState(null, "", `/search/general?q=${encodeURIComponent(a2)}`);
      else { showNotFound({ kind: "gene", token: a2 }); return; }
      hydrateFromRoute();
    })();
    return;
  }
  if (isGeneRoute) {
    const tok = normalize(decodeURIComponent(pathParts[1] || ""));
    const fromCatalog = () => {
      const entry = geneIndex.find((g) =>
        normalize(g.id) === tok || normalize(g.symbol) === tok || normalize(g.ncbiGene) === tok
        || (g.synonyms || []).some((s) => normalize(s) === tok));
      if (entry) { input.value = entry.symbol; navigateToGene(entry); return true; }
      return false;
    };
    if (geneIndex.length) {
      if (fromCatalog()) return;
      showNotFound({ kind: "gene", token: decodeURIComponent(pathParts[1] || "") });
      return;
    } else {
      (async () => {
        for (let i = 0; i < 50 && !geneIndex.length; i++) await new Promise((r) => setTimeout(r, 100));
        if (!fromCatalog()) showNotFound({ kind: "gene", token: decodeURIComponent(pathParts[1] || "") });
      })();
      return;
    }
  }
  if (isTechniqueRoute) {
    openTechnique(findTechniqueByToken(pathParts[2]), false);
    return;
  }
  if (isResearchRoute) {
    openResearch(findResearchByToken(pathParts[1]), false);
    return;
  }
  if (isToolRoute && ["genome-browser", "blast", "proteomics", "spatial", "heatstress", "downloads", "enrichment", "api", "lab", "expression", "basket", "convert", "sequence", "geneset", "batch", "stats", "ai", "curate"].includes(pathParts[1])) {
    openTool(pathParts[1], false);
    return;
  }
  if (isOrganismRoute) {
    openOrganism(pathParts[1], false);
    return;
  }
  if (isCommunityRoute) {
    openCommunity(pathParts[1], false);
    return;
  }
  if (pathParts[0] === "education") {
    openEducation(false);
    return;
  }
  if (pathParts[0] === "start") {
    openStart(false);
    return;
  }
  if (pathParts[0] === "guide") {
    openGuide(false);
    return;
  }
  if (pathParts[0] === "install") {
    openInstall(false);
    return;
  }
  if (pathParts[0] === "research-areas") {
    openResearchAreas(false);
    return;
  }
  if (pathParts[0] === "go" && pathParts[1]) {
    openGOTerm(decodeURIComponent(pathParts[1]), false);
    return;
  }
  if (pathParts[0] === "strain" && pathParts[1]) {
    openStrain(decodeURIComponent(pathParts[1]), false);
    return;
  }
  if (pathParts[0] === "screens" && pathParts[1] === "sawai-2007") {
    openScreen(false);
    return;
  }
  if (pathParts[0] === "data") {
    openDataPage(false);
    return;
  }
  if (pathParts[0] === "downloads") {
    openDownloadsPage(false);
    return;
  }
  if (pathParts[0] === "stock-center") {
    openStockCenter(false);
    return;
  }
  if (pathParts[0] === "numbers") {
    openNumbers(false);
    return;
  }
  if (pathParts[0] === "gomer") {
    openGomerPage(false);
    return;
  }
  if (pathParts[0] === "tools" && pathParts[1] === "cell-tracking") {
    openCellTracking(false);
    return;
  }
  if (pathParts[0] === "cite") {
    openCite(false);
    return;
  }
  if (pathParts[0] === "news") {
    if (pathParts[1] === "archive") openNewsArchive(false);
    else openNews(false);
    return;
  }
  if (pathParts[0] === "tools" && !pathParts[1]) {
    openToolsIndex(false);
    return;
  }
  if (pathParts[0] === "search" && pathParts[1] === "advanced") {
    openAdvancedFinder(false);
    return;
  }
  if (pathParts[0] === "search" && SEARCH_PAGE_MODES.some((m) => m.key === pathParts[1])) {
    openSearchPage(pathParts[1], false);
    return;
  }
  if (isSearchRoute) {
    input.value = params.get("q") || "";
    renderSuggestions(input.value);
    return;
  }
  // Nothing matched: home for "/", a real 404 for any other unknown path.
  if (pathParts.length) {
    showNotFound({ kind: "page", token: window.location.pathname });
  }
}

// Take over scroll handling so the browser's default "restore to top" on a
// fresh load doesn't fight the scroll-to-section that hydrateFromRoute kicks
// off for deep links (/gene, /go, /strain, /data, …).
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

// --- Hero video: a YouTube clip cued to a segment, muted + autoplay + looped.
// ToS-compliant embed (no rehosting), on the privacy-enhanced youtube-nocookie
// host. Honors prefers-reduced-motion by falling back to a static thumbnail. ---
let heroPlayer = null;
function initHeroVideo() {
  const wrap = document.querySelector("[data-yt-hero]");
  const mount = document.getElementById("hero-yt");
  if (!wrap || !mount) return;
  const id = wrap.dataset.ytId;
  const start = parseInt(wrap.dataset.ytStart, 10) || 0;
  const end = parseInt(wrap.dataset.ytEnd, 10) || 0;
  // Reduced-motion users get a static thumbnail that links to YouTube instead.
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    mount.outerHTML = `<a class="hero-video-fallback" href="https://youtu.be/${id}?t=${start}" target="_blank" rel="noopener">`
      + `<img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="Dictyostelium development film — play on YouTube"></a>`;
    return;
  }
  const make = () => {
    heroPlayer = new YT.Player("hero-yt", {
      videoId: id,
      host: "https://www.youtube-nocookie.com",
      playerVars: {
        autoplay: 1, mute: 1, controls: 0, start: start, end: end,
        modestbranding: 1, playsinline: 1, rel: 0, disablekb: 1, fs: 0, iv_load_policy: 3,
      },
      events: {
        onReady: (e) => {
          e.target.mute();
          e.target.seekTo(start);
          e.target.playVideo();
          // The end param stops playback but doesn't reliably loop a segment, so
          // poll and seek back to the start when we pass the end.
          setInterval(() => {
            try { if (end && e.target.getCurrentTime() >= end) e.target.seekTo(start); } catch { /* not ready */ }
          }, 500);
        },
        onStateChange: (e) => {
          if (e.data === YT.PlayerState.ENDED) { e.target.seekTo(start); e.target.playVideo(); }
        },
      },
    });
  };
  if (window.YT && window.YT.Player) { make(); return; }
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { if (typeof prev === "function") prev(); make(); };
  if (!document.querySelector('script[src*="iframe_api"]')) {
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }
}

// Home-only chrome: the hero (with quick search + video) and the news/papers
// feeds show only on the home view, not on gene/tool/community/etc. pages.
let isHomeView = true;
function showHomeChrome(show) {
  isHomeView = show;
  const hero = document.getElementById("search");
  if (hero) hero.hidden = !show;
  const caps = document.getElementById("capabilities");
  if (caps) caps.hidden = !show;
  const startBanner = document.getElementById("start-banner");
  if (startBanner) startBanner.hidden = !show;
  const meetingBanners = document.getElementById("meeting-banners");
  if (meetingBanners) meetingBanners.hidden = !(show && meetingBanners.dataset.has === "1");
  const searchGuide = document.getElementById("search-guide");
  if (searchGuide) {
    const showPill = show && !guideSeen() && guideShownCount() < GUIDE_SHOW_LIMIT;
    searchGuide.hidden = !showPill;
    if (showPill) bumpGuideShownCount();
  }
  const papers = document.getElementById("papers-feed");
  if (papers) papers.hidden = !(show && papers.children.length > 0);
}

const NEWS_TAG_COLORS = { new: "#0b746a", data: "#0a4f47", update: "#5b6678", community: "#8a5b16" };
// Is the (optional, key-gated) AI analysis assistant enabled on this server?
// One cheap read of /api/version at boot; if on, re-render the tools index when
// it's the current view so the card appears without a reload.
async function loadAiAvailability() {
  try {
    const m = await (await fetch("/api/version")).json();
    state.aiAssistant = !!m.ai_assistant;
  } catch { return; }
  if (state.aiAssistant && location.pathname.replace(/\/$/, "") === "/tools" && toolsShell) {
    toolsShell.innerHTML = renderToolsIndex();
  }
}

// Home-page banner for the next community meeting, populated from the same
// meetings data as the meetings page (the first conference flagged upcoming).
function renderMeetingBanner() {
  const box = document.getElementById("meeting-banners");
  if (!box) return;
  const data = window.meetingsContent || {};
  const intl = (data.conferences || []).filter((c) => c.upcoming)
    .map((c) => ({ ...c, bannerLabel: c.bannerLabel || "Next international meeting", external: false }));
  const regional = (data.regionalMeetings || []).filter((c) => c.upcoming)
    .map((c) => ({ ...c, bannerLabel: c.bannerLabel || "Regional meeting", external: true }));
  const key = (m) => m.startDate || String(m.year || "9999");
  // A meeting drops off the banner the day after it ends, even if nobody has
  // flipped its `upcoming` flag yet (local date, YYYY-MM-DD string compare).
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
  const notOver = (m) => !m.endDate || m.endDate >= today;
  const all = intl.concat(regional).filter(notOver).sort((a, b) => (key(a) < key(b) ? -1 : 1)); // soonest first
  if (!all.length) { box.hidden = true; box.dataset.has = ""; box.innerHTML = ""; return; }
  box.innerHTML = all.map((m) => {
    const bits = [m.name || (m.year ? m.year + " meeting" : ""), m.location, m.dates].filter(Boolean).join(" · ");
    const href = m.link || "/community/meetings";
    const ext = m.external && /^https?:/.test(href);
    return `<a class="meeting-banner" href="${escapeHtml(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>
      <span class="meeting-banner-icon" aria-hidden="true">📅</span>
      <span class="meeting-banner-text"><strong class="meeting-banner-label">${escapeHtml(m.bannerLabel)}</strong>${escapeHtml(bits)}</span>
      <span class="meeting-banner-cta">${ext ? "Meeting website ↗" : "Meeting details →"}</span>
    </a>`;
  }).join("");
  box.dataset.has = "1";
  box.hidden = !isHomeView;
}

// News now surfaces only through the ticker (below the nav) and the full /news
// page; the homepage feed section was removed.
async function loadNews() {
  let data;
  try {
    const r = await fetch("/assets/news.json");
    data = r.ok ? await r.json() : null;
  } catch { return; }
  renderNewsTicker((data && data.items) || []);
}

// News strip below the nav — the 3 most recent headlines, shown statically
// (no scrolling). CSS drops the later ones as the bar narrows so nothing clips.
function renderNewsTicker(items) {
  const track = document.getElementById("news-ticker-track");
  const ticker = document.getElementById("news-ticker");
  if (!track || !ticker || !items.length) return;
  const sep = '<span class="news-ticker-sep" aria-hidden="true">•</span>';
  track.innerHTML = items.slice(0, 3).map((it) =>
    `<a class="news-ticker-item" href="/news"><span class="news-ticker-date">${escapeHtml(it.date || "")}</span><strong>${escapeHtml(it.title || "")}</strong></a>`
  ).join(sep);
  ticker.removeAttribute("hidden");
}

function newsItemHTML(it) {
  const color = NEWS_TAG_COLORS[it.tag] || "#5b6678";
  const title = it.link
    ? `<a class="text-link" href="${escapeHtml(it.link)}">${escapeHtml(it.title)}</a>`
    : escapeHtml(it.title);
  return `<article class="news-item">
    <div class="news-meta"><span class="news-date">${escapeHtml(it.date || "")}</span>${it.tag ? `<span class="news-tag" style="background:${color}">${escapeHtml(it.tag)}</span>` : ""}</div>
    <h3>${title}</h3>
    <p>${escapeHtml(it.body || "")}</p>
    ${it.paper ? `<p style="margin-top:6px"><a class="text-link" href="${escapeHtml(it.paper)}" target="_blank" rel="noopener">Read the paper ↗</a></p>` : ""}
  </article>`;
}

const TOOLS_INDEX = [
  ["Search & identifiers", [
    ["Gene ID converter", "/tools/convert", "Map symbols, DDB_G, UniProt, and NCBI ids in one table."],
    ["Advanced gene finder", "/search/advanced", "Filter the catalog by phenotype, ortholog, disease, or expression peak."],
    ["Batch gene annotator", "/tools/batch", "Paste a gene list, pick columns, get an annotated table to download."],
  ]],
  ["Sequence & alignment", [
    ["Sequence tools", "/tools/sequence", "Region retrieval, in-silico PCR, and multiple sequence alignment."],
    ["BLAST", "/tools/blast", "Search a sequence against the dictyostelid genomes and isolates."],
  ]],
  ["Genome", [
    ["Genome browser", "/tools/genome-browser", "IGV across the sequenced genomes — load your own tracks too."],
    ["Downloads", "/tools/downloads", "Genome assemblies, annotations, and whole-database TSV tables."],
  ]],
  ["Expression & function", [
    ["Gene set analysis", "/tools/geneset", "Interpret a hit list — enrichment, disease overlap, expression peak, summary."],
    ["Compare expression", "/tools/expression", "Overlay developmental RNA-seq profiles of several genes."],
    ["GO / phenotype enrichment", "/tools/enrichment", "Over-representation (GO, phenotype, KEGG) plus GO-slim mapping for a gene list."],
    ["Batch gene annotator", "/tools/batch", "One annotated row per gene — GO, phenotype, ortholog, disease, domains — as TSV."],
    ["Developmental proteome", "/tools/proteomics", "4,502 proteins across five life-cycle stages."],
    ["Insoluble proteome", "/tools/heatstress", "8,043 proteins — heat stress and development."],
  ]],
  ["Bench & workspace", [
    ["Lab tools", "/tools/lab", "CRISPR guides, qPCR primers, codon optimizer, restriction sites, ORFs."],
    ["Cell tracking", "/tools/cell-tracking", "TrackMaxima Fiji plugin + chemotaxis Excel template for motility analysis."],
    ["Gene list", "/tools/basket", "Collect genes and send the whole set to any tool."],
  ]],
  ["Developers", [
    ["REST API", "/tools/api", "JSON API over the same data the site uses."],
  ]],
];

function renderToolsIndex() {
  return `<article class="record-card research-card">
    <header class="record-header"><div class="record-title">
      <p class="eyebrow">Tools</p><h2>All tools</h2>
      <p>Everything you can do on dictyBase, in one place.</p>
    </div></header>
    <div class="record-body">
      ${TOOLS_INDEX.map(([group, items]) => {
        // The AI assistant only appears when the server has it enabled.
        const rows = (group === "Expression & function" && state.aiAssistant)
          ? [["Ask AI (beta)", "/tools/ai", "Ask Claude about a gene, protein, or result — grounded in Dictyostelium biology."], ...items]
          : items;
        return `
        <h3 class="tools-group">${escapeHtml(group)}</h3>
        <div class="tools-grid" aria-label="${escapeHtml(group)} tools">
          ${rows.map(([label, href, desc]) => `<a class="tool-card" href="${href}"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(desc)}</span></a>`).join("")}
        </div>`;
      }).join("")}
    </div></article>`;
}

function openToolsIndex(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/tools");
  if (!toolsShell) return;
  toolsShell.innerHTML = renderToolsIndex();
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
}

function openNews(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/news");
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">dictyBase</p>
        <h2>News &amp; updates</h2>
        <p>The latest site announcements and data updates. Subscribe: <a class="text-link" href="/rss.xml" target="_blank" rel="noopener">RSS ↗</a> · <a class="text-link" href="/news.xml" target="_blank" rel="noopener">Atom ↗</a></p>
      </div></header>
      <div class="record-body">
        <div class="news-list" data-news-all><p class="notice muted"><span class="spinner" aria-hidden="true"></span>Loading…</p></div>
        <p style="margin-top:16px;border-top:1px solid var(--line,#d7dee0);padding-top:12px"><a class="text-link" href="/news/archive">Older posts — browse the full news archive →</a></p>
      </div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  loadNewsInto("[data-news-all]", "/assets/news.json");
}

function openNewsArchive(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/news/archive");
  if (!toolsShell) return;
  toolsShell.innerHTML = `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">dictyBase</p>
        <h2>News archive</h2>
        <p>Every post ever made, newest first. <a class="text-link" href="/news.xml" target="_blank" rel="noopener">Subscribe (RSS) ↗</a></p>
      </div></header>
      <div class="record-body">
        <div class="news-list" data-news-all><p class="notice muted"><span class="spinner" aria-hidden="true"></span>Loading…</p></div>
        <p style="margin-top:16px"><a class="text-link" href="/news">← Back to the latest news</a></p>
      </div>
    </article>`;
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  loadNewsInto("[data-news-all]", "/assets/news_archive.json");
}

async function loadNewsInto(sel, url) {
  const el = document.querySelector(sel);
  if (!el) return;
  try {
    const r = await fetch(url);
    const data = r.ok ? await r.json() : null;
    const items = (data && data.items) || [];
    el.innerHTML = items.length ? items.map(newsItemHTML).join("") : `<p class="notice muted">No news yet.</p>`;
  } catch { el.innerHTML = `<p class="notice">Could not load news right now.</p>`; }
}

async function loadRecentPapers() {
  const el = document.getElementById("papers-feed");
  if (!el) return;
  let data;
  try {
    const r = await fetch("/api/recent-papers");
    data = r.ok ? await r.json() : null;
  } catch { return; }
  const papers = (data && data.papers) || [];
  if (!papers.length) { el.setAttribute("hidden", ""); return; }
  el.hidden = !isHomeView;
  el.innerHTML = `
    <div class="news-head"><p class="eyebrow">From PubMed · refreshed daily</p><h2>Recent <em>Dictyostelium</em> papers</h2></div>
    <ol class="papers-list">
      ${papers.map((p) => {
        const authors = p.authors && p.authors.length
          ? escapeHtml(p.authors.slice(0, 3).join(", ")) + (p.authors.length > 3 ? " et al." : "")
          : "";
        return `<li class="paper-item">
          <a class="text-link paper-title" href="${escapeHtml(p.url)}" target="_blank" rel="noopener">${escapeHtml(p.title)}</a>
          <div class="paper-meta">${authors}${authors && (p.journal || p.date || p.pubdate) ? " · " : ""}<em>${escapeHtml(p.journal || "")}</em>${(p.date || p.pubdate) ? " · " + escapeHtml(p.date || p.pubdate) : ""}</div>
        </li>`;
      }).join("")}
    </ol>
    <p style="font-size:0.72rem;color:var(--muted,#6b7280);margin:8px 0 0">Newest PubMed results for “Dictyostelium”. Source: <a class="text-link" href="https://pubmed.ncbi.nlm.nih.gov/?term=Dictyostelium&sort=date" target="_blank" rel="noopener">PubMed (NCBI)</a>.</p>`;
}

// Shared: open a gene from a catalog-index entry ({id, symbol, name, ncbiGene}).
// Used by the command palette, the gene basket, and the advanced finder.
function navigateToGene(entry) {
  if (!entry) return;
  const sym = normalizeQuery(entry.symbol || "");
  const curated = genes.find((x) => x.id === entry.id || (sym && normalizeQuery(x.symbol) === sym));
  if (curated) { openGene(curated); return; }
  if (entry.ncbiGene) { openRemoteGene(entry.ncbiGene); return; }
  const m = findGeneByToken(entry.symbol || entry.id);
  if (m) openGene(m);
  else showNotFound({ kind: "gene", token: entry.symbol || entry.id });   // never substitute another gene
}

// ---- Command palette (⌘K / Ctrl-K): quick-jump to any gene, page, or tool ----
const CMDK_TARGETS = [
  { kind: "Page", label: "Home", href: "/", kw: "home start" },
  { kind: "Tool", label: "My gene list", href: "/tools/basket", sub: "Collected genes — enrichment, compare & export", kw: "basket workspace cart list saved collection" },
  { kind: "Search", label: "Advanced gene finder", href: "/search/advanced", sub: "Filter genes by phenotype, disease, expression", kw: "filter facet find advanced browse" },
  { kind: "Search", label: "General search", href: "/search/general", kw: "search find" },
  { kind: "Search", label: "Phenotype search", href: "/search/phenotype", kw: "phenotype mutant" },
  { kind: "Search", label: "GO term search", href: "/search/go", kw: "gene ontology go term" },
  { kind: "Search", label: "Localization search", href: "/search/localization", kw: "localization subcellular location" },
  { kind: "Tool", label: "Genome browser", href: "/tools/genome-browser", kw: "igv browser genome tracks" },
  { kind: "Tool", label: "BLAST sequence search", href: "/tools/blast", kw: "blast sequence align" },
  { kind: "Tool", label: "GO enrichment", href: "/tools/enrichment", kw: "enrichment go phenotype kegg overrepresented" },
  { kind: "Tool", label: "Gene set analysis", href: "/tools/geneset", sub: "Interpret a hit list: enrichment, disease, expression", kw: "gene set analysis deg hit list omics rnaseq proteomics interpret report enrichment" },
  { kind: "Tool", label: "Batch gene annotator", href: "/tools/batch", sub: "Annotate a gene list and download as TSV", kw: "batch annotate gene list table tsv simplemine columns go phenotype ortholog disease domains export" },
  { kind: "Tool", label: "Compare expression", href: "/tools/expression", kw: "expression rna-seq chart compare profile" },
  { kind: "Tool", label: "Lab tools", href: "/tools/lab", sub: "CRISPR guides, qPCR primers, codon optimizer", kw: "crispr primer codon lab bench design" },
  { kind: "Tool", label: "Gene ID converter", href: "/tools/convert", sub: "Symbol ↔ DDB_G ↔ UniProt ↔ NCBI", kw: "convert id mapping symbol ddb uniprot ncbi validate batch" },
  { kind: "Tool", label: "Sequence tools", href: "/tools/sequence", sub: "Region retrieval, in-silico PCR, alignment", kw: "sequence region coordinates in-silico pcr amplicon primer alignment msa align" },
  { kind: "Page", label: "All tools", href: "/tools", sub: "Browse every analysis tool", kw: "tools index all tools overview list" },
  { kind: "Tool", label: "REST API docs", href: "/tools/api", kw: "api rest json endpoint" },
  { kind: "Tool", label: "Download genomes", href: "/tools/downloads", kw: "download fasta gff genomes assembly" },
  { kind: "Tool", label: "Developmental proteome viewer", href: "/tools/proteomics", kw: "proteome protein development" },
  { kind: "Tool", label: "Insoluble proteome viewer", href: "/tools/heatstress", kw: "proteome heat stress insoluble" },
  { kind: "Guide", label: "Guide to the site", href: "/guide", sub: "What's here and where to find things", kw: "guide help getting around orientation tour new site what is here where to find beta how to use navigate map" },
  { kind: "Guide", label: "Install the app", href: "/install", sub: "Add dictyBase to your phone or computer", kw: "install app pwa add to home screen mobile phone icon desktop shortcut ios iphone android chrome safari edge home screen" },
  { kind: "Learn", label: "Start here — new to Dictyostelium", href: "/start", sub: "Why Dicty, getting started, and FAQ", kw: "start here new beginner why dictyostelium getting started faq introduction onboarding model organism" },
  { kind: "Learn", label: "Research areas — is Dicty right for my question?", href: "/research-areas", sub: "Fields Dicty excels in, with marker genes & protocols", kw: "research areas fields chemotaxis development autophagy phagocytosis host pathogen cytokinesis cytoskeleton disease models marker genes is dicty right for my question topics" },
  { kind: "Learn", label: "Learn Dictyostelium", href: "/education", sub: "Life cycle, glossary, quiz, teaching figures", kw: "education learn teach students life cycle quiz glossary figures" },
  { kind: "Learn", label: "Teaching labs", href: "/research/teaching-labs", kw: "teaching lab classroom protocol undergraduate" },
  { kind: "Data", label: "Developmental phenotype screen", href: "/screens/sawai-2007", kw: "sawai cox screen phenotype movie time-lapse remi mutant developmental stage barcode heatmap" },
  { kind: "Research", label: "Techniques", href: "/research/techniques", kw: "methods techniques transformation imaging" },
  { kind: "Research", label: "Nomenclature guidelines", href: "/research/nomenclature-guidelines", kw: "naming nomenclature gene strain" },
  { kind: "Research", label: "Anatomy ontology", href: "/research/anatomy-ontology", kw: "anatomy ontology structures" },
  { kind: "Community", label: "Research labs", href: "/community/labs", kw: "labs community groups" },
  { kind: "Community", label: "Community curation", href: "/community/annotations", sub: "Contribute annotations for curator review", kw: "community curation annotate annotation contribute submit gene curate expert canto" },
  { kind: "Community", label: "Meetings & events", href: "/community/meetings", kw: "meetings conference events dicty conference workshop symposium" },
  { kind: "Community", label: "Upload data", href: "/community/upload-data", kw: "upload submit data genome rnaseq proteomic dataset deposit" },
  { kind: "Research", label: "Disease models", href: "/community/disease-models", kw: "disease human ortholog model" },
  { kind: "Community", label: "Award recipients", href: "/community/award-recipients", kw: "award recipients" },
  { kind: "Community", label: "Dicty Stock Center", href: "/stock-center", sub: "Order strains & plasmids", kw: "stock center strains plasmids order reagents" },
  { kind: "Page", label: "Data & provenance", href: "/data", kw: "data provenance sources downloads" },
  { kind: "Page", label: "dictyBase Downloads", href: "/downloads", sub: "Mirror of the dictyBase Downloads page", kw: "downloads dictybase files bulk data mutant phenotypes gff3 ontology gene information gaf tab-delimited excel archive mirror" },
  { kind: "Community", label: "ListServ Archive", href: "/community/listserv", sub: "Q&A from the dicty mailing list since 1997", kw: "listserv mailing list archive questions answers dicty email discussion faq forum thread protocol troubleshooting community" },
  { kind: "Page", label: "News & updates", href: "/news", kw: "news updates announcements changelog history releases" },
  { kind: "Page", label: "How to cite", href: "/cite", kw: "cite citation doi bibtex reference how to cite release version" },
];

const cmdk = { root: null, input: null, list: null, items: [], active: 0, open: false };

function cmdkIsTyping(el) {
  return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

function cmdkInit() {
  cmdk.root = document.getElementById("cmdk");
  cmdk.input = document.getElementById("cmdk-input");
  cmdk.list = document.getElementById("cmdk-results");
  if (!cmdk.root || !cmdk.input || !cmdk.list) return;
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); cmdkToggle(); return; }
    if (e.key === "/" && !cmdk.open && !cmdkIsTyping(e.target)) { e.preventDefault(); cmdkOpen(); return; }
    // Escape closes an open nav dropdown and returns focus to its trigger.
    if (e.key === "Escape" && !cmdk.open) {
      const openItem = document.querySelector(".nav-item.open");
      if (openItem) {
        e.preventDefault();
        openItem.classList.remove("open");
        const trig = openItem.querySelector(".nav-trigger");
        trig?.setAttribute("aria-expanded", "false");
        trig?.focus();
        return;
      }
    }
    if (!cmdk.open) return;
    if (e.key === "Escape") { e.preventDefault(); cmdkClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); cmdkMove(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); cmdkMove(-1); }
    else if (e.key === "Enter") { e.preventDefault(); cmdkActivate(cmdk.active); }
  });
  cmdk.input.addEventListener("input", () => cmdkRender(cmdk.input.value));
  cmdk.list.addEventListener("mousemove", (e) => {
    const li = e.target.closest("[data-idx]"); if (!li) return;
    const i = +li.dataset.idx;
    if (i !== cmdk.active) { cmdk.active = i; cmdkPaintActive(); }
  });
  cmdk.list.addEventListener("click", (e) => {
    const li = e.target.closest("[data-idx]"); if (li) cmdkActivate(+li.dataset.idx);
  });
  cmdk.root.querySelector("[data-cmdk-close]")?.addEventListener("click", cmdkClose);
  // Header search button: a visible, always-present way to jump to any gene from
  // any page (Thierry Soldati asked for this — you had to reopen a search page).
  document.getElementById("header-search-btn")?.addEventListener("click", cmdkOpen);
}

function cmdkToggle() { cmdk.open ? cmdkClose() : cmdkOpen(); }
function cmdkOpen() {
  if (!cmdk.root) return;
  cmdk.returnFocus = document.activeElement;  // restore on close (a11y)
  cmdk.open = true;
  cmdk.root.removeAttribute("hidden");
  document.body.classList.add("cmdk-active");
  cmdk.input.value = "";
  cmdkRender("");
  setTimeout(() => cmdk.input.focus(), 0);
}
function cmdkClose() {
  if (!cmdk.root) return;
  cmdk.open = false;
  cmdk.root.setAttribute("hidden", "");
  document.body.classList.remove("cmdk-active");
  // Return focus to wherever it was before the palette opened.
  const ret = cmdk.returnFocus;
  cmdk.returnFocus = null;
  if (ret && typeof ret.focus === "function" && document.contains(ret)) ret.focus();
}

function cmdkBuild(query) {
  const q = (query || "").trim();
  const items = [];
  if (!q) {
    loadRecentGenes().forEach((symbol) => {
      const g = geneIndex.find((x) => x.symbol.toLowerCase() === symbol.toLowerCase());
      if (g) items.push({ kind: "Gene", label: g.symbol, sub: g.name, gene: g });
    });
    CMDK_TARGETS.slice(0, 8).forEach((t) => items.push({ kind: t.kind, label: t.label, sub: t.sub || "", href: t.href }));
    return items;
  }
  const ql = q.toLowerCase();
  CMDK_TARGETS.forEach((t) => {
    if (t.label.toLowerCase().includes(ql) || (t.kw || "").includes(ql))
      items.push({ kind: t.kind, label: t.label, sub: t.sub || "", href: t.href });
  });
  searchIndex(q, 12).forEach((g) => items.push({ kind: "Gene", label: g.symbol, sub: g.name, gene: g }));
  return items.slice(0, 24);
}

function cmdkPaintList(query) {
  if (!cmdk.items.length) {
    cmdk.list.innerHTML = `<li class="cmdk-empty">No matches${query ? ` for “${escapeHtml(query)}”` : ""}.</li>`;
    return;
  }
  cmdk.list.innerHTML = cmdk.items.map((it, i) => `
    <li class="cmdk-item${i === cmdk.active ? " active" : ""}" role="option" data-idx="${i}" aria-selected="${i === cmdk.active}">
      <span class="cmdk-kind cmdk-kind-${it.kind.toLowerCase()}">${escapeHtml(it.kind)}</span>
      <span class="cmdk-label">${escapeHtml(it.label)}</span>
      ${it.sub ? `<span class="cmdk-sub">${escapeHtml(it.sub)}</span>` : ""}
    </li>`).join("");
}

function cmdkRender(query) {
  cmdk.items = cmdkBuild(query);
  cmdk.active = 0;
  cmdkPaintList(query);
  // An AX2-214 gene id has no local record; resolve it to the AX4 ortholog(s)
  // through /api/search and show those, so the palette works from any page.
  if (looksLikeAltGeneId(query)) cmdkAugmentAX2(query);
}

async function cmdkAugmentAX2(query) {
  const q = query.trim();
  try {
    const data = await (await fetch(`/api/search?q=${encodeURIComponent(q)}&limit=10`)).json();
    if (!cmdk.open || cmdk.input.value.trim() !== q) return;   // query moved on
    const hits = (data.results || []).filter((r) => r.via && /^DDB_G\d+$/.test(r.ddb || ""));
    if (!hits.length) return;
    cmdk.items = hits.map((r) => ({
      kind: "Gene", label: r.symbol,
      sub: `${r.name ? r.name + " · " : ""}${r.via.source === "AX2-214" ? "AX2-214" : "dictyBase feature ID"} ${r.via.id}`,
      href: `/gene/${encodeURIComponent(r.symbol || r.ddb)}`,
    }));
    cmdk.active = 0;
    cmdkPaintList(q);
  } catch { /* leave the sync result in place */ }
}

function cmdkPaintActive() {
  [...cmdk.list.querySelectorAll(".cmdk-item")].forEach((li, i) => {
    const on = i === cmdk.active;
    li.classList.toggle("active", on);
    li.setAttribute("aria-selected", on ? "true" : "false");
    if (on) li.scrollIntoView({ block: "nearest" });
  });
}
function cmdkMove(d) {
  if (!cmdk.items.length) return;
  cmdk.active = (cmdk.active + d + cmdk.items.length) % cmdk.items.length;
  cmdkPaintActive();
}
function cmdkActivate(i) {
  const it = cmdk.items[i];
  if (!it) return;
  cmdkClose();
  if (it.gene) { navigateToGene(it.gene); return; }
  if (it.href) {
    if (/^https?:/.test(it.href)) { window.open(it.href, "_blank", "noopener"); return; }
    history.pushState(null, "", it.href);
    hydrateFromRoute();
  }
}

// ---- Gene hovercards: hover any /gene/ link to preview the gene ----
const hc = { el: null, link: null, showTimer: null, hideTimer: null, cache: new Map(), token: 0 };

function hovercardInit() {
  if (window.matchMedia && window.matchMedia("(hover: none)").matches) return; // touch devices
  hc.el = document.createElement("div");
  hc.el.className = "hovercard";
  hc.el.setAttribute("hidden", "");
  hc.el.addEventListener("mouseenter", () => clearTimeout(hc.hideTimer));
  hc.el.addEventListener("mouseleave", () => { hc.hideTimer = setTimeout(hovercardHide, 160); });
  document.body.appendChild(hc.el);

  document.addEventListener("mouseover", (e) => {
    const link = e.target.closest('a[href^="/gene/"]');
    if (!link) return;
    if (link === hc.link) { clearTimeout(hc.hideTimer); return; }
    hc.link = link;
    clearTimeout(hc.showTimer); clearTimeout(hc.hideTimer);
    hc.showTimer = setTimeout(() => hovercardShow(link), 280);
  });
  document.addEventListener("mouseout", (e) => {
    const link = e.target.closest('a[href^="/gene/"]');
    if (!link) return;
    const to = e.relatedTarget;
    if (to && (link.contains(to) || (hc.el && hc.el.contains(to)))) return;
    clearTimeout(hc.showTimer);
    hc.hideTimer = setTimeout(hovercardHide, 160);
  });
  window.addEventListener("scroll", hovercardHide, true);
}

function hovercardHide() {
  if (hc.el) hc.el.setAttribute("hidden", "");
  hc.link = null;
}

function hovercardSymbol(href) {
  const m = (href || "").match(/\/gene\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}

async function hovercardShow(link) {
  const sym = hovercardSymbol(link.getAttribute("href"));
  if (!sym) return;
  const myToken = ++hc.token;
  let data = hc.cache.get(sym.toLowerCase());
  if (!data) {
    try {
      const r = await fetch(`/api/gene-card?id=${encodeURIComponent(sym)}`);
      if (!r.ok) return;
      data = await r.json();
      hc.cache.set(sym.toLowerCase(), data);
    } catch { return; }
  }
  if (myToken !== hc.token || hc.link !== link) return; // pointer moved on
  hc.el.innerHTML = hovercardRender(data);
  hovercardPlace(link.getBoundingClientRect());
}

function hovercardRender(d) {
  const badges = [];
  if (d.phenotype) badges.push('<span class="hc-badge">phenotypes</span>');
  if (d.disease) badges.push('<span class="hc-badge hc-dis">disease link</span>');
  else if (d.ortholog) badges.push('<span class="hc-badge">human ortholog</span>');
  const human = d.human && d.human.length
    ? `<div class="hc-human">↔ human ${d.human.map(escapeHtml).join(", ")}</div>` : "";
  return `
    <div class="hc-head"><strong>${escapeHtml(d.symbol)}</strong>${d.name ? ` <span class="hc-name">${escapeHtml(d.name)}</span>` : ""}</div>
    ${d.summary ? `<p class="hc-summary">${escapeHtml(d.summary)}</p>` : '<p class="hc-summary hc-muted">No curated summary yet.</p>'}
    ${badges.length ? `<div class="hc-badges">${badges.join("")}</div>` : ""}
    ${human}`;
}

function hovercardPlace(rect) {
  const card = hc.el;
  card.style.visibility = "hidden";
  card.removeAttribute("hidden");
  const cw = card.offsetWidth, ch = card.offsetHeight, pad = 12;
  let left = Math.min(rect.left, window.innerWidth - cw - pad);
  if (left < pad) left = pad;
  let top = rect.bottom + 8;
  if (top + ch > window.innerHeight - pad) top = rect.top - ch - 8; // flip above
  if (top < pad) top = pad;
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;
  card.style.visibility = "visible";
}

// ---- Gene basket / workspace (per-browser, localStorage) ----
const BASKET_KEY = "dictybase:basket";

function loadBasket() {
  try {
    const v = JSON.parse(localStorage.getItem(BASKET_KEY) || "[]");
    return Array.isArray(v) ? v.filter((e) => e && (e.ddb || e.symbol)) : [];
  } catch { return []; }
}
function saveBasket(list) {
  try { localStorage.setItem(BASKET_KEY, JSON.stringify(list)); } catch { /* private mode */ }
  updateBasketCount();
}
function basketKey(e) { return String((e && (e.ddb || e.symbol)) || "").toLowerCase(); }
function basketHas(ddb, symbol) {
  const a = String(ddb || "").toLowerCase(), b = String(symbol || "").toLowerCase();
  return loadBasket().some((e) => {
    const ed = String(e.ddb || "").toLowerCase(), es = String(e.symbol || "").toLowerCase();
    return (a && (ed === a || es === a)) || (b && (ed === b || es === b));
  });
}
function basketAdd(entry) {
  if (!entry || (!entry.ddb && !entry.symbol)) return;
  const list = loadBasket();
  if (list.some((e) => basketKey(e) === basketKey(entry))) return;
  list.push({ ddb: entry.ddb || "", symbol: entry.symbol || "", name: entry.name || "", ncbiGene: entry.ncbiGene || "" });
  saveBasket(list);
}
function basketRemove(key) {
  saveBasket(loadBasket().filter((e) => basketKey(e) !== String(key).toLowerCase()));
}
function basketClear() { saveBasket([]); }

function updateBasketCount() {
  const n = loadBasket().length;
  document.querySelectorAll("[data-basket-count]").forEach((el) => { el.textContent = n; el.hidden = n === 0; });
  const tgl = document.querySelector("[data-basket-toggle]");
  if (tgl && state.activeGene) {
    const inB = basketHas(state.activeGene.veupath, state.activeGene.symbol);
    tgl.classList.toggle("in", inB);
    const lbl = tgl.querySelector(".bt-label"); if (lbl) lbl.textContent = inB ? "In list" : "Add to list";
    const ic = tgl.querySelector(".bt-icon"); if (ic) ic.textContent = inB ? "✓" : "＋";
  }
  if (document.querySelector("[data-basket-list]")) renderBasketList();
}

function basketToggleButtonHTML(gene) {
  const inB = basketHas(gene.veupath, gene.symbol);
  return `<button type="button" class="basket-toggle${inB ? " in" : ""}" data-basket-toggle
      data-ddb="${escapeHtml(gene.veupath || "")}" data-symbol="${escapeHtml(gene.symbol || "")}"
      data-name="${escapeHtml(gene.name || "")}" data-ncbi="${escapeHtml(gene.ncbiGene || "")}">
      <span class="bt-icon" aria-hidden="true">${inB ? "✓" : "＋"}</span> <span class="bt-label">${inB ? "In list" : "Add to list"}</span>
    </button>`;
}

function renderBasketPage() {
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Workspace</p>
        <h2>My gene list</h2>
        <p>Collect genes as you browse, then analyze or export them as a set. Stored in this browser only — nothing is uploaded.</p>
      </div></header>
      <div class="record-body">
        <div class="basket-toolbar">
          <button type="button" class="button primary" data-basket-action="go">GO enrichment →</button>
          <button type="button" class="button primary" data-basket-action="phenotype">Phenotype enrichment →</button>
          <button type="button" class="button" data-basket-action="expression">Compare expression →</button>
          <button type="button" class="button" data-basket-action="csv">Export CSV</button>
          <button type="button" class="button" data-basket-action="fasta">Export protein FASTA</button>
          <button type="button" class="button" data-basket-action="share">Copy share link</button>
          <button type="button" class="ghost-btn" data-basket-action="clear">Clear</button>
        </div>
        <div data-basket-results style="margin:12px 0"></div>
        <div data-basket-list></div>
      </div>
    </article>`;
}

function renderBasketList() {
  const el = document.querySelector("[data-basket-list]");
  if (!el) return;
  const list = loadBasket();
  if (!list.length) {
    el.innerHTML = `<div class="basket-empty">
      <p><strong>Your gene list is empty.</strong></p>
      <p class="muted">Add genes from any gene record with the <em>Add to list</em> button, or from the
      <a class="text-link" href="/search/advanced">advanced gene finder</a>. Press <kbd>⌘K</kbd> to jump to a gene quickly.</p>
    </div>`;
    return;
  }
  el.innerHTML = `
    <div style="overflow-x:auto">
    <table class="basket-table">
      <thead><tr><th>Gene</th><th>Name</th><th>DDB_G</th><th aria-label="Remove"></th></tr></thead>
      <tbody>
        ${list.map((e) => `<tr>
          <td><a class="text-link" href="/gene/${encodeURIComponent(e.symbol || e.ddb)}">${escapeHtml(e.symbol || e.ddb)}</a></td>
          <td>${escapeHtml(e.name || "")}</td>
          <td class="mono">${escapeHtml(e.ddb || "")}</td>
          <td><button type="button" class="basket-x" data-basket-remove="${escapeHtml(basketKey(e))}" aria-label="Remove ${escapeHtml(e.symbol || e.ddb)} from list" title="Remove from list">✕</button></td>
        </tr>`).join("")}
      </tbody>
    </table></div>
    <p class="muted" style="font-size:12px;margin:10px 0 0">${list.length} gene${list.length === 1 ? "" : "s"} in your list.</p>`;
}

// Resolve a share-link token (a DDB_G id or a gene symbol) to a basket entry,
// using the loaded catalog for the name/symbol/ncbi fields where possible.
function resolveBasketToken(tok) {
  const t = String(tok || "").trim();
  if (!t) return null;
  const lc = t.toLowerCase();
  const g = geneIndex.find((x) => x.id.toLowerCase() === lc || (x.symbol || "").toLowerCase() === lc);
  if (g) return { ddb: g.id, symbol: g.symbol || "", name: g.name || "", ncbiGene: g.ncbiGene || "" };
  if (/^DDB_G\d+$/i.test(t)) return { ddb: t.toUpperCase(), symbol: "", name: "", ncbiGene: "" };
  return { ddb: "", symbol: t, name: "", ncbiGene: "" };
}

// Build a shareable URL that re-creates this basket on another machine, and copy
// it to the clipboard. Genes are encoded as DDB_G ids (or symbols) — compact and
// resolvable; no server state needed.
function basketShare(list, results) {
  const ids = list.map((e) => e.ddb || e.symbol).filter(Boolean);
  const url = `${location.origin}/tools/basket?genes=${encodeURIComponent(ids.join(","))}`;
  const show = (msg) => { if (results) results.innerHTML = `<p class="notice">${msg}</p>`; };
  const ok = `Share link copied — ${ids.length} gene${ids.length === 1 ? "" : "s"}. Anyone who opens it gets this set added to their gene list.<br><input readonly value="${escapeHtml(url)}" onclick="this.select()" style="width:100%;margin-top:6px;font-size:.8125rem;padding:6px 8px;border:1px solid var(--line,#d7dee0);border-radius:6px">`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => show(ok), () => show(ok));
  } else {
    show(ok);
  }
}

// Load a shared gene set from ?genes= into the basket (merging, deduped), then
// strip the param so a refresh doesn't re-trigger. Waits for the catalog so the
// tokens resolve to names.
async function loadSharedBasket() {
  const param = new URLSearchParams(location.search).get("genes");
  if (!param) return 0;
  for (let i = 0; i < 30 && !geneIndex.length; i++) await new Promise((r) => setTimeout(r, 100));
  const tokens = param.split(",").map((s) => s.trim()).filter(Boolean);
  let added = 0;
  for (const tok of tokens) {
    const entry = resolveBasketToken(tok);
    if (entry && (entry.ddb || entry.symbol) && !basketHas(entry.ddb, entry.symbol)) { basketAdd(entry); added++; }
  }
  try { history.replaceState({}, "", "/tools/basket"); } catch { /* ignore */ }
  return { added, total: tokens.length };
}

async function initBasket() {
  const r = await loadSharedBasket();
  renderBasketList();
  if (r && r.total) {
    const results = document.querySelector("[data-basket-results]");
    if (results) results.innerHTML = `<p class="notice">Loaded ${r.added} gene${r.added === 1 ? "" : "s"} from a shared link${r.added < r.total ? ` (${r.total - r.added} already in your list)` : ""}.</p>`;
  }
}

// FASTA "view or download" actions for a gene's Sequences block. View fetches
// the FASTA and shows it inline (copy-paste into another tool) instead of only
// downloading it; the download link is kept alongside.
function seqActions(gene, type, flank) {
  const url = `/api/sequence?ddb=${encodeURIComponent(gene.veupath)}&type=${type}${flank ? `&flank=${flank}` : ""}&symbol=${encodeURIComponent(gene.symbol)}`;
  const kind = type === "protein" ? "Protein" : type === "cdna" ? "cDNA" : (flank ? "Genomic + flanks" : "Genomic DNA");
  const name = `${kind} · ${gene.symbol}`;
  return `<button type="button" class="text-link" data-seq-url="${url}" data-seq-name="${escapeHtml(name)}" style="background:none;border:none;padding:0;cursor:pointer;color:var(--teal-dark);font:inherit">view</button> · <a class="text-link" href="${url}" download>download</a>`;
}

async function viewSequence(url, name) {
  const host = document.querySelector("[data-seq-view]");
  if (!host) return;
  host.innerHTML = `<p class="notice muted"><span class="spinner" aria-hidden="true"></span>Loading ${escapeHtml(name)}…</p>`;
  let text;
  try { text = await fetch(url).then((r) => r.text()); }
  catch { host.innerHTML = `<p class="notice">Could not load the sequence.</p>`; return; }
  host.innerHTML = `
    <div class="data-block" style="margin:0">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <strong style="font-size:0.85rem">${escapeHtml(name)} — FASTA</strong>
        <span style="display:flex;gap:12px">
          <button type="button" class="text-link" data-seq-copy style="background:none;border:none;padding:0;cursor:pointer;color:var(--teal-dark)">Copy</button>
          <button type="button" class="text-link" data-seq-close style="background:none;border:none;padding:0;cursor:pointer;color:var(--muted,#6b7280)">Close</button>
        </span>
      </div>
      <pre data-seq-text style="white-space:pre;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.8rem;line-height:1.5;background:var(--soft,#f5f7f9);border:1px solid var(--line,#e5e9ee);border-radius:6px;padding:10px;margin:8px 0 0;max-height:340px;overflow:auto">${escapeHtml(text)}</pre>
    </div>`;
  host.scrollIntoView({ block: "nearest" });
}

document.addEventListener("click", (e) => {
  const viewBtn = e.target.closest("[data-seq-url]");
  if (viewBtn) { e.preventDefault(); viewSequence(viewBtn.getAttribute("data-seq-url"), viewBtn.getAttribute("data-seq-name") || "Sequence"); return; }
  if (e.target.closest("[data-seq-copy]")) {
    const pre = document.querySelector("[data-seq-text]");
    const btn = e.target.closest("[data-seq-copy]");
    if (pre && navigator.clipboard) navigator.clipboard.writeText(pre.textContent).then(() => { btn.textContent = "Copied ✓"; setTimeout(() => { btn.textContent = "Copy"; }, 1500); });
    return;
  }
  if (e.target.closest("[data-seq-close]")) { const h = document.querySelector("[data-seq-view]"); if (h) h.innerHTML = ""; }
});

function basketDownload(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type || "text/plain" }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function basketExportCSV(list) {
  const esc = (s) => `"${String(s || "").replace(/"/g, '""')}"`;
  const rows = list.map((e) => [e.symbol, e.ddb, e.name, e.ncbiGene].map(esc).join(","));
  basketDownload("symbol,ddb_g,name,ncbi_gene\n" + rows.join("\n") + "\n", "dicty-gene-basket.csv", "text/csv");
}

async function basketExportFasta(list, results) {
  const withDdb = list.filter((e) => e.ddb);
  if (!withDdb.length) { if (results) results.innerHTML = `<p class="notice">None of these genes have a DDB_G id for sequence export.</p>`; return; }
  if (results) results.innerHTML = `<p class="notice muted">Fetching ${withDdb.length} protein sequence${withDdb.length === 1 ? "" : "s"}…</p>`;
  const parts = [];
  for (const e of withDdb) {
    try {
      const r = await fetch(`/api/sequence?ddb=${encodeURIComponent(e.ddb)}&type=protein&symbol=${encodeURIComponent(e.symbol || e.ddb)}`);
      if (r.ok) { const t = (await r.text()).trim(); if (t) parts.push(t); }
    } catch { /* skip this gene */ }
  }
  if (!parts.length) { if (results) results.innerHTML = `<p class="notice">No sequences could be retrieved.</p>`; return; }
  basketDownload(parts.join("\n") + "\n", "dicty-gene-basket.protein.fasta", "text/plain");
  if (results) results.innerHTML = `<p class="notice muted">Downloaded ${parts.length} protein sequence${parts.length === 1 ? "" : "s"} as FASTA.</p>`;
}

function basketAction(kind) {
  const list = loadBasket();
  const results = document.querySelector("[data-basket-results]");
  if (kind === "clear") {
    if (list.length && confirm("Remove all genes from your list?")) basketClear();
    return;
  }
  if (!list.length) { if (results) results.innerHTML = `<p class="notice muted">Add some genes to your gene list first.</p>`; return; }
  const symbols = list.map((e) => e.symbol || e.ddb).filter(Boolean);
  if (kind === "share") { basketShare(list, results); return; }
  if (kind === "csv") { basketExportCSV(list); return; }
  if (kind === "fasta") { basketExportFasta(list, results); return; }
  if (kind === "expression") {
    openTool("expression");
    setTimeout(() => {
      const inp = document.getElementById("expr-genes");
      if (inp) inp.value = symbols.slice(0, 12).join(" ");
      if (typeof runExpressionCompare === "function") runExpressionCompare();
    }, 80);
    return;
  }
  if (kind === "go" || kind === "phenotype") {
    openTool("enrichment");
    setTimeout(() => {
      const g = document.getElementById("enrich-genes"); if (g) g.value = symbols.join(" ");
      const s = document.getElementById("enrich-set"); if (s) s.value = kind === "phenotype" ? "phenotype" : "go";
      if (typeof runEnrichment === "function") runEnrichment();
    }, 80);
  }
}

function basketInit() {
  updateBasketCount();
  document.addEventListener("click", (e) => {
    const tgl = e.target.closest("[data-basket-toggle]");
    if (tgl) {
      const entry = { ddb: tgl.dataset.ddb, symbol: tgl.dataset.symbol, name: tgl.dataset.name, ncbiGene: tgl.dataset.ncbi };
      if (basketHas(entry.ddb, entry.symbol)) basketRemove(basketKey(entry)); else basketAdd(entry);
      return;
    }
    const add = e.target.closest("[data-basket-add]");
    if (add) {
      basketAdd({ ddb: add.dataset.ddb, symbol: add.dataset.symbol, name: add.dataset.name, ncbiGene: add.dataset.ncbi });
      add.classList.add("added");
      add.textContent = "✓";
      add.title = "In list";
      return;
    }
    const rm = e.target.closest("[data-basket-remove]");
    if (rm) { basketRemove(rm.dataset.basketRemove); return; }
    const act = e.target.closest("[data-basket-action]");
    if (act) { basketAction(act.dataset.basketAction); return; }
    if (e.target.closest("#basket-btn")) { openTool("basket"); }
  });
}

// ---- Advanced gene finder: faceted filtering over the whole catalog ----
let FACETS = null;            // { ddb: [pheno, ortholog, disease, peakStage] }
let finderResults = [];       // current filtered list of { g, p, o, d, x }
let finderPage = 1;
const FINDER_STAGES = ["0 h · growth", "4 h", "8 h · aggregation", "12 h · mound", "16 h · slug", "20 h", "24 h · fruiting"];
const FINDER_PAGE = 25;       // rows per page

function openAdvancedFinder(updateRoute = true) {
  hideContentSections();
  if (updateRoute) history.pushState(null, "", "/search/advanced");
  if (!toolsShell) return;
  toolsShell.innerHTML = renderAdvancedFinder();
  toolsShell.removeAttribute("hidden");
  scrollToY(toolsShell.offsetTop - 60);
  initAdvancedFinder();
}

function renderAdvancedFinder() {
  const total = geneIndex.length ? `${geneIndex.length.toLocaleString()} ` : "";
  return `
    <article class="record-card research-card">
      <header class="record-header"><div class="record-title">
        <p class="eyebrow">Search</p>
        <h2>Advanced gene finder</h2>
        <p>Filter the ${total}<em>D. discoideum</em> genes by what's known about them — curated phenotype, human ortholog, disease link, and developmental expression peak. Send hits to your <a class="text-link" href="/tools/basket">gene list</a> or export them as CSV.</p>
      </div></header>
      <div class="record-body">
        <div class="finder-controls">
          <input id="finder-text" type="search" placeholder="Symbol or name contains… e.g. kinase, ras, myosin" aria-label="Symbol or name contains" style="${FIELD};min-width:240px;flex:1">
          <label class="finder-check"><input type="checkbox" id="finder-pheno"> Has mutant phenotype</label>
          <label class="finder-check"><input type="checkbox" id="finder-ortholog"> Has human ortholog</label>
          <label class="finder-check"><input type="checkbox" id="finder-disease"> Disease-linked</label>
          <label class="finder-peak">Expression peak
            <select id="finder-peak" style="${FIELD}">
              <option value="">Any</option>
              <option value="exp">Expressed (any stage)</option>
              ${FINDER_STAGES.map((s, i) => `<option value="${i}">${escapeHtml(s)}</option>`).join("")}
            </select>
          </label>
        </div>
        <div class="finder-actions">
          <button type="button" class="ghost-btn" id="finder-reset">Reset</button>
          <button type="button" class="button" id="finder-csv">Export results (CSV)</button>
          <button type="button" class="button" id="finder-basket">Add results to list</button>
        </div>
        <div data-finder-results>${loadingHTML("Loading gene facets…")}</div>
      </div>
    </article>`;
}

async function initAdvancedFinder() {
  if (!FACETS) {
    try { FACETS = await (await fetch("/assets/gene_facets.json")).json(); }
    catch { FACETS = {}; }
  }
  for (let i = 0; i < 30 && !geneIndex.length; i++) await new Promise((r) => setTimeout(r, 100));
  const onFilter = () => { finderPage = 1; finderApply(); };   // any filter change → page 1
  ["finder-text", "finder-pheno", "finder-ortholog", "finder-disease", "finder-peak"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) { el.addEventListener("input", onFilter); el.addEventListener("change", onFilter); }
  });
  document.getElementById("finder-reset")?.addEventListener("click", () => {
    const t = document.getElementById("finder-text"); if (t) t.value = "";
    ["finder-pheno", "finder-ortholog", "finder-disease"].forEach((id) => { const e = document.getElementById(id); if (e) e.checked = false; });
    const pk = document.getElementById("finder-peak"); if (pk) pk.value = "";
    onFilter();
  });
  // Pagination (Prev/Next + jump-to-page) — delegated on the results container,
  // which re-renders its innerHTML but persists as an element.
  const results = document.querySelector("[data-finder-results]");
  const jump = () => { finderApply(); scrollToY((toolsShell?.offsetTop || 0) - 60); };
  results?.addEventListener("click", (e) => {
    const nav = e.target.closest("[data-finder-page]");
    if (!nav) return;
    finderPage += nav.dataset.finderPage === "next" ? 1 : -1;
    jump();
  });
  results?.addEventListener("change", (e) => {
    if (!e.target.closest("[data-finder-page-input]")) return;
    const v = parseInt(e.target.value, 10);
    if (Number.isFinite(v)) { finderPage = v; jump(); }
  });
  document.getElementById("finder-csv")?.addEventListener("click", finderExportCSV);
  document.getElementById("finder-basket")?.addEventListener("click", finderAddAll);
  finderApply();
}

function finderFilter() {
  const text = (document.getElementById("finder-text")?.value || "").trim().toLowerCase();
  const needPheno = document.getElementById("finder-pheno")?.checked;
  const needOrth = document.getElementById("finder-ortholog")?.checked;
  const needDis = document.getElementById("finder-disease")?.checked;
  const peakVal = document.getElementById("finder-peak")?.value || "";
  const peakNum = peakVal !== "" && peakVal !== "exp" ? parseInt(peakVal, 10) : null;
  const out = [];
  for (const g of geneIndex) {
    if (text && !(g.symbol.toLowerCase().includes(text) || (g.name || "").toLowerCase().includes(text))) continue;
    const f = FACETS[g.id];
    const p = f ? f[0] : 0, o = f ? f[1] : 0, d = f ? f[2] : 0, x = f ? f[3] : -1;
    if (needPheno && !p) continue;
    if (needOrth && !o) continue;
    if (needDis && !d) continue;
    if (peakVal === "exp" && x < 0) continue;
    if (peakNum !== null && x !== peakNum) continue;
    out.push({ g, p, o, d, x });
  }
  return out;
}

function finderApply() {
  const el = document.querySelector("[data-finder-results]");
  if (!el) return;
  if (!geneIndex.length) { el.innerHTML = `<p class="notice muted">Loading gene catalog…</p>`; return; }
  finderResults = finderFilter();
  const n = finderResults.length;
  if (!n) { el.innerHTML = `<p class="notice">No genes match these filters.</p>`; return; }
  const totalPages = Math.max(1, Math.ceil(n / FINDER_PAGE));
  if (finderPage > totalPages) finderPage = totalPages;
  if (finderPage < 1) finderPage = 1;
  const start = (finderPage - 1) * FINDER_PAGE;
  const shown = finderResults.slice(start, start + FINDER_PAGE);
  const pager = paginationHTML(finderPage, totalPages, "finder");
  el.innerHTML = `
    <p class="finder-count">${n.toLocaleString()} gene${n === 1 ? "" : "s"} match${n === 1 ? "es" : ""}.</p>
    <div style="overflow-x:auto"><table class="finder-table">
      <thead><tr><th>Gene</th><th>Name</th><th>Known for</th><th>Expression peak</th><th aria-label="Add"></th></tr></thead>
      <tbody>
        ${shown.map(({ g, p, o, d, x }) => {
          const chips = [
            p ? '<span class="fchip">phenotype</span>' : "",
            d ? '<span class="fchip fchip-dis">disease</span>' : (o ? '<span class="fchip">ortholog</span>' : ""),
          ].join("");
          return `<tr>
            <td><a class="text-link" href="/gene/${encodeURIComponent(g.symbol)}">${escapeHtml(g.symbol)}</a></td>
            <td>${escapeHtml(g.name || "")}</td>
            <td>${chips || '<span class="muted">—</span>'}</td>
            <td>${x >= 0 ? escapeHtml(FINDER_STAGES[x]) : '<span class="muted">—</span>'}</td>
            <td><button type="button" class="basket-add" title="Add ${escapeHtml(g.symbol)} to gene list" aria-label="Add ${escapeHtml(g.symbol)} to gene list" data-basket-add data-ddb="${escapeHtml(g.id)}" data-symbol="${escapeHtml(g.symbol)}" data-name="${escapeHtml(g.name || "")}" data-ncbi="${escapeHtml(g.ncbiGene || "")}">＋</button></td>
          </tr>`;
        }).join("")}
      </tbody>
    </table></div>
    ${pager}`;
}

function finderExportCSV() {
  if (!finderResults.length) return;
  const esc = (s) => `"${String(s || "").replace(/"/g, '""')}"`;
  const rows = finderResults.map(({ g, p, o, d, x }) =>
    [g.symbol, g.id, g.name, p ? "yes" : "", o ? "yes" : "", d ? "yes" : "", x >= 0 ? FINDER_STAGES[x] : ""].map(esc).join(","));
  basketDownload("symbol,ddb_g,name,phenotype,human_ortholog,disease,expression_peak\n" + rows.join("\n") + "\n", "dicty-gene-finder.csv", "text/csv");
}

function finderAddAll() {
  if (!finderResults.length) return;
  const cap = 200;
  if (finderResults.length > cap && !confirm(`Add the first ${cap} of ${finderResults.length} matching genes to your list?`)) return;
  finderResults.slice(0, cap).forEach(({ g }) => basketAdd({ ddb: g.id, symbol: g.symbol, name: g.name, ncbiGene: g.ncbiGene }));
}

function initialHydrate() {
  renderRecentGenes();
  registerSpatialTool();
  hydrateFromRoute();
  initHeroVideo();
  renderMeetingBanner();
  loadNews();
  loadRecentPapers();
  loadAiAvailability();
  cmdkInit();
  hovercardInit();
  basketInit();
  // From here on, in-app navigation scrolls smoothly.
  appReady = true;
  // After first paint, quietly pull in the technique protocol bodies and
  // re-index them so full-text protocol search ("HL5") works. Non-blocking;
  // until it finishes, techniques are still findable by title/category.
  // Build the site search index off the critical path. Cmd-K search reads
  // SITE_PAGES, which is empty (and degrades gracefully) until this runs; the
  // second build folds in technique protocol bodies once they load.
  const whenIdle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
  whenIdle(() => { buildSiteIndex(); ensureTechniqueContent().then(() => buildSiteIndex()); });
}
if (document.readyState === "complete") {
  initialHydrate();
} else {
  // Wait for first load so section offsets are final before we scroll to one.
  window.addEventListener("load", initialHydrate, { once: true });
}
