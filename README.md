# Wage Window

[Open Wage Window](https://coolcode.ca/wagewindow/) searches the full ESDC Job Bank wage edition, compares occupations across Canadian regions, and puts a gross offer alongside published wage benchmarks.

The four illustrated shortcuts open software, nursing, electrical or cooking occupations in the current pair of regions. **Swap regions** reverses the comparison. **Use Canada for B** keeps the first region and loads the national row for the second. A median gap appears only when both rows have reported, internally consistent medians with matching pay units and the same known reference period. These shortcuts leave offer amounts and working hours unchanged.

<!-- coolcode:guide -->
Wage Window includes every occupation-region row in the ESDC Job Bank wage download, including unavailable estimates. Search by English/French occupation title or NOC code, compare any two regions, inspect low/median/high wages and their own reference periods, or compare a gross offer using your paid hours and weeks. Annual source wages remain annual; missing values stay missing. Optional private comparisons preserve the selected edition and assumptions, survive refreshes and export/import as JSON; current comparisons also export CSV. The official release is checked weekly; failed downloads retain the previous good edition with its original successful check date.
Wage guides for provinces and territories show selected local and national medians with each row’s reference period. An example translates $30/hour from a year earlier into the latest CPI month. For territories the CPI applies to the named capital only. Each occupation opens directly in the calculator with the same geography, and the inflation example links to its exact months.
Compare web developer wages across ten provinces, then choose British Columbia to check your offer against the provincial and Canadian medians. Software developers have a separate guide under NOC 21232.
The two wage bars share a dollar scale. Each dot marks the median. Open Source and benefits under a region to check the underlying release. Incomplete or inconsistent ranges keep their published figures without a bar. Hourly and annual figures cannot share an axis. The link below the chart reopens the occupation and regions without including your private offer or hours.
The raise calculator compares your old and current hourly-equivalent pay with all-items CPI for the exact selected province and months. Separate hours and weeks prevent a longer work week from masquerading as a raise.
Look up published LMIA approvals for cooks alongside the Job Bank wage estimates.
Compare nurse pay in Halifax and the Lower Mainland, then open Vacancy Window to compare the share of jobs open across all occupations. Change one area and follow your occupation code back to Wage Window.
<!-- /coolcode:guide -->

[Browse provincial and territorial wage guides](https://coolcode.ca/wagewindow/places/).

## Comparing a job offer

For a federal offer, use the posted classification and effective date to find the right annual step in [Pay Grid](https://coolcode.ca/paygrid/). The calculator links to EC-05, EC-06 and AS-05. The nursing example links to NU-HOS-03 and the developer guides link to IT-02 and IT-04. A NOC cannot determine the level. Choose **Per year** and enter the amount manually. No pay or schedule travels with these links.

Try [registered nurse wages in Halifax and the Lower Mainland](https://coolcode.ca/wagewindow/?noc=31301&region=ER1250&other=ER5920#wage-compare). Search by title, a few words in English or French, or a NOC code. Type without accents if needed. Use the arrow keys and Enter to choose a suggestion, or browse every match in the occupation selector.

Choose **Check an offer** and enter gross pay and a work schedule. Hourly pay times paid hours per week times paid weeks gives an annual equivalent. A paid week is annual pay divided by paid weeks. A monthly average is annual pay divided by twelve. Taxes, overtime premiums, benefits and local living costs are outside the comparison.

**Show on wage bars** adds a private marker at the converted offer on each available range. An offer above the largest chart value is labelled above scale. The source bars keep their scale. **Use as current pay** copies the offer, unit and paid schedule into the raise calculator on the same page.

**Find closest medians** sorts the regional rows by distance from your converted offer. The table keeps distinct groups for each original wage unit and reference period. Each group has a common zero baseline and its highest median fills the bar. A missing, inconsistent or undated median stays visible at the end of the table without a rank. Choose a region type, filter by English or French name, or select A or B to change one side of the comparison. These rankings compare areas, not individual earners.

The **Copy link** button includes only your public occupation and two area codes. Hours, pay, savings, search terms and offer markers stay out of that link. Exported files can contain private pay details.

## Source and coverage

- [ESDC Job Bank wage data](https://open.canada.ca/data/en/dataset/adad580f-76b0-4502-bd05-20c125de9116), under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada). Attribution: Employment and Social Development Canada / Job Bank. This independent tool is not an official government service.
- The newest annual CSV is discovered through public CKAN metadata. Only HTTPS resource URLs on `open.canada.ca` are selected; its observed official download redirect to `opencanada.blob.core.windows.net` is also allowed, with byte/row/time limits and required-column validation. No key is needed.
- The initial **2026** edition contains **44,376 rows: 516 occupations × 86 regions**, including Canada, provinces/territories and economic regions such as Halifax and Lower Mainland. Names/boundaries follow the dataset; city geography is not substituted for economic regions.
- All rows remain, including unpublished wages. Numeric blanks/NA remain `null`, not zero. No local estimate is silently replaced by a provincial/national one.
- `Annual_Wage_Flag_Salaire_annuel` determines annual versus hourly amounts. Conversions use the visitor's paid hours/week and weeks/year, excluding taxes, overtime, bonuses and benefits. No personal income percentile is inferred.
- `edition` is the annual release; row `reference_period` is the measurement period; `revision_date` is the publisher's revision; `checked_at` is our successful retrieval. Some annual occupations in the 2026 edition still use 2021 Census data. A new download is not a new measurement.
- The initial CSV has one out-of-order wage row (NOC 31101, PEI), whose median exceeds its high. Values are preserved and visibly flagged; derived offer comparison is withheld for that row. Future anomalies appear in `quality_warnings` and are never silently corrected.

The browser lazily loads one of ten NOC-prefix shards instead of the 18 MB original CSV. The normalized 2026 data totals approximately 2.75 MB. It retains every row key, low/median/high, annual flag, source, reference/revision dates, comments and benefits percentage. Unused average/quartile columns are not republished. Occupation/region/source/comment dictionaries are in the index.

## Regional job vacancies

[Try NOC 31301 in Halifax and the Lower Mainland](https://coolcode.ca/wagewindow/?noc=31301&region=ER1250&other=ER5920#wage-compare). The optional comparison uses the latest published quarter in [Vacancy Window](https://coolcode.ca/vacancywindow/) from Statistics Canada table 14-10-0441-01. The figures cover all occupations and are unadjusted for seasonality. Each Job Bank estimate retains its own reference period.

The browser requests one fixed CoolCode file at `/vacancywindow/data/wage-context.json` without a referrer, credentials or search parameters. The link appears only with two distinct exact geographic matches and publishable rates for both places. If the file is unavailable, wage comparisons continue to work. On a click, the two public area codes, occupation code and quarter travel to the survey. Only the places and an optional occupation code come back.

## Privacy and saved comparisons

Offer, hours, search text and imported files stay in this browser. Public JSON is loaded from the project path. Optional Save writes to `coolcode:wagewindow:plans` in localStorage. Plans include their own estimates, reference periods, checked date, original source URL and assumptions, so later public updates never rewrite old plans. Refreshes preserve saves; private browsing, storage restrictions or clearing data may not. Export backups. Imports validate size/schema/numbers, accept earlier coverage and never fetch imported URLs. CSV export quotes cells and guards spreadsheet-formula prefixes. Shared hub metrics/report controls retain their existing behaviour.

## Expand or customize

Set `shortcuts` in `web/config.json` to the desired NOC codes and their short labels. The occupation index supplies the complete titles. The `single_regions` list identifies the individual economic region codes that cover all of PEI or a territory. Review this list if Job Bank changes its geography. The table also recognizes the two-digit provincial codes and keeps the national row separate. The finder, offer conversion and table are implemented in `web/finder.mjs`, `web/benchmark.mjs` and `web/regions.mjs`. The bundled DM Sans, Fraunces and IBM Plex Mono font files have their licence texts under `web/fonts/`.

When the survey changes geography codes, review the DGUID mapping in `web/model.mjs` and the receiving mapping in Vacancy Window. Check the coverage of both tools before supporting a new geography level. The two apps retain independent data checks and release schedules.

1. Edit `web/config.json` for default NOC/regions, hours/week, weeks/year, saved-plan limit (up to 100) and stale-check days. Defaults do not cap coverage: all option counts derive from the source. Search accepts any published English/French title or NOC code.
The province/territory guide directory and tool sitemap rebuild from the same downloaded snapshots on every build. Change `guide_occupations` in `web/config.json` to feature other published NOC codes. Missing medians stay labelled. The pay needed to maintain purchasing power is $30 × end CPI / start CPI. The example appears only when the same calendar month a year earlier has a CPI observation.

The four occupation guides in `scripts/occupations.py` compare Canada and all ten provinces on a shared hourly scale. Each provincial difference subtracts the published Canadian median. The first and last provincial medians determine the spread. Each guide shows its source methods, revision dates, quality notes and separate reference period. To add another reviewed occupation, extend `PROFILES` with its NOC, permanent slug, heading, example province and related codes. Update the expected URLs in `tests/test_build.py`. If any comparison row is missing, annual, out of order or from another period, the build stops before replacing the previous deployment. Check the affected source rows before republishing. The calculator retains the full source coverage.

2. Edit `config/sources.json` to adjust official metadata URL, download/timeout/row limits. Upstream column changes require parser/fixture review in `scripts/refresh.py`; new occupations or regions under the same schema require no UI code change.
3. Run `python3 scripts/refresh.py`. It selects the latest official annual CSV, validates the full download and stages all shards before publication. Failures preserve shards and `checked_at`, with separate `last_attempt_at`, `status: retained` and error class. Never use attempt time as proof of freshness. Explicit offline fixture options are `--fixture` and `--metadata-fixture`.
4. Run checks below, commit source/config/data to `main`, and inspect Pages plus live `/data/index.json`. Current public shards are deployed; old user exports remain readable without depending on current coverage. Catalogue/coverage changes follow the [CoolCode lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md).

## Checks, schedule and operations

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
CHROMIUM_PATH=/usr/bin/google-chrome python3 tests/browser_smoke.py
```

Builds are offline, publishing `web/` to ignored `dist/`. HTML, CSS, imports, index/config URLs share a content-derived version. Dynamic shard requests use the original CSV hash to align index/shard editions. Each shard also embeds that hash; an older open tab encountering a newer shard is asked to reload instead of mixing data dictionaries. Tests cover real source excerpts, annual/missing values, source anomalies, metadata selection, full-dataset counts, failure retention, offer math, persistence/import/export and mobile layout.

`.github/workflows/pages.yml` checks new editions at **08:43 UTC every Wednesday**, with `workflow_dispatch`. Push/PR builds use committed data. Scheduled/manual runs validate, commit data and deploy in the same workflow. `.github/workflows/schedule-guard.yml` renews the declared collector and itself. No API key, Worker endpoint or repository secret is needed.

Probe `/wagewindow/data/index.json`: `checked_at` successful freshness (warn after 16 days), `status`, `edition`, `row_count`, `occupation_count`, `region_count`, `published_median_count`, `annual_row_count`, `quality_warnings`. Check a listed shard such as `/wagewindow/data/2.json` returns JSON. Register the workflow/guard in the central watchdog and include this repo in its GitHub App installation when restricted to selected repositories.

## Raise and inflation comparison

Monthly all-items CPI comes from [Statistics Canada table 18-10-0004-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810000401), not seasonally adjusted, 2002=100. Canada, all ten provinces and the three explicitly labelled territorial capital cities are available from 1990 where published. Capital-city values never stand in for a whole territory. The two chosen months must both have numeric values; missing data is not interpolated. CPI change is end/start−1; real hourly pay change is (new hourly/old hourly)/(end CPI/start CPI)−1. Each salary uses its own paid hours and weeks. This is a gross-pay purchasing-power comparison, not tax, investment or individual cost-of-living advice.

`config/cpi.json` defines exact source geographies and first month. Add another geography published in the same table, run `python scripts/refresh_cpi.py`, then test/build/publish as above. The weekly workflow refreshes CPI alongside wages. `web/data/cpi.json` has its own successful `checked_at`, geography-labelled values, published flags and vector IDs. Failed CPI retrieval/validation raises before replacing the old file and blocks the refresh deployment. Personal pay inputs are not saved or sent. Adapted from Statistics Canada under its [Open Licence](https://www.statcan.gc.ca/en/reference/licence).

## Ready-to-use example

[Registered Nurse Wages in Halifax and the Lower Mainland](https://coolcode.ca/wagewindow/nurse-wages-halifax-lower-mainland.html) opens this scenario in the same tool. See the published wage range for registered nurses and registered psychiatric nurses in Halifax and the Lower Mainland of BC. The comparison opens to NOC 31301. Enter your hours and offer to compare with the regional median.
