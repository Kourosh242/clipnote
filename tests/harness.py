import time, json, pathlib, mimetypes
from playwright.sync_api import sync_playwright

import os
HERE = pathlib.Path(__file__).resolve().parent
EXT = pathlib.Path(os.environ.get('CLIPNOTE_EXT', HERE.parent / 'extension'))
SHIM = (pathlib.Path(__file__).resolve().parent / 'shim.js').read_text()
CSP = json.loads((EXT/'manifest.json').read_text())['content_security_policy']['extension_pages']
BG = '<!doctype html><meta charset="utf-8"><body><script src="shared.js"></script><script src="/__is.js"></script><script src="background.js"></script></body>'

def _route(route):
    path = route.request.url.split('ext.test/',1)[1].split('?')[0]
    hdr = {'content-security-policy': CSP}
    if path == '__bg.html': return route.fulfill(body=BG, content_type='text/html', headers=hdr)
    if path == '__blank.html': return route.fulfill(body='<!doctype html>', content_type='text/html')
    if path == '__is.js': return route.fulfill(body='self.importScripts=()=>{};', content_type='text/javascript')
    f = EXT/path
    if not f.is_file(): return route.fulfill(status=404, body='')
    ct = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.woff2':'font/woff2','.png':'image/png'}.get(f.suffix,'application/octet-stream')
    route.fulfill(body=f.read_bytes(), content_type=ct+('; charset=utf-8' if f.suffix in ('.js','.css','.html') else ''), headers=hdr)

class H:
    def __init__(self, p, tz=None, order='event-first'):
        self.browser = p.chromium.launch()
        self.ctx = self.browser.new_context(viewport={'width':1280,'height':900}, timezone_id=tz)
        self.ctx.add_init_script(SHIM)
        self.ctx.route('https://ext.test/**', _route)
        self.errors = []
        self.order = order
    def url(self, path): return f'https://ext.test/{path}'
    def page(self, path='options.html', size=None):
        pg = self.ctx.new_page()
        if size: pg.set_viewport_size(size)
        elif path.startswith('popup'): pg.set_viewport_size({'width':420,'height':600})
        pg.on('pageerror', lambda e: self.errors.append(str(e)))
        pg.on('dialog', lambda d: d.accept())
        pg.goto(self.url(path)); pg.wait_for_timeout(500)
        return pg
    def reset(self, notes=None, settings=None, workspaces=None, **extra):
        pg = self.ctx.new_page(); pg.goto(self.url('__blank.html'))
        data = {
          'clipnote_notes': notes or [],
          'clipnote_settings': {**{'darkMode':False,'theme':'blue','fontSize':14,'autoSave':True,'defaultColor':'blue','animations':False,'sidebarCollapsed':False,'currentWorkspaceId':'ws_default','popupViewMode':'normal','fullViewMode':'overview','language':'en'}, **(settings or {})},
          'clipnote_categories': ['Work','Personal','Programming','Shopping','Ideas'],
          'clipnote_workspaces': workspaces or [{'id':'ws_default','name':'General','createdAt':1}],
          'clipnote_custom_tags': [],
          'clipnote_update_info': {'currentVersion':'2.0.0','latestVersion':'2.0.0','hasUpdate':False,'checkedAt':int(time.time()*1000),'error':None},
        }
        data.update(extra)
        pg.evaluate('([d,o]) => { localStorage.clear(); localStorage.setItem("__cnstore", JSON.stringify(d)); localStorage.setItem("__order", o); }', [data, self.order])
        pg.close()
    def store(self, pg, key='clipnote_notes'):
        return pg.evaluate('async k => (await chrome.storage.local.get(k))[k]', key)
    def close(self): self.browser.close()

def note(i, title, content, **kw):
    n = {'id':i,'title':title,'content':content,'tags':[],'category':'','color':'blue','isFavorite':False,'isPinned':False,
         'createdAt':int(time.time()*1000),'updatedAt':int(time.time()*1000),'workspaceId':'ws_default',
         'source':{'type':'manual','pageTitle':'','pageUrl':'','capturedAt':1}}
    n.update(kw); return n

def lock_via_ui(pg, password, ptype='password'):
    pg.click('#btn-change-lock' if pg.is_visible('#btn-change-lock') else '#btn-lock-note')
    pg.select_option('#lock-type', ptype)
    pg.fill('#lock-secret', password); pg.fill('#lock-confirm-secret', password)
    pg.click('#btn-save-lock'); pg.wait_for_timeout(1000)

def open_note(pg, title):
    pg.locator('#notes-grid .cn-note-item', has_text=title).first.click(); pg.wait_for_timeout(400)

def unlock(pg, password):
    pg.fill('#unlock-secret', password); pg.click('#btn-confirm-unlock'); pg.wait_for_timeout(1000)

def toasts(pg):
    return pg.locator('.cn-toast-message').all_inner_texts()
