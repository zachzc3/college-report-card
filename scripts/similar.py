"""Write data/similar.json: the eight most similar colleges to each one. Run build.py first. Needs openpyxl.

What a college is like, not how it is doing: endowment, enrollment change and every other outlook number are left out on
purpose, so the outlooks of similar colleges can be compared fairly. Weights are judgment calls; keep the Grading page in step.

python scripts/similar.py 152080 198419    print matches for these colleges instead of writing the file
"""
import io, json, math, re, statistics, sys, zipfile
from heapq import heappush, heapreplace
import openpyxl
import polars as pl
from build import RAW, ROOT, load, num, table

# How much each measure counts
W = {"admit": 11, "sat": 11, "grad": 8, "size": 12, "gradShare": 4, "pub": 8, "faith": 5, "majors": 12, "sports": 7, "dorm": 5, "miles": 9, "reach": 5, "price": 3}  # adds up to 100
SPECIAL = 1.0  # added to the gap when only one is an HBCU, a women's college, mostly online or a specialist (seminary, art, nursing...) college
CAP = 3.0
KEEP = 8
LEVELS = (.65, .95)  # strong up to, good up to; anything further is loose


def faiths():
    """{unitid: (family, name)} from IC2024's religious affiliation."""
    z = zipfile.ZipFile(RAW / "IC2025_Dict.zip")
    wb = openpyxl.load_workbook(io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith(".xlsx")))), read_only=True)
    codes = {}
    for ws in wb:
        for r in ws.iter_rows(values_only=True):
            r = [str(c).strip() if c is not None else "" for c in r]
            if "RELAFFIL" in r[:3]:
                i = r.index("RELAFFIL")
                for a, b in zip(r[i:], r[i + 1:]):
                    if re.fullmatch(r"-?\d+", a) and re.search("[A-Za-z]{3}", b) and not re.fullmatch(r"[A-Z0-9]+", b):
                        codes[a] = b
    out = {}
    for u, r in table("IC2024", ["RELAFFIL"]).items():
        n = codes.get(r["RELAFFIL"])
        if n and int(r["RELAFFIL"]) > 0:
            fam = ("Catholic" if "Catholic" in n else "Jewish" if "Jewish" in n else "Latter-day Saints" if "Latter" in n
                   else "Orthodox" if "Orthodox" in n else "Protestant")
            out[u] = (fam, n)
    return out


def fields():
    """{unitid: {two-digit field: share of recent bachelor's degrees}}"""
    with zipfile.ZipFile(RAW / "Most-Recent-Cohorts-Field-of-Study_10152026.zip") as z:
        df = pl.read_csv(io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith(".csv")))), infer_schema_length=0,
                         columns=["UNITID", "CIPCODE", "CREDLEV", "IPEDSCOUNT1", "IPEDSCOUNT2"], encoding="utf8-lossy")
    out = {}
    for r in df.filter(pl.col("CREDLEV") == "3").to_dicts():
        n = (num(r, "IPEDSCOUNT1") or 0) + (num(r, "IPEDSCOUNT2") or 0)
        if n:
            d = out.setdefault(r["UNITID"], {})
            f = r["CIPCODE"].zfill(4)[:2]
            d[f] = d.get(f, 0) + n
    return {u: {f: n / sum(d.values()) for f, n in d.items()} for u, d in out.items() if sum(d.values()) >= 20}


def women():
    out = {}
    for r in load("EF2024A", ["EFALEVEL", "EFTOTLT", "EFTOTLW"]).to_dicts():
        if r["EFALEVEL"] == "2":
            t, w = num(r, "EFTOTLT"), num(r, "EFTOTLW")
            out[r["UNITID"]] = w / t if t else None
    return out


def miles(a, b):
    r = math.pi / 180
    x = math.sin((b["lat"] - a["lat"]) * r / 2) ** 2 + math.cos(a["lat"] * r) * math.cos(b["lat"] * r) * math.sin((b["lon"] - a["lon"]) * r / 2) ** 2
    return 7918 * math.asin(math.sqrt(x))


logit = lambda p: math.log(min(max(p, .02), .98) / (1 - min(max(p, .02), .98)))


def features(schools):
    rel, fld, wom = faiths(), fields(), women()
    for s in schools:
        u = str(s["id"])
        big = math.log10(max((s.get("fbRev") or 0) + (s.get("bbRev") or 0), 1e6))
        s["x"] = {
            "admit": logit(s["admit"]) if s.get("admit") else None,
            "sat": s.get("sat"),
            "grad": s.get("grad"),
            "size": math.log(s["ug"]),
            "gradShare": s["gradTot"] / s["total"],
            "sports": big,
            "dorm": min(s["dorm"], 1) if s.get("dorm") is not None else None,
            "reach": 1 - s["inState"] if s.get("inState") is not None else None,
            "price": s.get("net"),
        }
        s["faith"], s["fields"] = rel.get(u), fld.get(u)
        top = max(s["fields"].items(), key=lambda x: x[1]) if s["fields"] else (None, 0)
        w = wom.get(u)
        # 50 is art, design and music
        s["tags"] = {t for t, on in {"HBCU": s["hbcu"], "women's college": w is not None and w >= .93 and s["ug"] >= 200 and top[1] < .6, "men's college": w is not None and w <= .07 and top[1] < .6,
                                     "mostly online": s["online"], "field " + str(top[0]): top[1] >= (.45 if top[0] == "50" else .6), "military academy": s["federal"]}.items() if on}
    sd = {k: statistics.pstdev([s["x"][k] for s in schools if s["x"][k] is not None]) for k in schools[0]["x"]}
    return sd


def gaps(a, b, sd):
    """Each measure's gap, 0 (same) to CAP. None when neither college reports it."""
    g = {}
    for k in sd:
        x, y = a["x"][k], b["x"][k]
        g[k] = None if x is None and y is None else 1.2 if x is None or y is None else min(abs(x - y) / sd[k], CAP)
    g["pub"] = 0 if a["pub"] == b["pub"] else 2
    fa, fb = a["faith"], b["faith"]
    g["faith"] = 0 if fa == fb else .5 if fa and fb and fa[0] == fb[0] else 1.4 if fa and fb else 1.6 if fa or fb else 0
    if a["fields"] and b["fields"]:
        overlap = sum(min(v, b["fields"].get(f, 0)) for f, v in a["fields"].items())
        g["majors"] = (1 - overlap) * 3.2
    else:
        g["majors"] = None if not a["fields"] and not b["fields"] else 1.5
    d = miles(a, b)
    g["miles"] = min(math.log2(1 + d / 100), CAP + .5) * .75
    return g, d


def distance(a, b, sd):
    g, d = gaps(a, b, sd)
    known = [(W[k], v) for k, v in g.items() if v is not None]
    q = math.sqrt(sum(w * v * v for w, v in known) / sum(w for w, _ in known))
    return q + SPECIAL * min(len(a["tags"] ^ b["tags"]), 1), g, d


def nearest(data, sd):
    """{id: [(distance, id)]}, closest first. Each pair is measured once."""
    heaps = {s["id"]: [] for s in data}
    for i, a in enumerate(data):
        for b in data[i + 1:]:
            q = distance(a, b, sd)[0]
            for x, y in ((a["id"], b["id"]), (b["id"], a["id"])):
                h = heaps[x]
                if len(h) < KEEP:
                    heappush(h, (-q, -y))
                elif (-q, -y) > h[0]:
                    heapreplace(h, (-q, -y))
    return {k: sorted((-q, -y) for q, y in h) for k, h in heaps.items()}


def why(a, b, sd, usual):
    """What makes two colleges alike (close on something that sets `a` apart) and where they differ most."""
    g, _ = gaps(a, b, sd)
    near = {"majors": .9, "miles": .8, "pub": 0, "faith": .5}
    alike = sorted(((W[k] * (usual[k] - v * v), k) for k, v in g.items() if v is not None and v <= near.get(k, .4) and (k != "faith" or a["faith"])), reverse=True)
    far = {"majors": 1.5, "miles": 1.6}
    differ = sorted(((W[k] * v * v, k) for k, v in g.items() if v and v >= far.get(k, .9) and not (k in a["x"] and None in (a["x"][k], b["x"][k]))), reverse=True)
    return [k for _, k in alike[:3]], [k for _, k in differ[:2]]


def main(want):
    data = json.loads((ROOT / "data" / "colleges.json").read_text(encoding="utf8"))["schools"]
    sd = features(data)
    by = {s["id"]: s for s in data}
    if want:
        found = {i: sorted((distance(by[i], b, sd)[0], b["id"]) for b in data if b["id"] != i)[:KEEP] for i in want}
    else:
        found = nearest(data, sd)
    sample, out = data[::12], {}
    for i, rows in found.items():
        a = by[i]
        gs = [gaps(a, b, sd)[0] for b in sample if b is not a]
        usual = {k: statistics.fmean([g[k] ** 2 for g in gs if g[k] is not None] or [0]) for k in W}
        out[i] = [[j, 1 if q <= LEVELS[0] else 2 if q <= LEVELS[1] else 3, *why(a, by[j], sd, usual)] for q, j in rows]
        if want:
            print(f"\n{a['name']} {a['tags'] or ''} {a['faith'] or ''}")
            for (q, j), o in zip(rows, out[i]):
                print(f"  {q:.2f} {by[j]['name'][:42]:42} {by[j]['st']} + {' '.join(o[2])} - {' '.join(o[3])}")
    if want:
        return
    faith = {s["id"]: s["faith"][0] for s in data if s["faith"]}
    (ROOT / "data" / "similar.json").write_text(json.dumps({"faith": faith, "near": out}, separators=(",", ":")), encoding="utf8")
    print("wrote", len(out), "| levels", [sum(r[1] == n for v in out.values() for r in v) for n in (1, 2, 3)], "| best match only loose:", sum(v[0][1] == 3 for v in out.values()))


if __name__ == "__main__":
    main([int(x) for x in sys.argv[1:]])
