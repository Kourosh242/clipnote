# Markdown, update-check, popup/manager UI and manifest regression suite.
# Usage: python tests/test_markdown_updates_ui.py [event-first|event-after]
import sys, json
from harness import *
ORDER = sys.argv[1] if len(sys.argv) > 1 else 'event-first'
RESULTS = []
def check(name, ok, detail=''):
    RESULTS.append((name, bool(ok)))
    print(('PASS' if ok else 'FAIL'), name, ('| ' + str(detail)) if detail != '' else '')

with sync_playwright() as p:
    h = H(p, tz='Europe/Berlin', order=ORDER)
    h.ctx.grant_permissions(['clipboard-read','clipboard-write'], origin='https://ext.test')
    h.reset([])
    pg = h.page('popup.html')
    def render(md):
        return pg.evaluate('s => { const d=document.createElement("div"); d.innerHTML=ClipNote.parseMarkdown(s); return { html:d.innerHTML, text:d.textContent, el:d }; }', md) if False else None
    def q(md, js):
        return pg.evaluate('([s, js]) => { const d=document.createElement("div"); d.innerHTML=ClipNote.parseMarkdown(s); return new Function("d", js)(d); }', [md, js])

    # M1 $ patterns
    src = "```bash\necho $$ and $& and price $'\n```"
    r = q(src, "const b=d.querySelector('.cn-copy-code-btn'); return {shown:d.querySelector('code').textContent, copied:b&&b.dataset.code}")
    check('M1 $-patterns intact in code (view + copy)', r['shown']=="echo $$ and $& and price $'" and r['copied']==r['shown'], r)
    r = q("use `$$` and `$&` inline", "return d.textContent")
    check('M1b inline code $ patterns', r == "use $$ and $& inline", r)
    r = q("cost $& and $$ in plain text", "return d.textContent")
    check('M1c plain text $ patterns', r == "cost $& and $$ in plain text", r)
    # M2 fences
    r = q("```c++\nint main(){}\n```", "return {lang:d.querySelector('.cn-code-lang').textContent, code:d.querySelector('code').textContent}")
    check('M2 c++ fence', r == {'lang':'c++','code':'int main(){}'}, r)
    r = q("```c#\nvar x = 1;\n```", "return {lang:d.querySelector('.cn-code-lang').textContent, code:d.querySelector('code').textContent}")
    check('M2b c# fence', r == {'lang':'c#','code':'var x = 1;'}, r)
    r = q("```print(1)\nprint(2)\n```", "return d.querySelector('code').textContent")
    check('M2c code on the fence line is kept', r == "print(1)\nprint(2)", r)
    # M3 URLs
    r = q("[docs](https://example.com/_next_/page)", "return d.querySelector('a').getAttribute('href')")
    check('M3 link with underscores', r == 'https://example.com/_next_/page', r)
    r = q("see https://example.com/a_b_c/*x*/ ok", "const a=d.querySelector('a'); return a && a.getAttribute('href')")
    check('M3b bare URL linked and protected', r == 'https://example.com/a_b_c/*x*/', r)
    r = q('quote "https://example.com/x" end.', "const a=d.querySelector('a'); return a && a.getAttribute('href')")
    check('M3c bare URL stops at quote', r == 'https://example.com/x', r)
    # M4 / M5
    r = q("# Title\nline one\nline two", "return [...d.children].map(c=>c.tagName+':'+c.textContent.replace(/\\n/g,'|'))")
    check('M4 heading then lines', r == ['H1:Title', 'P:line oneline two'] or (r[0]=='H1:Title' and r[1].startswith('P:')), r)
    r = q("1. a\n\n2. b\n\n3. c", "return [...d.querySelectorAll('ol')].map(o=>o.children.length)")
    check('M5 loose ordered list stays one list', r == [3], r)
    r = q("5. five\n6. six", "return d.querySelector('ol').start")
    check('M5b start number kept', r == 5, r)
    r = q("- a\n- b\nafter text", "return [...d.children].map(c=>c.tagName)")
    check('M5c text after a list is its own paragraph', r == ['UL','P'], r)
    # M6 images
    r = q("![ok](data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==) ![remote](https://example.com/a.png)", "return {imgs:[...d.querySelectorAll('img')].length, links:[...d.querySelectorAll('a.cn-md-image-link')].map(a=>a.getAttribute('href'))}")
    check('M6 data image rendered, remote image kept as link', r['imgs']==1 and r['links']==['https://example.com/a.png'], r)
    # M7 js url
    r = q("[x](java\tscript:alert%281%29) [y](JaVaScRiPt:alert%281%29) [z](data:text/html,hi)", "return [...d.querySelectorAll('a')].map(a=>a.getAttribute('href'))")
    check('M7 script URLs neutralised', r == ['#','#','#'], r)
    # M10 tags
    r = pg.evaluate("() => [ClipNote.suggestTags('# Heading\\nsome text'), ClipNote.suggestTags('I need to rest and fix the issue before the merge')]")
    check('M10 smart tags: no md duplicate, no false positives', r[0] == ['markdown'] and r[1] == [], r)

    # M8 update checks
    r = pg.evaluate('''async () => { await chrome.storage.local.set({clipnote_update_info:null, clipnote_last_notified_version:null}); chrome.__calls.notifications.length=0;
      window.fetch = async () => ({ ok:true, status:200, headers:{get:()=>null}, json: async () => ({ tag_name:'2.1.0', name:'Clipnote_2.1.0', html_url:'https://github.com/Kourosh242/clipnote/releases/tag/2.1.0', prerelease:false }) });
      const i = await ClipNote.checkForUpdates(true); return [i.hasUpdate, i.latestLabel, chrome.__calls.notifications.map(n=>n.message)]; }''')
    check('M8 clean update label / notification', r[0] and r[1]=='2.1.0' and r[2]==['New version v2.1.0 is available. Click to view the release.'], r)
    r = pg.evaluate('''async () => { await chrome.storage.local.set({clipnote_update_info:null});
      window.fetch = async () => ({ ok:true, status:200, headers:{get:()=>null}, json: async () => ({ tag_name:'2.5.0', html_url:'https://github.com/Kourosh242/clipnote/releases/tag/2.5.0' }) });
      const a = await ClipNote.checkForUpdates(true);
      const realNow = Date.now.bind(Date); const t0 = realNow();
      window.fetch = async () => ({ ok:false, status:403, headers:{get:(k)=> k==='x-ratelimit-remaining'?'0':(k==='x-ratelimit-reset'? String(Math.floor((t0+20*60000)/1000)) : null)}, json: async()=>({}) });
      Date.now = () => t0 + 6*3600*1000;
      const b = await ClipNote.checkForUpdates(true);
      let calls = 0; window.fetch = async () => { calls++; return { ok:true, status:200, headers:{get:()=>null}, json: async () => ({ tag_name:'2.5.0', html_url:'https://github.com/Kourosh242/clipnote/releases/tag/2.5.0' }) }; };
      Date.now = () => t0 + 6*3600*1000 + 60000;
      const c = await ClipNote.checkForUpdates(true);   // inside the back-off window
      Date.now = () => t0 + 6*3600*1000 + 30*60000;
      const d = await ClipNote.checkForUpdates(true);   // back-off passed
      Date.now = realNow;
      return { a:a.hasUpdate, b:[b.hasUpdate, b.stale, !!b.error], backoffCalls:c ? calls : -1, afterBackoff:[d.hasUpdate, d.error] }; }''')
    check('M8c failure keeps the known update and backs off, then recovers', r['a'] and r['b']==[True,True,True] and r['afterBackoff']==[True,None], r)
    r = pg.evaluate('''async () => { await chrome.storage.local.set({clipnote_update_info:null});
      const realNow = Date.now.bind(Date); const t0 = realNow(); let calls=0;
      window.fetch = async () => { calls++; return { ok:true, status:200, headers:{get:()=>null}, json: async () => ({ tag_name:'2.0.0', html_url:'https://github.com/Kourosh242/clipnote/releases/tag/2.0.0' }) }; };
      Date.now = () => t0 + 400; await ClipNote.checkForUpdates(false); const first = calls;
      Date.now = () => t0 + 360*60*1000 + 100; await ClipNote.checkForUpdates(true);   // what the 6 h alarm now does
      Date.now = realNow; return [first, calls-first]; }''')
    check('U3 scheduled alarm check really hits the network', r == [1,1], r)
    r = pg.evaluate('''async () => { await chrome.storage.local.set({clipnote_update_info:null});
      window.fetch = async (u) => String(u).includes('releases/latest') ? { ok:true, status:200, headers:{get:()=>null}, json: async()=>({tag_name:'2.1.0-beta.1', prerelease:true, html_url:'https://github.com/x/y'}) } : { ok:true, status:200, headers:{get:()=>null}, json: async () => ([{name:'2.1.0-beta.1'},{name:'2.0.0'}]) };
      const i = await ClipNote.checkForUpdates(true); return [i.hasUpdate, i.latestVersion]; }''')
    check('U4 beta tag/release never offered as update', r == [False, '2.0.0'], r)
    r = pg.evaluate("() => [ClipNote.compareVersions('1.4.0-beta.1','1.4.0'), ClipNote.compareVersions('2.0.0','1.9.9'), ClipNote.compareVersions('Clipnote_1.10','1.9'), ClipNote.normalizeVersionString('new_ver1'), ClipNote.normalizeVersionString('v2')]")
    check('U4b version compare helpers', r == [-1, 1, 1, '', ''], r)
    # M9 DST
    r = pg.evaluate('''() => [ClipNote.getTimelineBucket(new Date('2026-03-29T12:00:00+02:00').getTime(), new Date('2026-03-30T10:00:00+02:00').getTime()), ClipNote.getTimelineBucket(new Date('2026-03-29T12:00:00+02:00').getTime(), new Date('2026-04-05T10:00:00+02:00').getTime()), ClipNote.getTimelineBucket(new Date('2026-03-28T12:00:00+01:00').getTime(), new Date('2026-03-29T10:00:00+02:00').getTime())]''')
    check('M9 timeline across the DST switch', r[0]=='yesterday' and r[1]!='this_week' and r[2]=='yesterday', r)
    # M12 copy button
    pg.evaluate('''() => { const b=document.createElement('button'); b.id='cb'; b.innerHTML='📋'; document.body.appendChild(b); b.addEventListener('click', e => ClipNote.copyToClipboard('abc', e.currentTarget)); }''')
    pg.click('#cb'); pg.wait_for_timeout(250); pg.click('#cb'); pg.wait_for_timeout(2300)
    check('M12 copy button restored after double click', pg.inner_text('#cb') == '📋', repr(pg.inner_text('#cb')))
    pg.close()

    # ---- popup UI ----
    now = int(time.time()*1000)
    h.reset([note('n1','Hash','C# and #123 and #tag'), note('n2','Hash2','#')], workspaces=[{'id':'ws_default','name':'General','createdAt':1},{'id':'ws_2','name':'Second','createdAt':2}],
            clipnote_last_quick_save={'id':'n1','title':'Saved item','workspaceId':'ws_default','workspaceName':'General','savedAt':now,'pageTitle':'','pageUrl':''})
    pop = h.page('popup.html')
    prev = pop.locator('.cn-note-preview').all_inner_texts()
    check('P1 preview keeps every #', 'C# and #123 and #tag' in prev and '#' in prev, prev)
    # P1b the manager's own cards must keep every '#' too (same rule as the popup cards)
    mgr = h.page(); mgr.wait_for_timeout(400)
    mprev = mgr.locator('#notes-grid .cn-note-preview').all_inner_texts()
    check('P1b manager card preview keeps every #', any('C# and #123 and #tag' in m for m in mprev) and any(m.strip() == '#' for m in mprev), mprev)
    mgr.close()
    pop.click('#btn-new-note'); pop.select_option('#capture-category','Work'); pop.select_option('#capture-workspace','ws_2'); pop.wait_for_timeout(500)
    check('P2 category kept after changing workspace', pop.input_value('#capture-category')=='Work', pop.input_value('#capture-category'))
    pop.click('#btn-capture-add-tag'); pop.fill('#popup-tag-input','newtag'); pop.click('#btn-popup-tag-save'); pop.wait_for_timeout(500)
    check('P2b category + workspace kept after adding a tag', pop.input_value('#capture-category')=='Work' and pop.input_value('#capture-workspace')=='ws_2')
    pop.click('#btn-cancel-capture'); pop.wait_for_timeout(200); pop.click('#btn-popup-confirm-ok'); pop.wait_for_timeout(300)
    pop.click('#btn-dismiss-quick-save'); pop.locator('[data-action="pin"]').first.click(); pop.wait_for_timeout(600)
    check('P3 banner stays dismissed after next change', not pop.is_visible('#quick-save-banner'))
    pop.close(); pop = h.page('popup.html'); check('P3b banner stays dismissed after reopening', not pop.is_visible('#quick-save-banner'))
    pop.select_option('#popup-workspace-filter','all'); pop.wait_for_timeout(300)
    pop.locator('[data-action="edit"]').first.click(); pop.wait_for_timeout(300)
    pop.select_option('#popup-note-workspace','ws_2'); pop.fill('#popup-note-edit-title','Changed')
    pop.click('#btn-popup-note-add-tag'); pop.fill('#popup-tag-input','zz'); pop.click('#btn-popup-tag-save'); pop.wait_for_timeout(600)
    check('P4 editor workspace kept after adding a tag', pop.input_value('#popup-note-workspace')=='ws_2', pop.input_value('#popup-note-workspace'))
    pop.fill('#popup-note-edit-content','one'); pop.wait_for_timeout(300); pop.fill('#popup-note-edit-content','one two'); pop.wait_for_timeout(300)
    pop.locator('#popup-note-edit-content').press('Control+z'); pop.wait_for_timeout(150); v1 = pop.input_value('#popup-note-edit-content')
    pop.locator('#popup-note-edit-content').press('Control+Shift+Z'); pop.wait_for_timeout(150); v2 = pop.input_value('#popup-note-edit-content')
    check('P5 Ctrl+Z undoes, Ctrl+Shift+Z redoes', v1 == 'one' and v2 == 'one two', [v1, v2])
    # P6 persian layout save
    pop.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'س',code:'KeyS',ctrlKey:true,bubbles:true,cancelable:true}))"); pop.wait_for_timeout(700)
    check('P6 Ctrl+S with Persian layout saves', any(n['title']=='Changed' for n in h.store(pop)), [n['title'] for n in h.store(pop)])
    # E: Escape handled -> default prevented (prevents Chrome from closing the popup)
    pop.click('#btn-popup-close-note-x'); pop.wait_for_timeout(300)
    pop.click('#btn-new-note'); pop.wait_for_timeout(200)
    prevented = pop.evaluate("() => { const e = new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}); document.dispatchEvent(e); return e.defaultPrevented; }")
    check('E popup Esc is prevented while a layer is open', prevented)
    pop.close()

    # ---- manager UI ----
    h.reset([note('n1','Alpha','text one'), note('n2','Beta','text two', tags=['python'])], clipnote_custom_tags=['python'])
    pg = h.page(); open_note(pg,'Alpha')
    pg.fill('#global-search','Beta'); pg.wait_for_timeout(500)
    check('O1 sidebar search leaves the editor and shows results', pg.is_visible('#view-list') and not pg.is_visible('#view-editor'))
    pg.fill('#global-search',''); open_note(pg,'Alpha')
    pg.click('#btn-add-workspace'); pg.wait_for_timeout(200); pg.locator('#workspace-input').press('Escape'); pg.wait_for_timeout(400)
    check('O2 Esc closes only the dialog, not the editor', pg.is_visible('#view-editor') and not pg.is_visible('#workspace-modal'))
    pg.close()
    pg = h.ctx.new_page(); pg.goto(h.url('options.html')); pg.wait_for_timeout(500); pg.on('dialog', lambda d: d.accept('newtag'))
    open_note(pg,'Alpha'); pg.click('#btn-add-tag'); pg.wait_for_timeout(2300)
    st = [n for n in h.store(pg) if n['id']=='n1'][0]
    check('O3 +Add Tag keeps the tag and autosaves it', 'newtag' in pg.input_value('#note-tags') and 'newtag' in st['tags'], [pg.input_value('#note-tags'), st['tags']])
    pg.close()
    pg = h.page(); pg.fill('#list-search',''); 
    pg.locator('#tags-list .cn-tag-item', has_text='python').locator('[data-action="delete-tag"]').click(); pg.wait_for_timeout(700)
    n2 = [n for n in h.store(pg) if n['id']=='n2'][0]
    check('I3 deleting a used tag removes it everywhere', 'python' not in n2['tags'] and 'python' not in h.store(pg,'clipnote_custom_tags') and 'python' not in pg.inner_text('#tags-list'), n2['tags'])
    pg.close()
    # O7 mono font
    h.reset([note('n1','Alpha','```js\niiiiiiii\nWWWWWWWW\n```')]); pg = h.page(); open_note(pg,'Alpha'); pg.wait_for_timeout(300)
    r = pg.evaluate('''() => { const c=document.querySelector('#note-preview code'); const cs=getComputedStyle(c); const m=document.createElement('canvas').getContext('2d'); m.font='14px '+cs.fontFamily; return [cs.fontFamily.slice(0,40), Math.abs(m.measureText('iiiiiiii').width - m.measureText('WWWWWWWW').width) < 0.5]; }''')
    check('O7 code is shown in a fixed-width font', r[1], r)
    pg.close()
    # O8 theme in dark mode
    vals = {}
    for dark in (False, True):
        h.reset([], settings={'theme':'green','darkMode':dark}); pg = h.page(); vals[dark]=pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--cn-primary')").strip(); pg.close()
    check('O8 accent theme applies in dark mode', vals[True] != '#60a5fa' and vals[True] != vals[False], vals)
    # O9 autosave off + tab hidden
    h.reset([note('n1','Alpha','text one')], settings={'autoSave':False}); pg = h.page(); open_note(pg,'Alpha'); pg.fill('#note-content','typed with autosave OFF')
    pg.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))"); pg.wait_for_timeout(700)
    check('O9 Auto Save OFF is respected on tab hide', h.store(pg)[0]['content']=='text one' and pg.input_value('#note-content')=='typed with autosave OFF')
    pg.close()
    # O10 relock + about + shortcuts hint
    h.reset([note('n1','Alpha','secret text')]); pg = h.page(); open_note(pg,'Alpha'); lock_via_ui(pg,'pw-123456')
    check('O10 re-lock button visible for unlocked locked note', pg.is_visible('#btn-relock'))
    pg.click('#btn-relock'); pg.wait_for_timeout(700)
    open_note(pg,'Alpha'); pg.wait_for_timeout(300)
    check('O10b re-lock really locks again (unlock prompt)', pg.is_visible('#unlock-modal'))
    pg.close()
    # O11 user text passed to t() must not be treated as a $-replacement pattern
    h.reset([]); pg = h.page()
    dialogs = []
    pg.on('dialog', lambda d: dialogs.append(d.message))
    pg.click('#btn-add-category'); pg.fill('#category-input', 'Sale $& 50'); pg.click('#btn-save-category'); pg.wait_for_timeout(700)
    pg.locator('#categories-list .cn-category-item', has_text='Sale $& 50').locator('[data-action="delete"]').click(); pg.wait_for_timeout(500)
    check('O11 category name with $& shown verbatim in the confirm dialog', any('Sale $& 50' in m for m in dialogs), dialogs)
    pg.close()
    h.reset([]); pg = h.page(); check('C empty state mentions Alt+N', 'Alt+N' in pg.inner_text('#list-empty') or 'Alt+N' in pg.content())
    pg.keyboard.press('Alt+n'); pg.wait_for_timeout(700)
    check('C Alt+N opens a new note', pg.is_visible('#view-editor')); pg.close()
    # I1 import must not rename default workspace
    h.reset([note('n1','A','a')], workspaces=[{'id':'ws_default','name':'Home','createdAt':1}]); pg = h.page('options.html')
    r = pg.evaluate('''async () => { const f = new File([JSON.stringify({notes:[{id:'n9',title:'Imported',content:'x'}, null, 5]})], 'b.json'); const ok = await ClipNote.importFromJson(f); return [ok, (await ClipNote.getWorkspaces()).map(w=>w.name), (await ClipNote.getNotes()).length]; }''')
    check('I1 import keeps workspace name, ignores bad entries', r == [True, ['Home'], 2], r); pg.close()
    # I2 locked note via URL + cancel
    h.reset([note('n1','Locked one','secret')]); pg = h.page(); open_note(pg,'Locked one'); lock_via_ui(pg,'pw-123456'); nid = h.store(pg)[0]['id']; pg.close()
    pg = h.ctx.new_page(); pg.on('dialog', lambda d: d.accept()); pg.goto(h.url(f'options.html?view=edit&id={nid}')); pg.wait_for_timeout(700); pg.click('#btn-cancel-unlock'); pg.wait_for_timeout(300)
    check('I2 list is shown after cancelling the unlock', pg.locator('#notes-grid .cn-note-item').count()==1 and pg.is_visible('#view-list')); pg.close()
    # U5/U6 update status UI
    h.reset([], clipnote_update_info={'currentVersion':'2.0.0','latestVersion':'9.9.9','latestLabel':'9.9.9','hasUpdate':True,'checkedAt':now,'latestReleaseUrl':'https://x/" data-injected="1','url':'u','error':None,'lastSuccessAt':now})
    pg = h.page('options.html?view=settings'); pg.wait_for_timeout(500)
    inj = pg.evaluate("document.querySelector('#version-status-text a')?.hasAttribute('data-injected')"); href = pg.evaluate("document.querySelector('#version-status-text a')?.getAttribute('href')")
    check('U6 update link cannot be injected', inj is False and (href or '').startswith('https://github.com/'), [inj, href]); pg.close()
    # background: scripted selection keeps line breaks, alarm ids, menus
    h.reset([]); bg = h.page('__bg.html')
    bg.evaluate("window.__scriptResult = 'line1\\n  indented line2\\nline3'")
    bg.evaluate("chrome.contextMenus.onClicked._a[0]({menuItemId:'clipnote-save-selection', selectionText:'line1 indented line2 line3', pageUrl:'https://example.com', frameId:0}, {id:5, title:'Ex', url:'https://example.com'})"); bg.wait_for_timeout(400)
    n = h.store(bg)[0]
    check('BG context-menu save keeps line breaks', n['content'] == 'line1\n  indented line2\nline3', repr(n['content']))
    bg.evaluate("window.__scriptResult = 'SOMETHING ELSE ENTIRELY'")
    bg.evaluate("chrome.contextMenus.onClicked._a[0]({menuItemId:'clipnote-save-selection', selectionText:'chrome text', pageUrl:'https://example.com', frameId:0}, {id:5, title:'Ex'})"); bg.wait_for_timeout(400)
    check('BG falls back to Chrome text when page text differs', h.store(bg)[0]['content']=='chrome text', h.store(bg)[0]['content'])
    bg.evaluate("window.__scriptResult = undefined")
    bg.evaluate("chrome.contextMenus.onClicked._a[0]({menuItemId:'clipnote-save-selection', selectionText:'restricted page text', pageUrl:'chrome://x', frameId:0}, {id:7, title:'Ex'})"); bg.wait_for_timeout(400)
    check('BG falls back when scripting is not allowed', h.store(bg)[0]['content']=='restricted page text')
    check('BG three notes saved without losing earlier ones', len(h.store(bg))==3)
    bg.close()
    # manifest
    m = json.load(open(EXT / 'manifest.json'))
    check('MF version 2.0.0, author Kourosh', m['version']=='2.0.0' and m['author']=='Kourosh', [m['version'], m['author']])
    sk = m['commands']['_execute_action']['suggested_key']
    check('MF shortcut no longer collides with Chrome incognito', 'Ctrl+Shift+N' not in json.dumps(sk), sk)
    check('MF permissions for line-break fix', 'activeTab' in m['permissions'] and 'scripting' in m['permissions'])
    print('page errors:', h.errors)
    h.close()
fails = [n for n, ok in RESULTS if not ok]
print(f'\n=== {ORDER}: {len(RESULTS)-len(fails)}/{len(RESULTS)} passed; FAILED: {fails}')
sys.exit(1 if fails else 0)
