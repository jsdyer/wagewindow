"""Build province and territory wage guides from the checked Job Bank and CPI editions."""
from datetime import date
from html import escape
import json
from pathlib import Path
from urllib.parse import urlencode
import xml.etree.ElementTree as ET

from occupations import PROVINCES, build_occupations, guide_links

CPI_TABLE = "https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1810000401"
CAPITALS = {
    "Yukon Territory": "Whitehorse, Yukon",
    "Northwest Territories": "Yellowknife, Northwest Territories",
    "Nunavut": "Iqaluit, Nunavut",
}


def anchor(url, label):
    return f'<a href="{escape(url, quote=True)}">{escape(label)}</a>'


def number(value):
    return f"${value:,.2f}"


def month_label(month):
    return date.fromisoformat(month + "-01").strftime("%B %Y")


def benchmark(row):
    if not row or row[1] is None:
        return "Median unavailable"
    unit = "year" if row[3] else "hour"
    published = [v for v in row[:3] if v is not None]
    warning = " · range out of order in source" if published != sorted(published) else ""
    period = row[5] if row[5] and row[5] != "NA" else "Period unavailable"
    return f'{number(row[1])}/{unit}<small>{escape(period)}{warning}</small>'


def guide_page(stage, path, title, description, body, tool, canonical_base):
    depth = len(Path(path).parts)
    prefix = "../" * depth
    full_title = escape(title) + " · Wage Window"
    canonical = (f'<link rel="canonical" href="{canonical_base + path}">'
                 if canonical_base else "")
    out = stage / path / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(f"""<!doctype html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{full_title}</title><meta name="description" content="{escape(description, quote=True)}">{canonical}
<meta name="theme-color" content="#292255"><link rel="icon" href="{prefix}slip.svg">
<link rel="stylesheet" href="{prefix}style.css"></head><body>
<a class="skip" href="#main">Skip to guide</a><header>{anchor("https://coolcode.ca/", "CoolCode.ca")}
{anchor(prefix, tool["title"])}</header><main id="main" class="place-guide">
<div class="mast"><div><p class="eyebrow brand">{escape(tool["title"])}</p><h1>{escape(title)}</h1>
<p class="intro">{escape(description)}</p></div></div>{body}</main><footer>
{anchor(prefix, "Open the wage calculator")} · {anchor(tool["source"], "Code and methodology")}
</footer></body></html>""", encoding="utf-8")


def build_places(stage, tool, on_coolcode):
    def read(name):
        return json.loads((stage / "data" / (name + ".json")).read_text(encoding="utf-8"))

    index, cpi = read("index"), read("cpi")
    examples = json.loads((stage / "config.json").read_text())["guide_occupations"]
    wages = {}
    for shard in index["shards"]:
        part = read(shard)
        if part["data_version"] != index["data_version"]:
            raise ValueError("Guide data does not match the wage edition")
        wages.update(part["occupations"])
    selected = [code for code in examples if code in wages and code in index["occupations"]]
    if not selected:
        raise ValueError("No configured guide occupations in the wage edition")
    national = next(rid for rid, region in index["regions"].items() if region["name"] == "Canada")
    directory = tool["result_directory"]["path"]
    canonical_base = "https://coolcode.ca" + tool["url"] if on_coolcode else ""
    paths = [directory]
    place_links = []
    for region_id, region in index["regions"].items():
        name = region["name"]
        geo = CAPITALS.get(name, name)
        if geo not in cpi["series"] or region_id == national:
            continue
        label = "Yukon" if name == "Yukon Territory" else name
        slug = label.lower().replace(" ", "-")
        path = directory + slug + "/"
        if path in paths:
            raise ValueError(f"Duplicate guide for {label}")
        paths.append(path)
        place_links.append((label, slug + "/"))
        base = {"region": region_id, "other": national, "cpi": geo}

        def calculator(params, fragment):
            return "../../?" + urlencode({**base, **params}) + "#" + fragment

        title = f"Wages and purchasing power in {label}"
        description = f"Compare Job Bank wage estimates for selected occupations in {label} with Canada, or check how much an hourly raise buys using CPI for {geo}."
        table_rows = []
        for code in selected:
            occupation = index["occupations"][code]["name"]
            link = anchor(calculator({"noc": code}, "wage-compare"), occupation)
            estimates = wages[code]
            table_rows.append(f'<tr><th scope="row">{link} <small>NOC {code}</small></th>'
                              f'<td><b class="cell-label" aria-hidden="true">{escape(label)}</b>{benchmark(estimates.get(region_id))}</td><td><b class="cell-label" aria-hidden="true">Canada</b>{benchmark(estimates.get(national))}</td></tr>')
        table = (f'<section><h2>What does the job pay?</h2><p>Gross wages in Canadian dollars from the {index["edition"]} Job Bank edition. '
                 'Choose a job to open both wage ranges and enter your own offer.</p>'
                 f'<div class="table-wrap"><table><caption>Selected occupations · median pay and source reference period</caption>'
                 f'<thead><tr><th scope="col">Occupation</th><th scope="col">{escape(label)}</th><th scope="col">Canada</th></tr></thead>'
                 f'<tbody>{"".join(table_rows)}</tbody></table></div></section>')

        series = cpi["series"][geo]
        months = sorted(m for m, obs in series.items() if obs["value"] is not None)
        if not months:
            raise ValueError(f"Missing CPI observations for {geo}")
        end = months[-1]
        start = f"{int(end[:4]) - 1}-{end[5:]}"
        cpi_text = ""
        if name in CAPITALS:
            cpi_text += f"<p>Job Bank wages cover {escape(label)}. The available CPI measures prices in {escape(geo.split(',')[0])} only.</p>"
        if start in months:
            first, last = series[start], series[end]
            factor = last["value"] / first["value"]
            link = anchor(calculator({"from": start, "to": end}, "raise-form"), "Compare your own raise for these months")
            flags = ", ".join(f'{month_label(m)}: {obs["flag"]}' for m, obs in ((start, first), (end, last)) if obs.get("flag"))
            cpi_text += (f'<p>An hour paid at <strong>$30.00</strong> in {month_label(start)} would need to pay '
                         f'<strong>{number(30 * factor)}</strong> in {month_label(end)} to buy the same average basket in {escape(geo)}.</p>'
                         f'<p>All-items CPI moved from {first["value"]} to {last["value"]} '
                         f'({(factor - 1) * 100:+.1f}%). Both index values use 2002=100. '
                         f'{escape(flags)}</p><p>{link}</p>')
        else:
            cpi_text += f'<p>CPI for {escape(geo)} is available through {month_label(end)}. The same month a year earlier has no published value.</p>'
        if name not in CAPITALS:
            basket = anchor(f"https://coolcode.ca/pantryprices/provinces/{slug}/",
                            f"See what butter, bread and eggs cost in {label}")
            cpi_text += f"<p>{basket}.</p>"
        prices = f'<section><h2>What hourly pay would keep up with prices?</h2>{cpi_text}</section>'
        regions = sorted((r["name"], rid) for rid, r in index["regions"].items()
                         if r["province"] == region["province"] and rid != region_id)
        links = [anchor(calculator({"noc": selected[0], "region": rid, "other": region_id}, "wage-compare"), n)
                 for n, rid in regions]
        local = (f'<section><h2>Compare an economic region with {escape(label)}</h2>'
                 f'<p>Start with {escape(index["occupations"][selected[0]]["name"].lower())}, then select any occupation.</p>'
                 f'<ul class="place-list">{"".join("<li>" + a + "</li>" for a in links)}</ul></section>') if links else ""
        data = (f'<section><h2>Sources and dates</h2><p>{anchor(index["dataset_url"], "ESDC Job Bank wage data")} · '
                f'{index["edition"]} release, downloaded {escape(index["checked_at"][:10])}. '
                'Each median applies to workers in that occupation and geography. The source reference period appears beside each estimate.</p>'
                f'<p>{anchor(CPI_TABLE, "Statistics Canada monthly all-items CPI")} · {escape(cpi["vectors"][geo])}, '
                f'downloaded {escape(cpi["checked_at"][:10])}. The example uses the average change in consumer prices within '
                f'{escape(geo)}. Household spending patterns can differ.</p>'
                f'<p>{anchor("https://coolcode.ca/inflation-basket/", "Compare changes in consumer prices over other periods")}</p></section>')
        back = '<p>' + anchor("../", "Browse all provinces and territories") + '</p>'
        comparisons = guide_links("../../") if region_id in PROVINCES else ""
        guide_page(stage, path, title, description, back + table + prices + local + comparisons + data, tool, canonical_base)
    if not place_links:
        raise ValueError("No matching wage and CPI geographies")
    cards = "".join(f"<li>{anchor(href, name)}</li>" for name, href in sorted(place_links))
    guide_page(stage, directory, "Canadian wages by province and territory",
               "Choose where you work to compare occupation wages with Canada and see what raise would keep up with local inflation.",
               f'<ul class="place-list">{cards}</ul><p>Wages cover the named province or territory. '
               'Territorial price comparisons use the capital city. The calculator opens with your chosen place and occupation.</p>' + guide_links('../'),
               tool, canonical_base)
    paths.extend(build_occupations(stage, tool, canonical_base, index, wages))
    if canonical_base:
        urls = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
        for p in paths:
            ET.SubElement(ET.SubElement(urls, "url"), "loc").text = canonical_base + p
        ET.ElementTree(urls).write(stage / "sitemap.xml", encoding="utf-8", xml_declaration=True)
