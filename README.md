# College Report Card

Live page: https://zachzc3.github.io/college-report-card/

Report cards for 1,588 four-year public and private nonprofit U.S. colleges: endowment, enrollment, applicants, where freshmen
come from, race and ethnicity, need and price, plus grades for how ready each one is for fewer students.

Plain HTML, CSS and JavaScript. Preview: `python -m http.server` in this folder. Links: `#list`, `#school/152080` (IPEDS ID, with similar schools), `#chart` (four-part logo chart), `#chart/acc` (one conference), `#conferences`, `#conf/acc` (conference report card), `#trends` (rising and falling since 2018), `#trends/sec` (one conference), `#map`, `#state/PA`, `#compare/152080,198419` (up to four), `#grades`. A scenario is saved in the address as `?scenario=`: U.S. undergrad %, international %, U.S. grad %, 2035 cliff (0/1), backfill (0/1), international tuition multiple.

## Rebuild

1. Put the source files below in `raw/` (not committed). Python `polars` plus either `pdftotext` or `pymupdf` are needed.
2. `python scripts/build.py` writes `data/colleges.json` (including 4-way UG/Grad × Domestic/Intl enrollment, normalized operating margin, auxiliary revenue, and long-term PP&E debt for the scenario stress test).
3. `python scripts/build.py --check` grades colleges on 2018 data, compares with who has closed, and writes `data/backtest.json`.

`python scripts/sports.py` rewrites `scripts/sports.json` (needs `openpyxl` and the `cfb-cross-era-sim` repo beside this one). Run it before `build.py` when sports data changes.

`python scripts/conferences.py` writes `data/conferences.json` (run it after `build.py`; needs `openpyxl`, `raw/IC2025_Dict.zip` and ESPN's standings saved as `cache/espn_mbb_2027.json`). It stops if two teams match the same college.

`python scripts/similar.py` writes `data/similar.json`, the eight most similar colleges to each one (run it after `build.py`; needs `openpyxl`, `raw/IC2025_Dict.zip` and the field of study file). Add IPEDS IDs, as in `python scripts/similar.py 152080`, to print matches without writing the file.

`scripts/newer.json` holds newer application counts and admit rates that colleges announced themselves, each with a source. They are shown on the report card but not graded, because grades compare every college on the same year. As of December 22, 2026 it covers 101 colleges, 80 of them elite, checked against each college's own page. `admits` is used when a college gave only the number admitted. `about` marks a rounded count, and `note` marks one that isn't comparable with the federal figure, so no change is shown.

`scripts/announced.json` is the hand-kept list of announced closures and mergers, each with a source. It is not complete.
Weights, cutoffs and labels are at the top of `build.py` and in `category()`; keep the "How grading works" page in step with them.

## Sources

- [IPEDS complete data files](https://nces.ed.gov/ipeds/), NCES. 2024 files come from `https://nces.ed.gov/ipeds/complete-data-files/NAME.zip`:
  HD2024, HD2025, IC2024, IC2025, EF2024A, EF2024C, EF2024D, ADM2024, F2324_F1A, F2324_F2, SFA2324, COST1_2024, COST2_2024, DRVEF2024, DRVGR2024, FLAGS2024.
  Older ones from `https://nces.ed.gov/ipeds/datacenter/data/NAME.zip`: HD2018 to HD2023, EF2013A, EF2018A, EF2018C, EF2023A, ADM2018 to ADM2023, F1718_F1A, F1718_F2, F2223_F1A, F2223_F2.
- [College Scorecard](https://collegescorecard.ed.gov/data/), most recent institution file (Nov 2, 2026): earnings, and share of graduates working five years out.
- College Scorecard field of study file (Oct 15, 2026), saved as `raw/Most-Recent-Cohorts-Field-of-Study_10152026.zip`: median pay five years after a bachelor's degree by major, here and nationally.
- [Bureau of Labor Statistics, CPI-U](https://data.bls.gov/timeseries/CUUR0000SA0): June 2018 (251.989) and June 2024 (314.175), used to put 2018 tuition revenue in 2024 dollars.
- [WICHE, Knocking at the College Door, 11th edition (2024)](https://www.wiche.edu/knocking/): high school graduates by state (saved as `raw/wiche.pdf`).
- [BestColleges closure list](https://www.bestcolleges.com/research/closed-colleges-list-statistics-major-closures/) and the links in `announced.json`.
- State shapes: [us-atlas](https://github.com/topojson/us-atlas), drawn with d3-geo. College icons: Google's favicon service.

- [Equity in Athletics](https://ope.ed.gov/athletics/), U.S. Department of Education, 2024-25 file saved as `raw/EADA2425.zip`: football and men's basketball revenue.
- [College Transitions, Greek life](https://www.collegetransitions.com/dataverse/greek-life) (November 2025), from Common Data Set forms: `scripts/greek.json`, percent of men and of women by IPEDS ID (`null` = not reported). The grade averages the two.
- Conferences: Division I members from ESPN's [2026-27 men's basketball standings](https://site.api.espn.com/apis/v2/sports/basketball/mens-college-basketball/standings?season=2027); Division II, III and NAIA from IC2025 (`CONFNO2`, basketball), named with [IC2025_Dict](https://nces.ed.gov/ipeds/complete-data-files/IC2025_Dict.zip). Conference logos are ESPN's files and belong to the conferences.
- Football crowds: home games in 2025 and 2026 from [CFB Cross-Era Sim](https://github.com/zachzc3/cfb-cross-era-sim) (CollegeFootballData and Wikipedia).

## Known limits

- Student life is the best two of: big-time men's football or basketball (revenue and football crowds), Greek life, dorm space. Plus out-of-region freshmen, applicant growth and applicant count. Without big-time sports, the elite label also needs at least 25% in Greek life.
- Greek life is known for about 330 colleges. The rest are graded on the other two tests and may come out too low.
- Nobody publishes applicants by home state, so freshmen stand in for them.
- Basketball counts by revenue only. Reported sports revenue can include support from the college itself.
- Federal data does not separate need-based from merit aid.
- Branch campuses that report money with a main campus get no money grade or overall grade ("Limited data"). Neither do campuses that share part of their books with a parent (`PRCH_F` 3 or 5) and either report no endowment of their own or show tuition above total spending.
- Files load with a version number (such as `?v=3`). Raise it in `index.html` and `app.js` with each update, so visitors don't see an old copy.
- The logo chart plots student life against academics, crossing at 78, and sorts colleges by their published label. The few that reach 78 but miss another elite rule are drawn just inside the line with a dashed outline. Logos are site icons from Google's icon service and belong to the colleges.
- Academics score (December 22, 2026 change): ceilings were raised so top colleges no longer tie, and the share of graduates working was dropped because small gaps in it reordered the top. Its weight moved to test scores and admit rate.
- Pay score: half overall pay, half pay against the same majors nationally (`payVs`, weighted by graduates). `payVs` needs at least 50 graduates and pay for a third of the degrees with 3 or more majors, or for 60%. Otherwise overall pay counts alone. Branch campuses repeat the main campus's figures, so they are left out.
- Conference grades are plain averages of members' scores, lettered on the same curve as single colleges (`CUTS` in `app.js` must match `cuts` in `build.py`). Half the members need a score. Members outside Division I are a year older (2025-26). Independents and conferences with fewer than five colleges here are left out.
- Trend score (`trends()` in `build.py`): changes from fall 2018 to fall 2024 in undergraduates (40), applications (20), yield (20) and net tuition revenue after inflation (20), each ranked 0 to 100 among all colleges, then averaged. Rising is 65+ with more undergraduates; falling is 35 or less with fewer. Needs 300 undergraduates in both years and 60% of the weight. It never changes a grade. Endowment is left out because many public colleges changed how they report it.
- Mergers since 2018 (December 23, 2026 change): campuses merged into another college, found through `NEWID` in the yearly directories, are added to that college's older enrollment, applications and tuition, so a merger no longer looks like growth. This also feeds the demand grade. Purdue Global's main online campus changed ID without a `NEWID`, so it is matched by hand. IUPUI split in 2024, so Indiana University-Indianapolis gets no trend; its demand grade still compares against all of IUPUI. Students taken in from a closed college without a merger still count as growth.
- Similar schools (`scripts/similar.py`, weights in `W`; the words are `ALIKE` and `DIFFER` in `app.js`): admit rate 11, test scores 11, graduation rate 8, undergraduates 12, share of graduate students 4, public or private 8, religious affiliation 5, mix of majors 12, distance 9, in-state share 5, football and men's basketball revenue 7, dorm space 5, real price 3. Gaps are in standard deviations, capped at 3. A full point is added when only one of two is an HBCU, women's or men's college, federal academy, mostly online, or a specialist school. Endowment, enrollment change and outlook are left out on purpose. Up to 0.65 is a strong match, up to 0.95 good, beyond that loose (18% of matches). These are judgment calls and never change a grade.
- SWOT map (`swot()` in `app.js`): strengths and weaknesses are ranked against every college with that number (60%, 75%, 90%). Opportunities, threats, admit rate and reliance on investment gains use set cutoffs that are judgment calls, listed on the Grading page. It never changes a grade. Nearby closures count only sourced closures, not mergers, within 50 miles.
- Scenario stress test: IPEDS does not separate undergrad from graduate tuition revenue, nor funded PhD students from full-pay master's/professional students. International students are assumed to pay 1.5× what U.S. students pay (adjustable from 1× to 2×), and 65%–75% of campus costs are treated as fixed short-term.
- 2024 IPEDS files are provisional.
