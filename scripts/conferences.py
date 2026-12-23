"""Write data/conferences.json: which colleges play in which conference (men's basketball membership).

Division I: ESPN's 2026-27 standings (cache/espn_mbb_2027.json).
Division II, Division III and NAIA: what each college told the government for 2025-26 (raw/IC2025.zip, names in raw/IC2025_Dict.zip).
Run build.py first. Needs openpyxl."""
import collections, csv, io, json, re, sys, zipfile
from pathlib import Path
import openpyxl
sys.stdout.reconfigure(encoding="utf8")
ROOT = Path(__file__).resolve().parent.parent
SITE = {str(s["id"]): s for s in json.loads((ROOT / "data" / "colleges.json").read_text(encoding="utf8"))["schools"]}
EADA = {u: d.get("div", "") for u, d in json.loads((ROOT / "scripts" / "sports.json").read_text()).items()}


def table(name):
    z = zipfile.ZipFile(ROOT / "raw" / f"{name}.zip")
    f = [n for n in z.namelist() if n.endswith(".csv")][-1]
    rows = csv.DictReader(io.TextIOWrapper(z.open(f), encoding="utf-8-sig", errors="replace"))
    return {r["UNITID"]: r for r in ({k.strip(): (v or "").strip() for k, v in r.items() if k} for r in rows)}


HD, IC = table("HD2025"), table("IC2025")

# ESPN names the word match gets wrong, by ESPN team name
FIX = {"UMBC": 163268, "UAlbany": 196060, "NJIT": 185828, "UTSA": 229027, "Saint Joseph's": 215770, "St. Bonaventure": 195164, "Boston College": 164924,
       "California": 110635, "Miami": 135726, "Virginia Tech": 233921, "NC State": 199193, "North Carolina": 199120, "Georgia Tech": 139755,
       "UConn": 129020, "Weber State": 230782, "Utah Tech": 230171, "Penn State": 214777, "Northwestern": 147767, "Nebraska": 181464, "Purdue": 243780,
       "Wisconsin": 240444, "Maryland": 163286, "Indiana": 151351, "UCLA": 110662, "Illinois": 145637, "UC San Diego": 110680, "Cal Poly": 110422,
       "Utah Valley": 230737, "Charleston": 217819, "Florida International": 133951, "Delaware": 130943, "Missouri State": 179566, "Columbia": 190150,
       "Massachusetts": 166629, "Miami (OH)": 204024, "Southern Illinois": 149222, "UIC": 145600, "Grand Canyon": 104717, "UTEP": 228796, "UNLV": 182281,
       "Utah State": 230728, "Boston University": 164988, "Navy": 164155, "Army": 197036, "Air Force": 128328, "Lafayette": 213385, "Texas": 228778,
       "LSU": 159391, "Texas A&M": 228723, "Florida": 134130, "South Carolina": 218663, "Georgia": 139959, "Tennessee": 221759, "Missouri": 178396,
       "VMI": 234085, "SE Louisiana": 160612, "Southern": 160621, "St. Thomas": 174914, "North Dakota": 200280, "Southern Miss": 176372,
       "Louisiana": 160658, "UL Monroe": 159993, "App State": 197869, "Saint Mary's": 123554, "San Diego": 122436, "Kansas City": 178402}
SHORT = {"Atlantic Coast Conference": "ACC", "Southeastern Conference": "SEC", "Coastal Athletic Association": "CAA", "Conference USA": "CUSA",
         "Mid-American Conference": "MAC", "Mid-Eastern Athletic Conference": "MEAC", "Massachusetts State College Athletic Association": "MASCAC", "Southern Athletic Association": "SAA", "Great American Conference": "Great American", "Missouri Valley Conference": "Missouri Valley", "Northeast Conference": "NEC",
         "Ohio Valley Conference": "Ohio Valley", "Southern Conference": "SoCon", "Southwestern Athletic Conference": "SWAC", "United Athletic Conference": "UAC",
         "West Coast Conference": "WCC", "Atlantic Sun Conference": "ASUN", "American Conference": "American", "Atlantic 10 Conference": "Atlantic 10",
         "New England Small College Athletic Conference": "NESCAC", "University Athletic Association": "UAA", "Southern California Intercollegiate Athletic Conference": "SCIAC",
         "Southern Collegiate Athletic Conference": "SCAC", "New England Women's & Men's Athletic Conference": "NEWMAC", "Old Dominion Athletic Conference": "ODAC",
         "North Coast Athletic Conference": "NCAC", "Minnesota Intercollegiate Athletic Conference": "MIAC", "Michigan Intercollegiate Athletic Association": "MIAA (Michigan)",
         "Mid-America Intercollegiate Athletic Association": "MIAA (Mid-America)", "State University of New York Athletic Conference": "SUNYAC",
         "City University of New York Athletic Conference": "CUNYAC", "Wisconsin Intercollegiate Ath Conference": "WIAC", "College Conference of Illinois and Wisconsin": "CCIW",
         "California Collegiate Athletic Association": "CCAA", "Central Intercollegiate Athletic Association": "CIAA", "Southern Intercollegiate Athletic Conference": "SIAC",
         "Great Lakes Intercollegiate Athletic Conference": "GLIAC", "Pennsylvania State Athletic Conference": "PSAC", "Rocky Mountain Athletic Conference": "RMAC",
         "Northern Sun Intercollegiate Conference": "NSIC", "Great Northwest Athletic Conference": "GNAC", "Middle Atlantic States Athletic Corporation": "MAC (Middle Atlantic)"}
NAMES = {"Wisconsin Intercollegiate Ath Conference": "Wisconsin Intercollegiate Athletic Conference", "Middle Atlantic States Athletic Corporation": "Middle Atlantic Conferences",
         "Northeast 10 Conference": "Northeast-10 Conference", "River States": "River States Conference", "Upstate Collegiate Athletic Association": "Liberty League",
         "Metro Conference": "Metro Conference (formerly MAAC)"}
# ESPN conference logos, only where the file is known to exist
LOGO = {"ACC": "acc", "Big Ten": "big_ten", "SEC": "sec", "Big 12": "big_12", "Big East": "big_east", "Ivy League": "ivy", "American": "american", "Atlantic 10": "atlantic_10", "Pac-12": "pac_12", "Mountain West": "mountain_west", "America East": "america_east", "ASUN": "atlantic_sun", "Big Sky": "big_sky", "Big South": "big_south", "Big West": "big_west", "CAA": "coastal", "CUSA": "conference_usa", "Horizon League": "horizon", "Metro": "metro", "MAC": "mac", "MEAC": "meac", "Missouri Valley": "missouri_valley", "NEC": "northeast", "Ohio Valley": "ohio_valley", "Patriot League": "patriot", "SoCon": "southern", "Southland": "southland", "SWAC": "swac", "Summit League": "summit", "Sun Belt": "sun_belt", "UAC": "uac", "WCC": "west_coast"}

words = lambda s: set(re.findall("[a-z]+", s.lower().replace("st.", "saint").replace("'", "").replace("é", "e"))) - {"university", "of", "the", "at", "main", "campus", "college", "and"}
D1 = {u for u in HD if EADA.get(u, "").startswith("NCAA Division I-") or EADA.get(u, "").startswith("NCAA Division I ")}


def match(t):
    if t["location"] in FIX:
        return str(FIX[t["location"]])
    k, nick = words(t["location"]), t["displayName"][len(t["location"]):].strip().lower()

    def score(u):
        h, x = HD[u], words(HD[u]["INSTNM"])
        al = h["IALIAS"].lower()
        return (3 * len(k & x) / max(len(k), 1) - .35 * len(x - k) + 1.2 * (t["location"].lower() in al) + (bool(nick) and nick in al) + 1.5 * (u in D1), u)
    return max(score(u) for u in SITE if u in HD)[1]


def make(name, div, members):
    name = NAMES.get(name, name)
    full = next((k for k, v in NAMES.items() if v == name), name)
    short = SHORT.get(full) or re.sub(r"^The | (Athletic |Collegiate |Intercollegiate )*Conference$", "", name.split(" (")[0])
    slug = re.sub("[^a-z0-9]+", "-", short.lower()).strip("-")
    c = dict(id=slug, name=name, short=short, div=div, ids=sorted(int(u) for u in members if u in SITE), off=sorted(HD[u]["INSTNM"] for u in members if u not in SITE))
    if div == "I" and short in LOGO:
        c["logo"] = LOGO[short]
    return c


out, seen = [], {}
for c in json.loads((ROOT / "cache" / "espn_mbb_2027.json").read_text(encoding="utf8"))["children"]:
    m = []
    for e in c["standings"]["entries"]:
        u = match(e["team"])
        assert u not in seen, (e["team"]["location"], seen[u])  # every team must land on its own college
        seen[u] = e["team"]["location"]
        m.append(u)
    out.append(make(c["name"], "I", m))
print("Division I:", len(seen), "teams. In EADA's Division I list but not matched:", [HD[u]["INSTNM"] for u in D1 - set(seen)])
print("Matched but EADA lists another division:", [(seen[u], EADA.get(u)) for u in seen if u not in D1])

names = {}
for r in openpyxl.load_workbook(io.BytesIO(zipfile.ZipFile(ROOT / "raw" / "IC2025_Dict.zip").read("ic2025.xlsx")), read_only=True)["Frequencies"].iter_rows(values_only=True):
    r = [str(x).strip() for x in r if x is not None]
    if "CONFNO2" in r:
        names[r[r.index("IC2025") + 1] if "IC2025" in r else r[2]] = r[-3]
fed = collections.defaultdict(list)
for u, r in IC.items():
    if u not in seen and r["CONFNO2"] not in ("", "-1", "-2"):
        fed[r["CONFNO2"]].append(u)
level = lambda u: next((v for k, v in (("NAIA", "NAIA"), ("NCAA Division III", "III"), ("NCAA Division II", "II"), ("NCAA Division I", "I")) if k in EADA.get(u, "")), None)
skipped = []
for code, m in sorted(fed.items(), key=lambda x: int(x[0])):
    n, div = names[code], collections.Counter(filter(None, map(level, m))).most_common(1)
    div = div[0][0] if div else None
    k = sum(u in SITE for u in m)
    if k < 5 or div in (None, "I") or "Independent" in n or n == "Other":
        skipped.append((n, div, k))
        continue
    odd = [(HD[u]["INSTNM"], EADA.get(u)) for u in m if level(u) not in (div, None)]
    if odd:
        print("check", n, div, odd)
    out.append(make(n, div, m))
assert len({c["id"] for c in out}) == len(out), [k for k, v in collections.Counter(c["id"] for c in out).items() if v > 1]
print("Left out:", skipped)
print(len(out), "conferences;", collections.Counter(c["div"] for c in out), ";", sum(len(c["ids"]) for c in out), "colleges")
(ROOT / "data" / "conferences.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False), encoding="utf8")
