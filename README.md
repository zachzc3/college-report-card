# College Report Card

Live page: https://zachzc3.github.io/college-report-card/

Report cards for 1,588 four-year public and private nonprofit U.S. colleges: endowment, enrollment, applicants, where freshmen
come from, race and ethnicity, need and price, plus grades for how ready each one is for fewer students.

Plain HTML, CSS and JavaScript. Preview: `python -m http.server` in this folder. Links: `#list`, `#school/152080` (IPEDS ID), `#map`, `#state/PA`, `#compare/152080,198419` (up to four), `#grades`.

## Rebuild

1. Put the source files below in `raw/` (not committed). `pdftotext` and the Python package `polars` are needed.
2. `python scripts/build.py` writes `data/colleges.json`.
3. `python scripts/build.py --check` grades colleges on 2018 data, compares with who has closed, and writes `data/backtest.json`.

`scripts/announced.json` is the hand-kept list of announced closures and mergers, each with a source. It is not complete.
Weights, cutoffs and labels are at the top of `build.py` and in `category()`; keep the "How grading works" page in step with them.

## Sources

- [IPEDS complete data files](https://nces.ed.gov/ipeds/), NCES. 2024 files come from `https://nces.ed.gov/ipeds/complete-data-files/NAME.zip`:
  HD2024, HD2025, IC2024, IC2025, EF2024A, EF2024C, EF2024D, ADM2024, F2324_F1A, F2324_F2, SFA2324, COST1_2024, COST2_2024, DRVEF2024, DRVGR2024, FLAGS2024.
  Older ones from `https://nces.ed.gov/ipeds/datacenter/data/NAME.zip`: HD2018, EF2013A, EF2018A, EF2018C, EF2023A, ADM2018, F1718_F1A, F1718_F2, F2223_F1A, F2223_F2.
- [College Scorecard](https://collegescorecard.ed.gov/data/), most recent institution file (Nov 2, 2026): earnings, and share of graduates working five years out.
- [WICHE, Knocking at the College Door, 11th edition (2024)](https://www.wiche.edu/knocking/): high school graduates by state (saved as `raw/wiche.pdf`).
- [BestColleges closure list](https://www.bestcolleges.com/research/closed-colleges-list-statistics-major-closures/) and the links in `announced.json`.
- State shapes: [us-atlas](https://github.com/topojson/us-atlas), drawn with d3-geo. College icons: Google's favicon service.

## Known limits

- No national data measures student life; that grade is built from proxies.
- Federal data does not separate need-based from merit aid.
- Branch campuses that report money with a main campus get no money grade.
- 2024 IPEDS files are provisional.
