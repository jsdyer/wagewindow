"""Exercise the built application at its project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json,os,shutil,tempfile,threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def main():
 index=json.loads((ROOT/'web/data/index.json').read_text());all_rows={}
 for shard in index['shards']:all_rows.update(json.loads((ROOT/f'web/data/{shard}.json').read_text())['occupations'])
 annual_noc,annual_region,annual_row=next((noc,rid,row) for noc,regions in all_rows.items() for rid,row in regions.items() if row[3]==1 and row[1] is not None and rid=='ER00')
 annual_title=index['occupations'][annual_noc]['name'];annual_median=annual_row[1]
 screenshots=ROOT/'browser-checks';screenshots.mkdir(exist_ok=True)
 with tempfile.TemporaryDirectory() as temporary:
  shutil.copytree(ROOT/'dist',Path(temporary)/'wagewindow')
  server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=temporary));threading.Thread(target=server.serve_forever,daemon=True).start()
  try:
   with sync_playwright() as p:
    options={}
    executable=os.environ.get('CHROMIUM_PATH')
    if executable:options['executable_path']=executable
    browser=p.chromium.launch(**options)
    page=browser.new_page(viewport={'width':1280,'height':1000});errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/vacancywindow/data/wage-context.json',lambda route:route.fulfill(json={
        'period':'2026-07','rates':[['2021S05001250','Halifax, Nova Scotia',2.4,'A'],
            ['2021S05005920','Lower Mainland-Southwest, British Columbia',2.5,'B']]}))
    page.goto(f'http://127.0.0.1:{server.server_port}/wagewindow/')
    page.locator('#wages tr').first.wait_for()
    assert page.locator('#region-a option').count()==index['region_count']
    assert page.locator('#occupation option').count()==index['occupation_count']
    assert 'Halifax' in page.locator('#comparison').inner_text()
    assert page.locator('link[rel=icon]').get_attribute('href')=='./slip.svg'
    assert page.locator('#comparison article').count()==2
    # Search the full dictionary by keyboard, with no private input in the public link.
    page.fill('#search','NOC 31301')
    page.locator('#matches li').first.wait_for()
    page.press('#search','ArrowDown')
    page.press('#search','Enter')
    page.locator('#wages tr').first.wait_for()
    assert page.input_value('#occupation')=='31301' and page.is_hidden('#suggestions')
    assert page.input_value('#search')==''
    page.fill('#offer','47.25')
    page.click('#show-marker')
    assert page.locator('#comparison .track i').count()==page.locator('#comparison .track').count()
    assert page.locator('#marker-toggle').get_attribute('aria-pressed')=='true'
    assert '47.25' in page.inner_text('#schedule')
    assert '47.25' not in page.get_attribute('#share-selection','href')
    page.click('#nearby')
    assert page.input_value('#order')=='near'
    page.select_option('#area','province')
    assert page.locator('#wages tr.place-row').count()==13
    assert page.locator('#wages .mini-bar').count()>0
    page.fill('#region-filter','Quebec')
    assert page.locator('#wages tr.place-row').count()==1
    page.click('[data-id="ER24"] .pick-a')
    assert page.input_value('#region-a')=='ER24'
    page.click('#copy-pay')
    assert page.input_value('#new-pay')=='47.25'
    page.wait_for_selector('#changes strong')
    assert page.locator('#changes strong').count()==4
    page.click('#reset-filter')
    page.select_option('#region-a','ER1250')
    page.click('#marker-toggle')
    assert page.locator('#comparison .track i').count()==0
    page.locator('#quick-jobs [data-noc="21232"]').click()
    page.locator('#wages tr').first.wait_for()
    # An illustrated shortcut clears a conflicting search but keeps the selected places and private pay.
    start=page.input_value('#occupation')
    page.set_viewport_size({'width':320,'height':820})
    page.fill('#offer','31.50')
    page.fill('#search','72200')
    page.locator('#quick-jobs [data-noc="31301"]').click()
    page.locator('#wages tr').first.wait_for()
    assert page.input_value('#occupation')=='31301' and page.input_value('#search')==''
    assert page.input_value('#region-a')=='ER1250' and page.input_value('#region-b')=='ER5920'
    assert page.locator('#quick-jobs [aria-pressed="true"]').get_attribute('data-noc')=='31301'
    page.click('#swap')
    assert page.input_value('#region-a')=='ER5920' and page.input_value('#region-b')=='ER1250'
    page.click('#national')
    assert page.input_value('#region-b')=='ER00' and page.locator('#national').is_disabled()
    assert page.input_value('#offer')=='31.50'
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.select_option('#region-b','ER5920')
    assert page.locator('#swap').is_disabled() and page.locator('#comparison .median-gap').count()==0
    page.select_option('#region-a','ER1250')
    page.select_option('#occupation',start)
    page.locator('#wages tr').first.wait_for()
    page.set_viewport_size({'width':1280,'height':1000})
    share=page.get_by_role('link',name='Link to these regions and occupation').get_attribute('href')
    from urllib.parse import parse_qs,urlsplit
    assert set(parse_qs(urlsplit(share).query))=={'noc','region','other'}
    page.locator('.vacancies a').wait_for()
    page.locator('#offer').fill('98012')
    page.locator('#plan-name').fill('private')
    onward=urlsplit(page.locator('.vacancies a').get_attribute('href'))
    assert onward.path=='/vacancywindow/'
    assert set(parse_qs(onward.query))=={'via','group','period','region','other','noc'}
    assert 'private' not in onward.query and '98012' not in onward.query
    page.locator('#region-b').select_option('ER1250')
    assert page.locator('.vacancies').count()==0
    page.locator('#region-b').select_option('ER5920')
    page.locator('.vacancies a').wait_for()
    for track in page.locator('#comparison .track').all():
     assert track.get_attribute('aria-hidden')=='true'
     assert track.evaluate("e => parseFloat(e.style.getPropertyValue('--median')) <= 100")
    page.locator('#comparison summary').first.focus()
    page.keyboard.press('Enter')
    assert page.locator('#comparison details a').first.get_attribute('href')==index['source_url']
    page.set_viewport_size({'width':320,'height':820})
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    page.set_viewport_size({'width':1280,'height':1000})
    page.locator('#search').fill(annual_noc)
    page.wait_for_function("document.querySelectorAll('#wages tr').length>0")
    page.locator('#region-a').select_option(annual_region)
    page.locator('#offer-unit').select_option('year');page.locator('#offer').fill(str(annual_median))
    assert 'CAD per year' in page.locator('#comparison').inner_text()
    assert f'${annual_median:,.2f}/year' in page.locator('#offer-summary').inner_text()
    page.locator('#plan-name').fill('<img src=x onerror=alert(1)>');page.locator('#save').click()
    assert page.locator('#saved article').count()==1;assert page.locator('img').count()==0
    page.locator('#offer-form a[href="#saved-plans"]').click()
    assert page.locator('#saved-plans').is_visible()
    page.reload();page.locator('#saved article').wait_for();assert annual_title in page.locator('#saved').inner_text()
    with page.expect_download() as event:page.locator('#export').click()
    path=Path(temporary)/'plans.json';event.value.save_as(path)
    exported=json.loads(path.read_text());assert exported['plans'][0]['regions'][0]['estimate']['annual'] is True
    page.locator('#clear').click();assert page.locator('#saved article').count()==0
    page.locator('#import').set_input_files(str(path));page.locator('#saved article').wait_for()
    # A later official edition may correct today's anomaly; never block that refresh.
    if index.get('quality_warnings'):
     warning=index['quality_warnings'][0]
     page.locator('#search').fill(warning['noc'])
     page.wait_for_function("document.querySelectorAll('#wages tr').length>0")
     page.locator('#region-a').select_option(warning['region'])
     assert 'Source quality warning' in page.locator('#comparison').inner_text()
     assert 'comparison unavailable' in page.locator('#offer-summary').inner_text()
    page.locator('#region-filter').fill('Halifax');assert page.locator('#wages tr').count()==1
    page.locator('#hours').fill('0');assert page.locator('#save').is_disabled()
    page.locator('#hours').fill('37.5')
    page.locator('#cpi-geo').select_option('Nova Scotia')
    page.locator('#old-pay').fill('30');page.locator('#new-pay').fill('30')
    assert 'purchasing power' in page.locator('#raise-result').inner_text()
    page.locator('#old-hours').fill('0');assert 'Enter a number' in page.locator('#raise-result').inner_text()
    page.locator('#old-hours').fill('37.5')
    page.screenshot(path=str(screenshots/'desktop.png'),full_page=True)
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    page.screenshot(path=str(screenshots/'mobile.png'),full_page=True)
    assert not errors,errors
    # Exercise the direct search landing page in a fresh browser context.
    case_page = browser.new_page(viewport={'width': 390, 'height': 844})
    case_page.route('https://**/*', lambda route: route.abort())
    case_page.goto(f'http://127.0.0.1:{server.server_port}/wagewindow/nurse-wages-halifax-lower-mainland.html')
    case_page.wait_for_function("() => {const q=s=>document.querySelector(s);return q('#occupation').value==='31301' && q('#region-a').value==='ER1250';}")
    assert case_page.locator('link[rel="canonical"]').get_attribute('href') == 'https://coolcode.ca/wagewindow/nurse-wages-halifax-lower-mainland.html'
    assert case_page.locator('h1').inner_text() in case_page.title()
    assert case_page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    case_page.goto(f'http://127.0.0.1:{server.server_port}/wagewindow/places/')
    case_page.get_by_role('link', name='Ontario', exact=True).click()
    assert case_page.locator('link[rel="canonical"]').get_attribute('href').endswith('/wagewindow/places/ontario/')
    assert case_page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    case_page.get_by_role('link', name='Registered nurses and registered psychiatric nurses', exact=True).click()
    case_page.wait_for_function("() => document.querySelector('#region-a').value==='ER35' && document.querySelector('#occupation').value==='31301' && document.querySelector('#wages tr')")
    assert case_page.locator('#region-b').input_value() == 'ER00'
    assert case_page.locator('#cpi-geo').input_value() == 'Ontario'
    case_page.goto(f'http://127.0.0.1:{server.server_port}/wagewindow/places/nunavut/')
    assert 'Iqaluit only' in case_page.locator('main').inner_text()
    case_page.get_by_role('link', name='Compare your own raise for these months').click()
    case_page.wait_for_function("() => document.querySelector('#cpi-to').value && document.querySelector('#cpi-geo').value==='Iqaluit, Nunavut'")
    assert case_page.locator('#cpi-from').input_value() == case_page.evaluate("new URLSearchParams(location.search).get('from')")
    assert case_page.locator('#cpi-to').input_value() == case_page.evaluate("new URLSearchParams(location.search).get('to')")
    case_page.goto(f'http://127.0.0.1:{server.server_port}/wagewindow/places/')
    case_page.get_by_role('link', name='Web developer wages', exact=True).click()
    for width in (1280,320):
        case_page.set_viewport_size({'width':width,'height':820})
        assert case_page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        assert case_page.locator('tbody tr').count()==11
        bars=case_page.locator('tbody .track').evaluate_all('bars => bars.map(b => b.offsetWidth)')
        assert min(bars)>100 and len(set(bars))==1
    case_page.get_by_role('link',name='British Columbia',exact=True).click()
    case_page.wait_for_function("() => document.querySelector('#wages tr') && document.querySelector('#cpi-geo').value==='British Columbia'")
    assert case_page.input_value('#occupation')=='21234'
    assert case_page.input_value('#region-a')=='ER59' and case_page.input_value('#region-b')=='ER00'
    page.goto(f'http://127.0.0.1:{server.server_port}/wagewindow/?via=vacancywindow&region=ER1250&other=ER0000')
    page.wait_for_function("document.querySelector('#status').textContent.includes('unavailable')")
    assert page.locator('#wage-compare').is_hidden()
    assert page.locator('.vacancies a').count()==0
    assert not errors,errors
    browser.close()
   print('Browser checks passed: subpath, source data, calculations, safe saved plans, reload, JSON export/import and mobile layout')
  finally:server.shutdown()
if __name__=='__main__':main()
