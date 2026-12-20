"""End-to-end tests for the static app, using synthetic data only."""
import json
import os
import pathlib
import threading
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

ROOT = pathlib.Path(__file__).resolve().parent
KEY = 'lknzmzd.autoguard.v1'
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}'
legacy = {
    'version': 1,
    'vehicles': [{'id':'old','name':'Legacy car','odometer':1000}],
    'expenses': [{'id':'expense-old','vehicleId':'old','date':'2026-01-03','category':'Maintenance','cents':12000,'note':'Legacy service'}],
    'fuel': [{'id':'fuel-old','vehicleId':'old','date':'2026-01-01','odometer':1500,'milliliters':50000,'cents':8000,'full':True}],
    'reminders': [{'id':'reminder-old','vehicleId':'old','title':'Legacy reminder','dueDate':'2026-01-31','dueKm':None,'done':False}]
}
try:
    with sync_playwright() as pw:
        path = os.environ.get('CHROMIUM_PATH')
        browser = pw.chromium.launch(**({'executable_path':path} if path else {}))
        context = browser.new_context(viewport={'width':1365,'height':1000}, accept_downloads=True)
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d:d.accept())
        page.goto(url)
        def click(text): page.get_by_role('button',name=text,exact=True).click()
        def view(name): page.locator('nav').get_by_role('button',name=name,exact=True).click()
        def fill(form,**fields):
            for name,value in fields.items():
                target=page.locator(f'#{form} [name="{name}"]')
                if name in ('category',): target.select_option(value)
                elif isinstance(value,bool): target.set_checked(value)
                else: target.fill(str(value))
        def save(form): page.locator(f'#{form} [type=submit]').click()
        def data(): return page.evaluate(f'JSON.parse(localStorage.getItem("{KEY}"))')
        def check(name): print('PASS '+name,flush=True)
        expect(page.locator('#workspace')).not_to_be_visible()
        fill('vehicle',name='Test vehicle',odometer=100); save('vehicle')
        expect(page.locator('#metrics')).to_contain_text('100 km')
        check('empty garage and vehicle creation')
        # Import using file picker plus confirmation.
        page.locator('#import').set_input_files({'name':'legacy.json','mimeType':'application/json','buffer':json.dumps(legacy).encode()})
        expect(page.locator('#notice')).to_contain_text('Backup imported')
        assert data()['version']==3 and data()['vehicles'][0]['odometer']==1500
        check('v1 backup migrated with preserved mileage')
        page.locator('#month').fill('2026-01')
        expect(page.locator('#monthlyTotal')).to_contain_text('€200.00')
        view('Maintenance')
        expect(page.locator('#services')).to_contain_text('Legacy service')
        click('Log service')
        fill('expense',date='2026-01-04',category='Maintenance',amount='20,50',note='Oil service',serviceKm=1600,workshop='Test garage');save('expense')
        expect(page.locator('#expenses')).to_contain_text('Oil service')
        row=page.locator('#expenses li').filter(has_text='Oil service')
        row.get_by_role('button',name='Edit').click()
        fill('expense',amount='25.75');save('expense')
        assert [x['cents'] for x in data()['expenses'] if x['note']=='Oil service']==[2575]
        view('Overview');expect(page.locator('#monthlyTotal')).to_contain_text('€225.75')
        check('service record edits and no double-counted costs')
        view('Maintenance');expect(page.locator('#services')).to_contain_text('Test garage')
        fill('reminder',title='Recurring oil',dueDate='2026-01-31',dueKm=1600,repeat=True,repeatMonths=1,repeatKm=1000);save('reminder')
        page.locator('#reminders li').filter(has_text='Recurring oil').get_by_role('button',name='Complete').click()
        expect(page.locator('#notice')).to_contain_text('next reminder scheduled')
        rs=[x for x in data()['reminders'] if x['title']=='Recurring oil'];assert len(rs)==2 and sum(x['done'] for x in rs)==1
        assert [x['dueKm'] for x in rs if not x['done']]==[2600]
        page.locator('#reminderFilter').select_option('Completed')
        expect(page.locator('#reminders')).to_contain_text('Recurring oil')
        assert page.locator('#reminders button').filter(has_text='Reopen').count()==0
        check('recurring reminder completion and history')
        page.locator('#reminderFilter').select_option('open')
        page.locator('#reminders li').filter(has_text='Legacy reminder').get_by_role('button',name='Complete').click()
        page.locator('#reminderFilter').select_option('Completed')
        page.locator('#reminders li').filter(has_text='Legacy reminder').get_by_role('button',name='Reopen').click()
        assert next(r for r in data()['reminders'] if r['id']=='reminder-old')['done'] is False
        check('one-time reminder reopen')
        view('Fuel')
        fill('fuel',date='2026-01-10',odometer=2000,liters=50,amount=80,full=True);save('fuel')
        view('Overview');expect(page.locator('#metrics')).to_contain_text('10.00 L/100 km')
        view('Fuel')
        page.locator('#fuelList li').filter(has_text='2,000 km').get_by_role('button',name='Delete').click()
        assert data()['vehicles'][0]['odometer']==2000
        check('fuel economy and odometer preserved after log deletion')
        view('Finance')
        expect(page.locator('#financeResults')).to_contain_text('Save an ownership profile')
        fill('financeProfile',purchaseDate='2026-01-01',purchaseKm=1000,purchasePrice=10000,valuationDate='2026-01-31',valuationKm=2000,estimatedValue=8500)
        save('financeProfile')
        expect(page.locator('#financeResults')).to_contain_text('€1,725.75')
        assert data()['vehicles'][0]['finance']['valueCents']==850000
        click('Edit vehicle');fill('vehicle',name='Renamed legacy vehicle',odometer=2000);save('vehicle')
        assert data()['vehicles'][0]['finance']['purchaseCents']==1000000
        check('ownership profile and historical cost survive vehicle edit')
        fill('scenario',months=36,saleNow=7000,keepEnd=4000,keepMonthly=200,keepOneOff=1000,replacementPrice=14000,replacementEnd=9000,replacementMonthly=150,replacementOneOff=500)
        save('scenario')
        expect(page.locator('#scenarioResults')).to_contain_text('Replacing costs €300.00 less')
        fill('scenario',replacementMonthly=300)
        expect(page.locator('#scenarioResults')).to_contain_text('Inputs changed')
        save('scenario');expect(page.locator('#scenarioResults')).to_contain_text('Keeping costs')
        check('forward economic scenario recalculation')
        fill('vehicle',name='Second vehicle',odometer=25);save('vehicle')
        view('Finance')
        expect(page.locator('#financeResults')).to_contain_text('Save an ownership profile')
        expect(page.locator('#scenarioResults')).to_contain_text('Enter both scenarios')
        expect(page.locator('#vehicleComparison')).to_contain_text('Renamed legacy vehicle')
        expect(page.locator('#vehicleComparison')).to_contain_text('Second vehicle')
        check('finance isolation and garage comparison')
        view('Overview');expect(page.locator('#monthlyTotal')).to_contain_text('€0.00')
        page.locator('#active').select_option('old');expect(page.locator('#monthlyTotal')).to_contain_text('€225.75')
        check('vehicle isolation and switching')
        with page.expect_download() as info: click('Export backup')
        with TemporaryDirectory() as tmp:
            target=pathlib.Path(tmp)/'backup.json'; info.value.save_as(target);assert json.loads(target.read_text())==data()
        check('backup export')
        page.reload();expect(page.locator('#active')).to_have_value('old')
        assert data()['vehicles'][0]['odometer']==2000
        assert data()['vehicles'][0]['finance']['purchaseCents']==1000000
        check('financial profile persists after reload')
        # A stale tab must not overwrite a newer write.
        other=context.new_page();other.goto(url)
        other.locator('#vehicle [name=name]').fill('Third vehicle');other.locator('#vehicle [name=odometer]').fill('10');other.locator('#vehicle [type=submit]').click()
        fill('vehicle',name='Stale attempt',odometer=20);save('vehicle')
        expect(page.locator('#notice')).to_contain_text('Reload before saving')
        assert not any(v['name']=='Stale attempt' for v in data()['vehicles'])
        other.close();page.reload();check('stale tab write rejected')
        page.locator('#month').fill('2026-01');view('Overview')
        if os.environ.get('AUTOGUARD_SCREENSHOT'): page.screenshot(path=os.environ['AUTOGUARD_SCREENSHOT'],full_page=True)
        for width in (390,320):
            page.set_viewport_size({'width':width,'height':844})
            for name in ('Overview','Expenses','Fuel','Maintenance','Finance'):
                view(name)
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),f'Horizontal overflow: {name} {width}px'
        check('all five views fit mobile widths')
        assert not errors,errors
        check('no uncaught browser errors')
        browser.close()
finally:
    server.shutdown()
