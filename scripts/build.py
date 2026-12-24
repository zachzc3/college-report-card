"""Build data/colleges.json from the federal files in raw/ (see README for links).

python scripts/build.py            build the site data
python scripts/build.py --check    grade every school on 2018 data only, then see who closed
"""
import io, json, math, re, statistics, subprocess, sys, zipfile
from pathlib import Path
import polars as pl

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw"
sys.stdout.reconfigure(encoding="utf8")

FIPS = {1:"AL",2:"AK",4:"AZ",5:"AR",6:"CA",8:"CO",9:"CT",10:"DE",11:"DC",12:"FL",13:"GA",15:"HI",16:"ID",17:"IL",18:"IN",19:"IA",
20:"KS",21:"KY",22:"LA",23:"ME",24:"MD",25:"MA",26:"MI",27:"MN",28:"MS",29:"MO",30:"MT",31:"NE",32:"NV",33:"NH",34:"NJ",35:"NM",
36:"NY",37:"NC",38:"ND",39:"OH",40:"OK",41:"OR",42:"PA",44:"RI",45:"SC",46:"SD",47:"TN",48:"TX",49:"UT",50:"VT",51:"VA",53:"WA",
54:"WV",55:"WI",56:"WY"}
NAMES = {"Alabama":"AL","Alaska":"AK","Arizona":"AZ","Arkansas":"AR","California":"CA","Colorado":"CO","Connecticut":"CT","Delaware":"DE",
"District of Columbia":"DC","Florida":"FL","Georgia":"GA","Hawai'i":"HI","Idaho":"ID","Illinois":"IL","Indiana":"IN","Iowa":"IA","Kansas":"KS",
"Kentucky":"KY","Louisiana":"LA","Maine":"ME","Maryland":"MD","Massachusetts":"MA","Michigan":"MI","Minnesota":"MN","Mississippi":"MS",
"Missouri":"MO","Montana":"MT","Nebraska":"NE","Nevada":"NV","New Hampshire":"NH","New Jersey":"NJ","New Mexico":"NM","New York":"NY",
"North Carolina":"NC","North Dakota":"ND","Ohio":"OH","Oklahoma":"OK","Oregon":"OR","Pennsylvania":"PA","Rhode Island":"RI",
"South Carolina":"SC","South Dakota":"SD","Tennessee":"TN","Texas":"TX","Utah":"UT","Vermont":"VT","Virginia":"VA","Washington":"WA",
"West Virginia":"WV","Wisconsin":"WI","Wyoming":"WY"}
REGION = {s: r for r, ss in {"Northeast": "CT ME MA NH RI VT NJ NY PA", "Midwest": "IL IN MI OH WI IA KS MN MO NE ND SD",
          "South": "DE DC FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX", "West": "AZ CO ID MT NV NM UT WY AK CA HI OR WA"}.items() for s in ss.split()}


def load(name, cols=None):
    """One IPEDS zip as {unitid: {col: value}} rows; prefers the revised (_rv) file."""
    with zipfile.ZipFile(RAW / f"{name}.zip") as z:
        csvs = [n for n in z.namelist() if n.lower().endswith(".csv")]
        pick = next((n for n in csvs if "_rv" in n.lower()), csvs[0])
        df = pl.read_csv(io.BytesIO(z.read(pick)), encoding="utf8-lossy", infer_schema_length=0)
    df = df.rename({c: c.strip().lstrip("\ufeff").strip('"') for c in df.columns})
    if cols:
        df = df.select([c for c in ["UNITID"] + cols if c in df.columns])
    return df.with_columns(pl.all().str.strip_chars())


def table(name, cols):
    return {r["UNITID"]: r for r in load(name, cols).to_dicts()}


def num(row, col, neg=False):
    """A number, or None when missing. IPEDS uses blanks, '.', and -1/-2 codes."""
    v = (row or {}).get(col)
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return v if neg or v >= 0 else None


def div(a, b):
    return a / b if a is not None and b else None


def change(new, old, floor=1):
    return new / old - 1 if new is not None and old and old >= floor else None


def scale(x, pts):
    """Straight lines between (value, score) points."""
    if x is None:
        return None
    if x <= pts[0][0]:
        return pts[0][1]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return pts[-1][1]


def blend(parts, need=0.5):
    """Weighted average of what is known; None if under `need` of the weight is known."""
    known = [(s, w) for s, w in parts if s is not None]
    total = sum(w for _, w in parts)
    if sum(w for _, w in known) < need * total:
        return None
    return sum(s * w for s, w in known) / sum(w for _, w in known)


# ---------- the grading rules ----------
def money_parts(d):
    e = d.get("endowPer")
    return {
        "endow": scale(math.log10(max(e, 100)) if e is not None else None, [(3, 0), (4, 30), (4.7, 60), (5.3, 85), (5.7, 100)]),
        "margin": scale(d.get("margin"), [(-.12, 0), (0, 45), (.05, 70), (.15, 100)]),
        "tuition": scale(d.get("tuitionDep"), [(.2, 100), (.5, 60), (.9, 0)]),
    }


def demand_parts(d):
    return {
        "trend": scale(d.get("ugChange"), [(-.35, 0), (0, 60), (.2, 100)]),
        "apps": scale(d.get("appsChange"), [(-.35, 0), (0, 45), (.6, 100)]),
        "admit": scale(d.get("admit"), [(.1, 100), (.4, 75), (.7, 45), (1, 15)]),
    }


def grade(d):
    m, q = money_parts(d), demand_parts(d)
    money = blend([(m["endow"], 45), (m["margin"], 30), (m["tuition"], 25)])
    demand = blend([(q["trend"], 45), (q["apps"], 20), (q["admit"], 35)], .4)
    supply = scale(d.get("outlook"), [(-.2, 0), (0, 70), (.08, 100)])
    fte = d.get("fte")
    size = scale(math.log10(fte) if fte else None, [(2.6, 0), (3, 30), (3.5, 60), (4, 88), (4.4, 100)])
    return money, demand, supply, size, blend([(money, 40), (demand, 30), (supply, 10), (size, 20)], .55)


def majors():
    """Bachelor's pay five years out by major: ({cip: [name, national pay]}, {unitid: {rows, of, hidden, payVs, enough}})."""
    cols = ["UNITID", "MAIN", "CIPCODE", "CIPDESC", "CREDLEV", "IPEDSCOUNT1", "IPEDSCOUNT2", "EARN_COUNT_WNE_5YR", "EARN_MDN_5YR", "EARN_MDN_5YR_NAT"]
    with zipfile.ZipFile(RAW / "Most-Recent-Cohorts-Field-of-Study_10152026.zip") as z:
        df = pl.read_csv(io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith(".csv")))), infer_schema_length=0, columns=cols, encoding="utf8-lossy")
    names, schools = {}, {}
    # Branch campuses (MAIN 0) repeat the main campus's pay, so they are left out.
    for r in df.filter((pl.col("CREDLEV") == "3") & (pl.col("MAIN") == "1")).to_dicts():
        s = schools.setdefault(r["UNITID"], dict(rows=[], of=0, deg=0, known=0, people=0, ratio=0))
        deg = (num(r, "IPEDSCOUNT1") or 0) + (num(r, "IPEDSCOUNT2") or 0)  # degrees in the two latest years
        s["deg"] += deg
        s["of"] += deg > 0
        pay, nat, n = num(r, "EARN_MDN_5YR"), num(r, "EARN_MDN_5YR_NAT"), num(r, "EARN_COUNT_WNE_5YR")
        if pay and nat and n:
            names[r["CIPCODE"]] = [re.sub(r"^Registered Nursing,.*", "Registered Nursing", r["CIPDESC"].strip().rstrip(".")), int(nat)]
            s["rows"].append((deg, r["CIPCODE"], int(pay)))
            s["known"] += deg
            s["people"] += n
            s["ratio"] += n * pay / nat
    for s in schools.values():
        s["rows"].sort(key=lambda x: (-x[0], x[1]))
        s["payVs"] = div(s["ratio"], s["people"])  # 1.2 = 20% more than the same majors nationally, weighted by graduates
        cov = div(s["known"], s["deg"]) or 0
        s["enough"] = s["people"] >= 50 and (cov >= .6 or cov >= 1 / 3 and len(s["rows"]) >= 3)
    return names, schools


def pay_score(d):
    """Half overall pay, half pay against the same majors nationally. Overall pay alone where too few majors are reported."""
    raw = scale(d.get("earn5"), [(35000, 0), (55000, 40), (75000, 75), (100000, 90), (150000, 100)])
    # These points were set so the two halves are spread out about the same way.
    same = scale(d.get("payVs"), [(.62, 0), (.9, 40), (1.11, 75), (1.41, 90), (1.7, 100)])
    return blend([(raw, 50), (same, 50)])


def academics(d):
    # Ceilings sit near the very best values, so the top schools don't all tie at 100.
    if d.get("grad") is None and d.get("earn5") is None:
        return None  # no results to judge, only who applies
    sat = scale(d.get("sat"), [(900, 10), (1100, 35), (1300, 65), (1450, 88), (1570, 100)])
    adm = scale(d.get("admit"), [(.03, 100), (.2, 88), (.5, 55), (.8, 30), (1, 15)])
    entry = blend([(sat, 60), (adm, 40)], .4)
    return blend([
        (scale(d.get("grad"), [(.2, 0), (.5, 35), (.7, 62), (.85, 84), (.98, 100)]), 20),
        (entry, 35),
        (scale(d.get("yield"), [(.08, 0), (.2, 40), (.4, 75), (.85, 100)]), 10),
        (scale(d.get("retention"), [(.5, 0), (.75, 40), (.9, 75), (.99, 100)]), 10),
        (pay_score(d), 25),  # 5 years after graduating
    ], .54)  # a college with only graduation, return and pay numbers (55) still counts


def big_sports(d):
    """Men's football and men's basketball only, by the money they bring in and (football) the crowds."""
    fb = blend([(scale(d.get("fbRev"), [(15e6, 0), (50e6, 50), (100e6, 85), (150e6, 100)]), 50),
                (scale(d.get("crowd"), [(15e3, 0), (35e3, 40), (60e3, 75), (90e3, 100)]), 50)], .5) or 0
    bb = scale(d.get("bbRev") or 0, [(5e6, 0), (15e6, 55), (25e6, 80), (40e6, 100)])
    return .85 * max(fb, bb) + .15 * min(fb, bb)


def campus(d):
    """A school's best two of three tests, plus signs that applicants want it. One strength alone is not enough."""
    tests = [big_sports(d), scale(d.get("greek"), [(0, 0), (.08, 30), (.2, 75), (.35, 100)]), scale(d.get("dorm"), [(0, 0), (.2, 40), (.4, 75), (.7, 100)])]
    best = sorted((t for t in tests if t is not None), reverse=True)[:2]
    return blend([
        (sum(best) / 2 if len(best) == 2 else None, 65),
        (scale(d.get("beyond"), [(0, 0), (.1, 30), (.3, 70), (.6, 100)]), 12),  # freshmen from outside its region
        (scale(d.get("appsYoy"), [(-.05, 0), (0, 35), (.05, 70), (.1, 100)]), 12),
        (scale(math.log10(d["apps"]) if d.get("apps") else None, [(3.3, 0), (4, 40), (4.5, 75), (4.8, 100)]), 11),
    ], .65)


# ---------- inputs ----------
def wiche():
    """High school graduates by state, class of 2025 / 2030 / 2035 / 2041 (percentages worked out here)."""
    import shutil
    if shutil.which("pdftotext"):
        txt = subprocess.run(["pdftotext", "-layout", str(RAW / "wiche.pdf"), "-"], capture_output=True).stdout.decode("utf8", "replace")
    else:
        import pymupdf
        txt = "\n".join(p.get_text("text", sort=True) for p in pymupdf.open(RAW / "wiche.pdf"))
    txt = txt.replace("\u2019", "'").replace("\u25b2", " ").replace("\u25bc", " ")
    out = {}
    for line in txt.splitlines():
        m = re.match(r"\s*([A-Z][A-Za-z' ]+?)\s{2,}([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)(\s|$)", line)
        if m and m[1] in NAMES and NAMES[m[1]] not in out:
            out[NAMES[m[1]]] = [int(m[i].replace(",", "")) for i in range(2, 7)]
    assert len(out) == 51, sorted(set(NAMES.values()) - set(out))
    return out


def home_states(name):
    out = {}
    for r in load(name, ["EFCSTATE", "EFRES01"]).to_dicts():
        n = num(r, "EFRES01")
        if n:
            out.setdefault(r["UNITID"], {})[int(r["EFCSTATE"])] = int(n)
    return out


def outlook(homes, hs, st, a=1, b=3):
    """Change in high school graduates in the states a school's freshmen come from, weighted by where they come from."""
    us = {FIPS[k]: v for k, v in (homes or {}).items() if k in FIPS}
    if sum(us.values()) < 10:
        us = {st: 1}
    return sum(n * (hs[s][b] / hs[s][a] - 1) for s, n in us.items()) / sum(us.values())


def enrollment(name):
    out = {}
    for r in load(name, ["EFALEVEL", "EFTOTLT", "EFNRALT", "EFHISPT", "EFAIANT", "EFASIAT", "EFBKAAT", "EFNHPIT", "EFWHITT", "EF2MORT", "EFUNKNT"]).to_dicts():
        out.setdefault(r["UNITID"], {})[r["EFALEVEL"]] = r
    return out


def level(ef, u, lev, col="EFTOTLT"):
    return num(ef.get(u, {}).get(lev), col)


def finance(pub, priv):
    """{unitid: (endowment, revenue, expenses, net tuition, aux revenue, investment return, long-term debt)}"""
    out = {}
    for u, r in table(pub, ["F1H02", "F1D01", "F1D02", "F1B25", "F1C191", "F1B01", "F1B05", "F1B17", "F1A10"]).items():
        rev = num(r, "F1D01", True)
        if rev is None:
            rev = num(r, "F1B25", True)
        exp = num(r, "F1D02")
        if exp is None:
            exp = num(r, "F1C191")
        out[u] = (num(r, "F1H02"), rev, exp, num(r, "F1B01"), num(r, "F1B05"), num(r, "F1B17", True), num(r, "F1A10"))
    for u, r in table(priv, ["F2H02", "F2B01", "F2B02", "F2D16", "F2E131", "F2D01", "F2D12", "F2D10", "F2A03A"]).items():
        rev = num(r, "F2B01", True)
        if rev is None:
            rev = num(r, "F2D16", True)
        exp = num(r, "F2B02")
        if exp is None:
            exp = num(r, "F2E131")
        out[u] = (num(r, "F2H02"), rev, exp, num(r, "F2D01"), num(r, "F2D12"), num(r, "F2D10", True), num(r, "F2A03A"))
    return out


def add_money(d, years, u, fte):
    f = years[0].get(u)
    if not f or not fte:
        return
    d["endow"] = f[0]
    d["endowPer"] = div(f[0], fte)
    rows = [y[u] for y in years if u in y and y[u][1] is not None and y[u][2]]
    if rows:
        rev, exp = sum(r[1] for r in rows), sum(r[2] for r in rows)
        d["margin"] = (rev - exp) / rev if rev > 0 else -1
        # Normalized operating revenue removes volatile market returns and credits a steady 4.5% endowment draw.
        op_revs = [(r[1] - r[5]) + 0.045 * (r[0] or 0) if r[5] is not None else r[1] for r in rows]
        op_rev_sum = sum(op_revs)
        if op_rev_sum > 0:
            d["opMargin"] = (op_rev_sum - exp) / op_rev_sum
    if f[1] is not None and f[2]:
        op_rev = (f[1] - f[5]) + 0.045 * (f[0] or 0) if f[5] is not None else f[1]
        if op_rev > 0:
            d["opRev"] = op_rev
            d["opExp"] = f[2]
            if f[3] is not None:
                d["tuitRev"] = f[3]
            if f[4] is not None:
                d["auxRev"] = f[4]
            if f[6] is not None:
                d["ltDebt"] = f[6]
                d["debtRatio"] = div(f[6], op_rev)
    d["tuitionDep"] = div(f[3], f[2])


def absorbed(ef):
    """{unitid: [older IDs merged into it since 2018]}, from the NEWID column of each year's directory. A campus still reporting its own students in 2024 is left out."""
    to = {"260901": "489779"}  # Purdue Global's main online campus changed ID without a NEWID
    for y in range(2018, 2025):
        for u, r in table(f"HD{y}", ["NEWID"]).items():
            if (r["NEWID"] or "-2") not in ("-1", "-2", u):
                to[u] = r["NEWID"]
    out = {}
    for u in to:
        t, seen = to[u], {u}
        while t in to and t not in seen:
            seen.add(t)
            t = to[t]
        if t != u and not level(ef, u, "2"):
            out.setdefault(t, []).append(u)
    return out


SPLIT = "151111"
SHIFT = {SPLIT: "Indiana University–Purdue University Indianapolis split in two in 2024, so 2018 can’t be compared fairly.",
         "243780": "In 2024 Purdue took over part of the split Indianapolis campus, which adds to its growth here."}
CPI = 314.175 / 251.989  # consumer prices, June 2018 to June 2024 (BLS CUUR0000SA0)
TREND = {"ug": 40, "apps": 20, "yield": 20, "tuit": 20}
RISING, FALLING = 65, 35


def trends(out):
    """Rising or falling since 2018: each change is ranked among all colleges (0 to 100), then averaged. Never graded."""
    import bisect
    moves = {}
    for s in out:
        w = s["was"] or {}
        moves[s["id"]] = {"ug": s["ugChange"], "apps": s["appsChange"], "yield": s["yield"] - w["yield"] if s["yield"] is not None and w.get("yield") is not None else None,
                          "tuit": change(s["tuitNow"], w.get("tuit"), 1e6)}
    ranks = {k: sorted(m[k] for m in moves.values() if m[k] is not None) for k in TREND}
    for s in out:
        m = moves[s["id"]]
        s.pop("tuitNow")
        if str(s["id"]) == SPLIT or m["ug"] is None or min(s["ug"], s["hist"][1]) < 300:
            continue
        pct = {k: 100 * (bisect.bisect_left(ranks[k], v) + bisect.bisect_right(ranks[k], v)) / 2 / len(ranks[k]) for k, v in m.items() if v is not None}
        v = blend([(pct.get(k), w) for k, w in TREND.items()], .6)
        if v is None:
            continue
        s["trend"] = round(v)
        if m["tuit"] is not None:
            s["tuitChange"] = m["tuit"]
        s["dir"] = 1 if s["trend"] >= RISING and m["ug"] > 0 else -1 if s["trend"] <= FALLING and m["ug"] < 0 else 0
    return moves


def eligible(h):
    return h["ICLEVEL"] == "1" and h["CONTROL"] in "12" and h["UGOFFER"] == "1" and h["DEGGRANT"] == "1" and h["STABBR"] in FIPS.values() and h["INSTCAT"] == "2"


HD = ["INSTNM", "IALIAS", "CITY", "STABBR", "WEBADDR", "ICLEVEL", "CONTROL", "UGOFFER", "DEGGRANT", "HBCU", "LONGITUD", "LATITUDE", "CLOSEDAT", "CYACTIVE", "NEWID", "INSTCAT"]


def check():
    """Backtest: the resilience score on 2018 data, against which schools are gone from the 2025 federal list."""
    hs = wiche()
    a, b = enrollment("EF2018A"), enrollment("EF2013A")
    fin, adm, homes = [finance("F1718_F1A", "F1718_F2")], table("ADM2018", ["APPLCN", "ADMSSN"]), home_states("EF2018C")
    then, now = table("HD2024", HD), table("HD2025", HD)
    names = json.loads((ROOT / "scripts" / "announced.json").read_text(encoding="utf8"))
    announced = {s["id"] for s in names}
    rows = []
    hd18 = then  # 2024 directory still lists schools that closed after 2023; earlier closures need the 2018 list
    if (RAW / "HD2018.zip").exists():
        hd18 = table("HD2018", HD)
    for u, h in hd18.items():
        ug = level(a, u, "2")
        if not eligible(h) or not ug or ug < 100 or not level(a, u, "4"):
            continue
        fte = (level(a, u, "21") or 0) + (level(a, u, "41") or 0) / 3
        d = {"fte": fte, "ugChange": change(ug, level(b, u, "2"), 50), "admit": div(num(adm.get(u), "ADMSSN"), num(adm.get(u), "APPLCN")),
             "outlook": outlook(homes.get(u), hs, h["STABBR"])}
        add_money(d, fin, u, fte)
        res = grade(d)[4]
        gone = u not in now or now[u]["CYACTIVE"] != "1" or u in announced
        if res is not None:
            rows.append((res, gone, h["INSTNM"], h["CONTROL"]))
    out = {}
    for lab, keep in (("private", "2"), ("public", "1")):
        rr = [r for r in rows if r[3] == keep]
        print(f"\n{lab}: {len(rr)} schools, {sum(r[1] for r in rr)} closed, merged or closing")
        out[lab] = []
        for lo, hi in ((0, 40), (40, 55), (55, 101)):
            g = [r for r in rr if lo <= r[0] < hi]
            n = sum(r[1] for r in g)
            out[lab].append([lo, hi, len(g), n])
            print(f"  score {lo}-{hi}: {n} of {len(g)} gone ({100 * n / max(1, len(g)):.0f}%)")
        w = sorted(r for r in rr if r[1])
        print("  highest-scoring that still closed or merged:", [(round(r[0]), r[2]) for r in w[-6:]])
    p = [r for r in rows if r[3] == "2"]
    g, k = [r[0] for r in p if r[1]], [r[0] for r in p if not r[1]]
    auc = sum((x < y) + .5 * (x == y) for x in g for y in k) / (len(g) * len(k))
    print(f"\nA closed private school scored below a surviving one {auc:.0%} of the time (50% = coin flip)")
    out["auc"] = round(auc, 3)
    (ROOT / "data" / "backtest.json").write_text(json.dumps(out))


def build():
    hs = wiche()
    hd, hd25 = table("HD2024", HD), table("HD2025", HD)
    ef, ef18, ef13, ef23 = (enrollment(f"EF{y}A") for y in (2024, 2018, 2013, 2023))
    homes = home_states("EF2024C")
    adm = table("ADM2024", ["APPLCN", "ADMSSN", "ENRLT", "SATVR50", "SATMT50"])
    years = {y: table(f"ADM{y}", ["APPLCN", "ADMSSN", "ENRLT"]) for y in range(2018, 2025)}
    fin18, merged = finance("F1718_F1A", "F1718_F2"), absorbed(ef)
    sports = json.loads((ROOT / "scripts" / "sports.json").read_text())
    newer = {s.pop("id"): s for s in json.loads((ROOT / "scripts" / "newer.json").read_text(encoding="utf8"))}
    greek = json.loads((ROOT / "scripts" / "greek.json").read_text())
    efd, drv = table("EF2024D", ["RET_PCF", "STUFACR"]), table("DRVEF2024", ["FTE", "PCUDEEXC"])
    gr = table("DRVGR2024", ["GBA6RTT", "PGBA6RT"])
    sfa = table("SFA2324", ["UPGRNTP", "UAGRNTP", "UFLOANP", "IGRNT_P", "IGRNT_A"])
    cost = table("COST1_2024", ["ROOMCAP", "TUITION2", "FEE2", "TUITION3", "FEE3"])
    cost2 = table("COST2_2024", ["NPIST2", "NPGRN2", "NPIS412", "NPIS452", "NPT412", "NPT452"])
    ic = table("IC2025", ["SPORT1", "CONFNO1", "ASSOC1", "ASSOC2"])
    ic24 = table("IC2024", ["SPORT1", "CONFNO1", "ASSOC1"])
    flags = table("FLAGS2024", ["PRCH_F", "IDX_F"])
    fin = [finance("F2324_F1A", "F2324_F2"), finance("F2223_F1A", "F2223_F2")]
    announced = {s["id"]: s for s in json.loads((ROOT / "scripts" / "announced.json").read_text(encoding="utf8"))}
    with zipfile.ZipFile(RAW / "Most-Recent-Cohorts-Institution_11022026.zip") as z:
        sc = pl.read_csv(io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith(".csv")))), infer_schema_length=0,
                         columns=["UNITID", "MD_EARN_WNE_P10", "GRAD_DEBT_MDN", "MD_EARN_WNE_5YR", "COUNT_WNE_5YR", "COUNT_NWNE_5YR"], encoding="utf8-lossy")
    sc = {r["UNITID"]: r for r in sc.to_dicts()}
    cips, field = majors()
    fte = {u: num(r, "FTE") or 0 for u, r in drv.items()}
    covered = dict(fte)  # students covered by each finance report: a main campus may report for its branches
    for u, r in flags.items():
        if r["PRCH_F"] == "2" and r["IDX_F"] in covered:
            covered[r["IDX_F"]] += fte.get(u, 0)

    NAME = {u: r["INSTNM"] for y in range(2018, 2025) for u, r in table(f"HD{y}", ["INSTNM"]).items()}
    out, races = [], ["EFWHITT", "EFHISPT", "EFBKAAT", "EFASIAT", "EF2MORT", "EFAIANT", "EFNHPIT", "EFNRALT", "EFUNKNT"]
    for u, h in hd.items():
        ug, first = level(ef, u, "2"), level(ef, u, "4")
        if not eligible(h) or not ug or ug < 100 or not first or first < 10:
            continue
        a, c, i, st = adm.get(u), cost.get(u), ic.get(u) or ic24.get(u) or {}, h["STABBR"]
        apps, admitted, enrolled = (num(a, k) for k in ("APPLCN", "ADMSSN", "ENRLT"))
        ho = homes.get(u, {})
        tot = sum(v for k, v in ho.items() if k in FIPS or k in (57, 60, 64, 66, 68, 69, 70, 72, 78, 90, 98))
        known = tot - ho.get(57, 0) - ho.get(98, 0)
        me = next(k for k, v in FIPS.items() if v == st)
        sat = [num(a, "SATVR50"), num(a, "SATMT50")]
        pc = lambda t, k: div(num(t.get(u), k), 100)
        olds = merged.get(u, [])
        group = [u] + olds

        def then(t, lev="2"):
            """Undergraduates that fall, counting campuses that have merged in since."""
            v = [level(t, x, lev) for x in group]
            return sum(x or 0 for x in v) or None

        def admits(y, col):
            """Same for admissions, adding up the campuses that reported any."""
            v = [x for x in (num(years[y].get(x), col) for x in group) if x is not None]
            return sum(v) if v else None

        a18, d18, e18 = (admits(2018, k) for k in ("APPLCN", "ADMSSN", "ENRLT"))
        d = dict(
            fte=fte.get(u) or None, ug=ug, total=level(ef, u, "1"), first=first,
            ugChange=change(ug, then(ef18), 50), apps=apps, appsChange=change(apps, a18, 50),
            admit=div(admitted, apps), sat=sum(sat) if None not in sat else None,
            grad=pc(gr, "GBA6RTT"), pellGrad=pc(gr, "PGBA6RT"), retention=pc(efd, "RET_PCF"), ratio=num(efd.get(u), "STUFACR"),
            earn=num(sc.get(u), "MD_EARN_WNE_P10"), debt=num(sc.get(u), "GRAD_DEBT_MDN"),
            dorm=min(1, (num(c, "ROOMCAP") or 0) / ug) if c else None,
            inState=div(ho.get(me, 0), known) if known >= 10 else None,
            foreign=div(ho.get(90, 0), known) if known >= 10 else None,
            intl=div(level(ef, u, "1", "EFNRALT"), level(ef, u, "1")),
            ugIntl=level(ef, u, "2", "EFNRALT") or 0,
            gradTot=level(ef, u, "12", "EFTOTLT") or 0,
            gradIntl=level(ef, u, "12", "EFNRALT") or 0,
            outlook=outlook(ho, hs, st), pell=pc(sfa, "UPGRNTP"), grant=pc(sfa, "UAGRNTP"), loans=pc(sfa, "UFLOANP"),
            instGrant=num(sfa.get(u), "IGRNT_A"), instGrantPct=pc(sfa, "IGRNT_P"),
            net=num(cost2.get(u), "NPGRN2" if h["CONTROL"] == "2" else "NPIST2"),
            netLow=num(cost2.get(u), "NPT412" if h["CONTROL"] == "2" else "NPIS412"),
            netHigh=num(cost2.get(u), "NPT452" if h["CONTROL"] == "2" else "NPIS452"),
        )
        d["appHist"] = [admits(y, "APPLCN") for y in years]
        d["appsYoy"] = (d["appHist"][6] / d["appHist"][3]) ** (1 / 3) - 1 if d["appHist"][6] and (d["appHist"][3] or 0) >= 50 else None  # 2021 to 2024
        us = {FIPS[k]: v for k, v in ho.items() if k in FIPS}
        d["beyond"] = 1 - sum(v for s, v in us.items() if REGION[s] == REGION[st]) / sum(us.values()) if sum(us.values()) >= 10 else None
        d["region"] = REGION[st]
        d["newer"] = newer.get(u)  # the college's own newer figures: shown, never graded
        sp, gk = sports.get(u, {}), [x for x in greek.get(u) or [] if x is not None]
        d["fbRev"], d["bbRev"], d["crowd"] = sp.get("fb") or None, sp.get("bb") or None, sp.get("crowd")
        d["greek"] = sum(gk) / len(gk) / 100 if gk else None
        w, x = num(sc.get(u), "COUNT_WNE_5YR"), num(sc.get(u), "COUNT_NWNE_5YR")
        d["earn5"], d["work"] = num(sc.get(u), "MD_EARN_WNE_5YR"), div(w, w + x) if w is not None and x is not None else None
        nofed = d["pell"] == 0 and d["loans"] == 0  # takes no federal student aid, so 0% says nothing about need
        if nofed:
            d["pell"] = d["loans"] = None
        d["yield"] = div(enrolled, admitted)
        for k, t in (("tuitIn", 2), ("tuitOut", 3)):
            v = num(c, f"TUITION{t}")
            d[k] = v + (num(c, f"FEE{t}") or 0) if v is not None else None
        branch = flags.get(u, {}).get("PRCH_F") == "2"
        m = field.get(u)
        if m and m["rows"] and not branch:
            d["majors"] = [[c, p] for _, c, p in m["rows"][:12]]  # biggest first
            d["majorsKnown"], d["majorsOf"] = len(m["rows"]), max(m["of"], len(m["rows"]))
            if m["enough"]:
                d["payVs"] = m["payVs"]
        online = (num(drv.get(u), "PCUDEEXC") or 0) >= 80  # share of undergraduates who only study online
        federal = h["INSTNM"].startswith("United States") and "Academy" in h["INSTNM"]  # paid for by Congress
        if not branch and not federal:
            add_money(d, fin, u, covered.get(u))
        # Codes 3 and 5 share part of their books with a parent. Without an endowment of their own, or with tuition
        # above total spending, what they report is only a slice, so it can't support a money grade.
        partial = not federal and flags.get(u, {}).get("PRCH_F") in ("3", "5") and (d.get("endow") is None or (d.get("tuitionDep") or 0) > 1)
        if partial:
            for k in ("margin", "opMargin", "opRev", "opExp", "tuitRev", "auxRev", "ltDebt", "debtRatio", "tuitionDep"):
                d.pop(k, None)
        own = not branch and not partial and not federal
        t18 = [fin18[x][3] for x in group if x in fin18 and fin18[x][3] is not None] if own else []
        d["tuitNow"] = fin[0][u][3] if own and u in fin[0] else None
        d["was"] = {k: v for k, v in (("apps", a18), ("admit", div(d18, a18)), ("yield", div(e18, d18)), ("tuit", round(sum(t18) * CPI) if t18 else None)) if v is not None}
        d["joined"] = [NAME.get(x, x) for x in olds if (level(ef18, x, "2") or 0) >= 100]
        d["shift"] = SHIFT.get(u)
        money, demand, supply, size, res = grade(d)
        # A campus without full books of its own can't be given an honest overall grade.
        if branch or partial:
            res = None
        new = hd25.get(u)
        gone = announced.get(u)
        if not gone and (new is None or new["CYACTIVE"] != "1"):
            gone = {"note": "No longer listed as an active school in the federal directory for 2025-26 (closed, merged or changed its ID)."}
        out.append(dict(
            id=int(u), name=h["INSTNM"], alias=[x.strip() for x in re.split(r"[|;,]", h["IALIAS"] or "") if x.strip() and len(x) < 40][:4],
            city=h["CITY"], st=st, pub=int(h["CONTROL"] == "1"), hbcu=int(h["HBCU"] == "1"),
            lat=round(float(h["LATITUDE"]), 3), lon=round(float(h["LONGITUD"]), 3), web=re.sub(r"^https?://|/$", "", h["WEBADDR"] or ""),
            branch=int(branch), partial=int(partial), federal=int(federal), online=int(online), nofed=int(nofed), gone=gone and {k: v for k, v in gone.items() if k in ("note", "url")},
            hist=[then(x) for x in (ef13, ef18, ef23, ef)],
            race=[int(level(ef, u, "2", k) or 0) for k in races],
            homes=sorted(([FIPS[k], v] for k, v in ho.items() if k in FIPS), key=lambda x: -x[1]),
            homeKnown=known, **d, S=dict(academics=academics(d) if ug >= 300 else None, campus=campus(d) if ug >= 300 and not online else None, money=money, demand=demand, supply=supply, size=size, overall=res)))

    # Letter grades are on a curve: each subject is ranked among all graded schools.
    cuts = [(.97, "A+"), (.90, "A"), (.85, "A-"), (.77, "B+"), (.67, "B"), (.58, "B-"), (.48, "C+"), (.36, "C"), (.26, "C-"), (.18, "D+"), (.10, "D"), (.05, "D-"), (-1, "F")]
    for k in out[0]["S"]:
        vals = sorted(s["S"][k] for s in out if s["S"][k] is not None)
        import bisect
        for s in out:
            v = s["S"][k]
            if v is not None:
                p = (bisect.bisect_left(vals, v) + bisect.bisect_right(vals, v)) / 2 / len(vals)
                s.setdefault("G", {})[k] = next(g for c, g in cuts if p >= c)
    moves = trends(out)
    for s in out:
        for k in ("admit", "yield"):
            if k in s["was"]:
                s["was"][k] = round(s["was"][k], 4)
        s["cat"] = category(s)
        s["S"] = {k: None if v is None else round(v) for k, v in s["S"].items()}
        for k, v in list(s.items()):
            if isinstance(v, float) and k not in ("lat", "lon"):
                s[k] = round(v, 4) if abs(v) < 20 else round(v)
            if s[k] is None or s[k] == [] or s[k] == {}:
                del s[k]
    out.sort(key=lambda s: s["name"])
    (ROOT / "data" / "colleges.json").write_text(json.dumps({"hs": hs, "typical": {k: round(statistics.median(m[k] for m in moves.values() if m[k] is not None), 4) for k in TREND}, "majors": {c: cips[c] for c in sorted({m[0] for s in out for m in s.get("majors", [])})}, "schools": out}, separators=(",", ":"), ensure_ascii=False), encoding="utf8")
    report(out)


ELITE_ACAD, ELITE_CAMPUS, SAFE, WATCH = 78, 78, 55, 40
BIG_SPORTS, GREEK_BAR = 50, .25  # without big-time sports, elite student life needs this share in Greek life


def category(s):
    S = s["S"]
    if s["gone"]:
        return "closing"
    r = S["overall"]
    if r is None:
        return "ungraded"
    r = round(r)
    # Elite needs a known test score or admit rate and grad rate, and enough students for the numbers to be steady
    full = s["grad"] is not None and s["admit"] is not None
    a = full and s["ug"] >= 300 and round(S["academics"] or 0) >= ELITE_ACAD
    c = full and s["ug"] >= 1000 and round(S["campus"] or 0) >= ELITE_CAMPUS and (big_sports(s) >= BIG_SPORTS or (s["greek"] or 0) >= GREEK_BAR)
    if r >= SAFE and (a or c):
        return "both" if a and c else "academics" if a else "campus"
    return "solid" if r >= SAFE else "watch" if r >= WATCH else "trouble"


def report(out):
    from collections import Counter
    print(len(out), "schools;", Counter(s["cat"] for s in out))
    for c in ("both", "academics", "campus", "solid", "watch", "trouble", "closing", "ungraded"):
        g = sorted((s for s in out if s["cat"] == c), key=lambda s: -(s["ug"]))
        print(f"\n{c} ({len(g)}):", "; ".join(f"{s['name']} {s['S']['academics']}/{s['S']['campus']}/{s['S']['overall']}" for s in g[:45]))
    print("\nelite score, shaky resilience:", [(s["name"], s["S"]) for s in out if s["cat"] in ("watch", "trouble") and max(s["S"]["academics"] or 0, s["S"]["campus"] or 0) >= 75])
    print("\nmissing:", {k: sum(k not in s for s in out) for k in ("endow", "apps", "grad", "retention", "earn", "dorm", "inState", "pell", "net", "sat", "ugChange", "margin")})


if __name__ == "__main__":
    check() if "--check" in sys.argv else build()
