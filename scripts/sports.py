"""Write scripts/sports.json: men's football and basketball revenue, and average home football crowds.

Revenue: EADA 2024-25 (raw/EADA2425.zip). Crowds: the 2025 and 2026 seasons in the cfb-cross-era-sim repo beside this one."""
import collections, io, json, re, sys, zipfile
from pathlib import Path
import openpyxl
sys.stdout.reconfigure(encoding="utf8")
ROOT = Path(__file__).resolve().parent.parent
CFB = ROOT.parent / "cfb-cross-era-sim"
# Teams the name match gets wrong (several schools in one state)
FIX = {"Missouri State": "179566", "Florida International": "133951", "Sacramento State": "110617", "Army": "197036", "Air Force": "128328",
       "Navy": "164155", "James Madison": "232423", "SMU": "228246", "Georgia Tech": "139755", "Kennesaw State": "486840",
       "Delaware": "130943", "North Dakota State": "200332"}

z = zipfile.ZipFile(ROOT / "raw" / "EADA2425.zip")
it = openpyxl.load_workbook(io.BytesIO(z.read("schools.xlsx")), read_only=True).active.iter_rows(values_only=True)
ix = {c: k for k, c in enumerate(next(it))}
out, info = collections.defaultdict(dict), {}
for r in it:
    s = r[ix["Sports"]]
    if s in ("Football", "Basketball"):
        u = str(r[ix["unitid"]])
        out[u]["fb" if s == "Football" else "bb"] = int(r[ix["REV_MEN"]] or 0)
        info[u] = (r[ix["institution_name"]], r[ix["state_cd"]], str(r[ix["city_txt"]]).lower(), r[ix["classification_name"]])
for u in out:
    out[u]["div"] = info[u][3].strip()

H = json.loads((CFB / "history.json").read_text(encoding="utf8"))
loc = json.loads((CFB / "teamloc.json").read_text(encoding="utf8"))
crowds = collections.defaultdict(list)
for g in H["games"]:
    if g[0] in (2025, 2026) and g[10] and not g[6]:
        crowds[g[2]].append(g[10])
words = lambda s: set(re.findall("[a-z]+", s.lower().replace("&", ""))) - {"university", "of", "the", "at", "main", "campus", "college", "and"}
fbs = {u: c for u, c in info.items() if "FBS" in c[3]}
seen = {}
for t, a in crowds.items():
    n, l = H["teams"][t][0], loc.get(t, [0, 0, "", ""])
    u = FIX.get(n)
    if not u:
        k = words(n.replace("UCLA", "california los angeles").replace("USC", "southern california").replace("LSU", "louisiana"))
        u = max((len(k & words(c[0])) - .3 * len(words(c[0]) - k) + 1.5 * (c[2] == l[2].lower()), u) for u, c in fbs.items() if c[1] == l[3])[1]
    assert u not in seen, (n, seen.get(u))
    seen[u] = n
    out[u]["crowd"], out[u]["games"] = round(sum(a) / len(a)), len(a)
(ROOT / "scripts" / "sports.json").write_text(json.dumps(out, separators=(",", ":")))
print(len(out), "schools;", len(seen), "with football crowds;", [info[u][0] for u in FIX.values() if u in info])
