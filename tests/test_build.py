import json
import re
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import ROOT, build, metadata


class BuildTests(unittest.TestCase):
    profiles = {
        "21234": "occupations/web-developers-21234/",
        "21232": "occupations/software-developers-21232/",
        "11100": "occupations/accountants-11100/",
        "72200": "occupations/electricians-72200/",
    }

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        shutil.copytree(ROOT / "web", self.root / "web")
        shutil.copyfile(ROOT / "tool.json", self.root / "tool.json")
        shutil.copyfile(ROOT / "README.md", self.root / "README.md")

    def edit(self, **changes):
        tool = json.loads((self.root / "tool.json").read_text())
        tool.update(changes)
        (self.root / "tool.json").write_text(json.dumps(tool))

    def test_build_is_scoped_to_web_and_escapes_metadata(self):
        (self.root / "private.txt").write_text("must not publish")
        self.edit(title='<img src=x onerror="bad()">')
        build(self.root)
        page = (self.root / "dist/index.html").read_text()
        self.assertIn('&lt;img', page)
        self.assertNotIn('<img', page)
        self.assertNotIn('{{', page)
        self.assertRegex(page, r'href="\./style\.css\?v=[a-f0-9]{16}"')
        self.assertFalse((self.root / "dist/private.txt").exists())
        self.assertTrue((self.root / "dist/.nojekyll").exists())

    def test_guide_sitemap_and_missing_cpi_base(self):
        from xml.etree.ElementTree import parse
        cpi_path = self.root / 'web/data/cpi.json'
        cpi = json.loads(cpi_path.read_text())
        series = cpi['series']['Ontario']
        latest = max(month for month, obs in series.items() if obs['value'] is not None)
        previous_year = f"{int(latest[:4]) - 1}-{latest[5:]}"
        series[previous_year]['value'] = None
        cpi_path.write_text(json.dumps(cpi))
        build(self.root)
        dist = self.root / 'dist'
        locations = [node.text for node in parse(dist / 'sitemap.xml').iterfind('.//{*}loc')]
        self.assertEqual(len(locations), len(set(locations)))
        base = 'https://coolcode.ca/wagewindow/'
        self.assertEqual({url for url in locations if not url.startswith(base + 'places/')},
                         {base + path for path in self.profiles.values()})
        self.assertEqual(len(locations), 14 + len(self.profiles))
        for url in locations:
            page = dist / url.removeprefix('https://coolcode.ca/wagewindow/') / 'index.html'
            self.assertIn(f'<link rel="canonical" href="{url}">', page.read_text())
        ontario = (dist / 'places/ontario/index.html').read_text()
        self.assertIn('The same month a year earlier has no published value', ontario)
        self.assertNotIn('would need to pay', ontario)
        self.assertIn('https://coolcode.ca/pantryprices/provinces/ontario/', ontario)
        nunavut = (dist / 'places/nunavut/index.html').read_text()
        self.assertNotIn('/pantryprices/provinces/', nunavut)

    def test_occupation_guides_use_all_ten_provinces_and_matching_rows(self):
        build(self.root)
        dist = self.root / "dist"
        index = json.loads((dist / "data/index.json").read_text())
        titles = set()
        for noc, path in self.profiles.items():
            page = (dist / path / "index.html").read_text()
            titles.add(re.search(r"<title>(.*?)</title>", page)[1])
            self.assertEqual(page.count("<h1>"), 1)
            self.assertEqual(page.count("/assets/tool-finder.js"), 1)
            self.assertIn('rel="icon" href="../../slip.svg"', page)
            self.assertIn(index["occupations"][noc]["name"], page)
            self.assertIn(index["source_url"], page)
            self.assertIn(index["dataset_url"], page)
            for context, prefix in (("", "./"), ("places/", "../"), ("places/quebec/", "../../")):
                self.assertIn(f'href="{prefix}{path}"', (dist / context / "index.html").read_text())
            rows = json.loads((dist / f"data/{noc[0]}.json").read_text())["occupations"][noc]
            rendered = re.findall(r'<tr>\s*<th scope="row">(.*?)</tr>', page, re.S)
            self.assertEqual(len(rendered), 11)
            for rid in ("ER00", "ER10", "ER1110", "ER12", "ER13", "ER24", "ER35", "ER46", "ER47", "ER48", "ER59"):
                row = rows[rid]
                label = index["regions"][rid]["name"]
                html = next(x for x in rendered if label + "</" in x)
                if rid != "ER00":
                    self.assertIn(f"?noc={noc}&amp;region={rid}&amp;other=ER00", html)
                self.assertIn('class="track"', html)
                self.assertIn(row[5], page)
                self.assertIn(index["sources"][row[4]], page)
                for value in row[:3]:
                    self.assertIn(f"${value:.2f}", html)
        self.assertEqual(len(titles), len(self.profiles))

    def test_pay_grid_examples_match_the_offer_and_occupation(self):
        build(self.root)
        dist = self.root / "dist"
        def pay_links(path):
            return re.findall(r'<a href="https://coolcode\.ca/paygrid/([^"]*)">', path.read_text())
        self.assertEqual(pay_links(dist / "index.html"), ["ec-05/", "ec-06/", "as-05/", ""])
        self.assertEqual(pay_links(dist / "nurse-wages-halifax-lower-mainland.html"), ["nu-hos-03/"])
        for noc, path in self.profiles.items():
            expected = ["it-02/", "it-04/"] if noc in {"21232", "21234"} else []
            self.assertEqual(pay_links(dist / path / "index.html"), expected)

    def test_occupation_guide_quality_and_refresh_guards(self):
        index_path = self.root / "web/data/index.json"
        index = json.loads(index_path.read_text())
        index["quality_warnings"].append({"noc": "21234", "region": "ER59", "issue": "Review <estimate>"})
        index_path.write_text(json.dumps(index))
        build(self.root)
        guide = self.root / "dist" / self.profiles["21234"] / "index.html"
        existing = guide.read_text()
        self.assertIn("Review &lt;estimate&gt;", existing)
        self.assertNotIn("Review <estimate>", existing)
        data_path = self.root / "web/data/2.json"
        data = json.loads(data_path.read_text())
        row = data["occupations"]["21234"]["ER59"]
        for key, value in ((0, None), (2, 0), (3, 1), (5, "2021")):
            original, row[key] = row[key], value
            data_path.write_text(json.dumps(data))
            with self.assertRaisesRegex(ValueError, "21234 in ER59"):
                build(self.root)
            self.assertEqual(guide.read_text(), existing)
            row[key] = original

    def test_assets_share_version_and_change_with_data(self):
        build(self.root)
        page=(self.root/'dist/index.html').read_text()
        version=re.search(r'app\.mjs\?v=([a-f0-9]{16})',page).group(1)
        app=(self.root/'dist/app.mjs').read_text()
        self.assertIn("'./model.mjs?v="+version+"'",app)
        self.assertIn("'./config.json?v="+version+"'",app)
        build(self.root)
        self.assertEqual(page,(self.root/'dist/index.html').read_text())
        data=next((self.root/'web/data').glob('*.json'))
        data.write_text(data.read_text()+'\n')
        build(self.root)
        self.assertNotIn('app.mjs?v='+version,(self.root/'dist/index.html').read_text())

    def test_reporting_is_scoped_to_initialized_coolcode_tools(self):
        for owner, slug, enabled in [
            ("jsdyer", "coolcode-tool-template", False),
            ("another-owner", "my-tool", False),
            ("jsdyer", "my-tool", True),
        ]:
            with self.subTest(owner=owner, slug=slug):
                self.edit(id=slug, url=f"/{slug}/", source=f"https://github.com/{owner}/{slug}")
                build(self.root)
                page = (self.root / "dist/index.html").read_text()
                self.assertEqual('/assets/tool-metrics.js' in page, enabled)
                self.assertEqual(f'https://coolcode.ca/report/?tool={slug}' in page, enabled)
                self.assertNotIn("{{", page)

    def test_url_matches_tool_id(self):
        self.edit(url="/different/")
        with self.assertRaises(ValueError): metadata(self.root)

    def test_requires_a_source_sentence_and_a_guide_note(self):
        (self.root / "README.md").write_text("# A tool")
        with self.assertRaisesRegex(ValueError, "README note"):
            metadata(self.root)
        self.edit(data_info={"mode": "local", "detail": ""})
        with self.assertRaisesRegex(ValueError, "homepage card"):
            metadata(self.root)

    def test_browser_access_is_explicit(self):
        self.edit(access="install")
        with self.assertRaisesRegex(ValueError, "immediately usable"):
            metadata(self.root)

    def test_failed_build_keeps_existing_output(self):
        build(self.root)
        existing = (self.root / "dist/index.html").read_bytes()
        self.edit(source="javascript:bad()")
        with self.assertRaises(ValueError): build(self.root)
        self.assertEqual((self.root / "dist/index.html").read_bytes(), existing)


if __name__ == "__main__": unittest.main()
