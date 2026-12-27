"""Publish a small set of like-for-like provincial wage comparisons."""
from datetime import date
from html import escape
from math import ceil, isfinite
from urllib.parse import urlencode

# NOC, permanent slug, heading, example province and related occupations with separate rates.
PROFILES = {
    "21234": ("web-developers", "Web developer", "ER59", ("21232",)),
    "21232": ("software-developers", "Software developer", "ER35", ("21234",)),
    "11100": ("accountants", "Accountant and financial auditor", "ER47", ("12200",)),
    "72200": ("electricians", "Electrician", "ER24", ("72201", "72202")),
}
# Job Bank identifies PEI by its single economic region. Never include a
# subprovincial estimate by matching just the province field.
CANADA = "ER00"
PROVINCES = ("ER10", "ER1110", "ER12", "ER13", "ER24", "ER35", "ER46", "ER47", "ER48", "ER59")
METHOD = "https://www.jobbank.gc.ca/trend-analysis/search-wages/wage-methodology"


def path_for(noc):
    return f"occupations/{PROFILES[noc][0]}-{noc}/"


def guide_links(prefix, current=None):
    links = "".join(
        f'<li><a href="{prefix}{path_for(noc)}">{title} wages</a></li>'
        for noc, (_, title, _, _) in PROFILES.items() if noc != current
    )
    title = "More occupations" if current else "Compare hourly wages across the ten provinces"
    return f'<section><h2>{title}</h2><ul class="place-list">{links}</ul></section>'


def calculator(noc, rid, index, other=CANADA):
    query = urlencode(dict(noc=noc, region=rid, other=other, cpi=index["regions"][rid]["name"]))
    return "../../?" + escape(query) + "#wage-compare"


def money(value):
    return f"${value:,.2f}"


def source_date(value):
    return date.fromisoformat(value).strftime("%B %d, %Y").replace(" 0", " ")


def comparable(row, period):
    return (row and row[3] == 0 and period and period != "NA" and row[5] == period
            and all(v is not None and isfinite(v) for v in row[:3])
            and 0 <= row[0] <= row[1] <= row[2])


def occupation_note(noc, index, wages, period, flags):
    """Distinguish similar job titles without mixing their estimates."""
    _, _, rid, related = PROFILES[noc]
    place = escape(index["regions"][rid]["name"])
    links = []
    for other in related:
        name = escape(index["occupations"][other]["name"])
        entry = f'<a href="{calculator(other, rid, index)}">{name} (NOC {other})</a>'
        for region in (rid, CANADA):
            row = wages[other].get(region)
            if comparable(row, period) and not flags.get((other, region)):
                entry += f' · {money(row[1])}/hour in {escape(index["regions"][region]["name"])}'
        links.append(f'<li>{entry}</li>')
    federal = ""
    if noc in ("21232", "21234"):
        federal = ('<p>For a federal developer posting, use the level in the job ad to check '
                   'annual pay by step in Pay Grid. Examples include '
                   '<a href="https://coolcode.ca/paygrid/it-02/">IT-02 salaries</a> and '
                   '<a href="https://coolcode.ca/paygrid/it-04/">IT-04 salaries</a>. '
                   'A NOC code alone cannot identify the federal level.</p>')
    return (f'<p>In {place}, the median for NOC {noc} is {money(wages[noc][rid][1])} an hour. '
            'Job Bank lists similar roles separately. Choose a role to see its local and national figures.</p>'
            f'<ul class="sources">{"".join(links)}</ul>{federal}')


def profile_body(noc, index, wages, flags):
    rows = wages[noc]
    national = rows[CANADA]
    period = national[5]
    ids = [CANADA, *PROVINCES]
    for rid in ids:
        row = rows.get(rid)
        # Preserve the last validated deployment if an edition no longer
        # supports the advertised ten-province comparison.
        if not comparable(row, period):
            raise ValueError(f"Incomplete or incompatible hourly range for NOC {noc} in {rid}")
    provinces = sorted(PROVINCES, key=lambda rid: (-rows[rid][1], index["regions"][rid]["name"]))

    def name(rid):
        return escape(index["regions"][rid]["name"])

    low, median, high = national[:3]
    upper, lower = provinces[0], provinces[-1]
    gap = money(rows[upper][1] - rows[lower][1])
    summary = (f'Provincial medians span <strong>{gap} an hour</strong>, from {money(rows[lower][1])} '
               f'in {name(lower)} to {money(rows[upper][1])} in {name(upper)}. '
               f'<a href="{calculator(noc, upper, index, lower)}">Compare these two provinces</a>.')
    if rows[upper][1] == rows[lower][1]:
        summary = f'All ten provincial medians are {money(rows[upper][1])} an hour.'

    notes = []
    sources = {}
    for rid in ids:
        row = rows[rid]
        source = index["sources"][row[4]]
        sources.setdefault((source, row[6]), []).append(name(rid))
        comment = index["comments"][row[7]]
        for note in (comment, *flags.get((noc, rid), [])):
            if note and note != "NA":
                notes.append(f'<li><strong>{name(rid)}</strong> · {escape(note)}</li>')
    quality = ('<ul>' + ''.join(notes) + '</ul>' if notes else
               '<p>All 11 rows cover the same period and pass the check that the median falls between the low and high rates. '
               'Job Bank supplied no additional wage notes for these rows.</p>')
    methods = "".join(
        f'<li><strong>{escape(source)}</strong> · revised {source_date(revision)}<br>'
        f'{"All 11 estimates" if len(locations) == len(ids) else ", ".join(locations)}</li>'
        for (source, revision), locations in sources.items()
    )
    if index.get("status") != "ok":
        quality += '<p>Showing the last successful download. The latest refresh failed.</p>'
    if len({source for source, _ in sources}) > 1:
        quality += '<p>Job Bank draws on different sources across these locations. Treat small differences with caution.</p>'

    ceiling = max(10, 10 * ceil(max(rows[rid][2] for rid in ids) / 10))

    def table_row(rid):
        lo, mid, hi = rows[rid][:3]
        delta = round(mid - median, 2)
        difference = ("Baseline" if rid == CANADA else
                      ("+" if delta > 0 else "−" if delta < 0 else "") + money(abs(delta)))
        label = name(rid)
        if rid != CANADA:
            label = f'<a href="{calculator(noc, rid, index)}">{label}</a>'
        positions = "".join(f'--{key}:{100 * value / ceiling:.3f}%;'
                            for key, value in zip(("low", "median", "high"), (lo, mid, hi)))
        return f"""<tr>
<th scope="row">{label}</th>
<td class="plot" aria-hidden="true"><div class="track" style="{positions}"></div></td>
<td><span class="cell-label" aria-hidden="true">Low</span>{money(lo)}</td>
<td class="median"><span class="cell-label" aria-hidden="true">Median</span>{money(mid)}</td>
<td><span class="cell-label" aria-hidden="true">High</span>{money(hi)}</td>
<td class="delta"><span class="cell-label" aria-hidden="true">vs. Canada </span>{difference}</td></tr>"""

    title = f"{PROFILES[noc][1]} wages by province"
    description = (f"Canada’s median for {index['occupations'][noc]['name'].lower()} (NOC {noc}) is "
                   f"{money(median)} per hour. Compare low, median and high wages in all ten provinces for {period}.")
    body = f"""<div class="mast">
<div><p class="eyebrow brand">Wage Window · NOC {noc}</p>
<h1>{title}</h1><p class="intro">{escape(index["occupations"][noc]["name"])} <span>· {escape(period)}</span></p></div>
<div class="national"><p>Canadian median</p><strong>{money(median)}</strong> / hour
<p>Low {money(low)} · High {money(high)}</p></div></div>
<section class="comparison">
<h2>How much does pay vary?</h2>
<p>{summary}</p>
<table><caption>Canadian dollars per hour · {escape(period)}. Select a province to compare your offer with local and national pay.</caption>
<thead><tr><th scope="col">Location</th><th class="plot" aria-hidden="true"><div><span>$0</span>Range<span>${ceiling}</span></div></th>
<th scope="col">Low</th><th scope="col">Median</th><th scope="col">High</th><th scope="col">Median vs. Canada</th></tr></thead>
<tbody>{"".join(table_row(rid) for rid in [CANADA, *provinces])}</tbody></table>
<p class="hint">Each bar runs from low to high on a $0–${ceiling} scale. The dot marks the median. The difference labelled “vs. Canada” compares each provincial median with the published Canadian median. A plus sign means higher pay.</p>
</section>
<div class="reading"><section>
<h2>Which job fits?</h2>
<p>The National Occupational Classification (NOC) groups jobs by the work people do. These rates cover <strong>{escape(index["occupations"][noc]["name"].lower())}</strong> under NOC {noc}.</p>
{occupation_note(noc, index, wages, period, flags)}
<h3>Reading a wage range</h3><p>The median is the middle pay rate. Low and high usually mark the 10th and 90th percentiles. Some people earn outside that range. Job Bank combines experience levels, so the low figure can differ from starting pay.</p>
<p>Compare <a href="../../places/">wages and inflation by province or territory</a>. These amounts leave regional living costs out.</p>
</section><section>
<h2>Sources and quality checks</h2>
<p>Employment and Social Development Canada · <a href="{escape(index["dataset_url"])}">Job Bank wage data</a>, {index["edition"]} edition.
The wages cover {escape(period)}. We checked the <a href="{escape(index["source_url"])}">original CSV</a> on {source_date(index["checked_at"][:10])}.</p>
<ul class="sources">{methods}</ul>{quality}
<p><a href="{METHOD}">How Job Bank measures wages</a> · <a href="https://open.canada.ca/en/open-government-licence-canada">Open Government Licence – Canada</a></p>
</section></div>
{guide_links("../../", noc)}"""
    return title, description, body


def build_occupations(stage, tool, canonical_base, index, wages):
    flags = {}
    for warning in index.get("quality_warnings", []):
        flags.setdefault((warning["noc"], warning["region"]), []).append(warning["issue"])
    paths = []
    for noc in PROFILES:
        path = path_for(noc)
        title, description, body = profile_body(noc, index, wages, flags)
        canonical = f'<link rel="canonical" href="{canonical_base + path}">' if canonical_base else ""
        out = stage / path / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(f"""<!doctype html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)} in Canada · NOC {noc}</title>
<meta name="description" content="{escape(description)}">{canonical}
<meta name="theme-color" content="#252044"><link rel="icon" href="../../slip.svg">
<link rel="stylesheet" href="../../style.css"><link rel="stylesheet" href="../../windows.css">
<link rel="stylesheet" href="../../occupation.css"></head><body>
<a class="skip" href="#main">Skip to wages</a><header><a href="https://coolcode.ca/">← CoolCode.ca</a>
<a href="../../">Wage Window calculator</a></header><main id="main">{body}</main>
<footer><a href="../../places/">All regional guides</a> · <a href="{escape(tool["source"])}">Code and methodology</a></footer>
</body></html>""", encoding="utf-8")
        paths.append(path)
    return paths
