# Security, data-loss and editor regression suite. Each check prints PASS/FAIL.
# Usage: python tests/test_security_and_data_loss.py [event-first|event-after]
import sys
from harness import *
ORDER = sys.argv[1] if len(sys.argv) > 1 else 'event-first'
RESULTS = []
def check(name, ok, detail=''):
    RESULTS.append((name, bool(ok)))
    print(('PASS' if ok else 'FAIL'), name, ('| ' + str(detail)) if detail != '' else '')

with sync_playwright() as p:
    h = H(p, order=ORDER)

    # ---- B1/B5: v2 lock: stored hash is NOT a key; recovery survives password change ----
    h.reset([note('n1','Bank','IBAN-secret-CONTENT-12345')])
    pg = h.page(); open_note(pg,'Bank'); lock_via_ui(pg,'Str0ng-P@ssword-9876')
    st = h.store(pg)[0]
    out = pg.evaluate('''async () => { const n=(await chrome.storage.local.get('clipnote_notes')).clipnote_notes[0]; const b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
        try { const k=await crypto.subtle.importKey('raw',b(n.lock.hash),'AES-GCM',false,['decrypt']); await crypto.subtle.decrypt({name:'AES-GCM',iv:b(n.lock.wrapIv)},k,b(n.lock.wrappedKey)); return 'LEAK'; } catch(e){ return 'blocked'; } }''')
    check('B1 stored hash cannot unwrap the data key', out == 'blocked', out)
    check('B4 title does not leak content after locking (title was auto)', st['title'] in ('', 'Bank'), repr(st['title']))
    pg.click('#btn-recovery-toggle'); pg.fill('#recovery-question','pet?'); pg.fill('#recovery-answer','Rex'); pg.click('#btn-save-recovery'); pg.wait_for_timeout(1200)
    lock_via_ui(pg,'newpass-2'); pg.close()
    pg = h.page(); open_note(pg,'Bank')
    pg.click('#btn-recover-unlock'); pg.fill('#unlock-recovery-answer',' rex '); pg.click('#btn-recover-unlock'); pg.wait_for_timeout(1500)
    check('B5 recovery still works after password change', 'Recovery successful' in ' '.join(toasts(pg)) or pg.is_visible('#view-editor'), toasts(pg)[-1:])
    pg.close()

    # ---- B3: title derived from content never stored for locked note (popup quick capture -> lock) ----
    h.reset([])
    pop = h.page('popup.html'); pop.click('#btn-new-note'); pop.fill('#capture-content','MyBankPassword!2026'); pop.click('#btn-save-capture'); pop.wait_for_timeout(700); pop.close()
    pg = h.page(); open_note(pg,'MyBankPassword'); lock_via_ui(pg,'x1y2z3')
    s = h.store(pg)[0]
    check('B4b locked note title has no secret', 'MyBankPassword' not in s['title'], repr(s['title']))
    pg.close()
    pop = h.page('popup.html'); txt = pop.inner_text('#popup-notes-list'); check('B4c popup list does not show the secret', 'MyBankPassword' not in txt, txt[:50].replace('\n',' ')); pop.close()

    # ---- B6: lockout persists across popup sessions ----
    h.reset([note('n1','Pin','data')]); pg = h.page(); open_note(pg,'Pin'); lock_via_ui(pg,'1234','pin'); pg.close()
    pop = h.page('popup.html'); pop.locator('.cn-note-item').first.click()
    for i in range(6): pop.fill('#popup-unlock-secret','0000'); pop.click('#btn-popup-confirm-unlock'); pop.wait_for_timeout(450)
    pop.close()
    pop = h.page('popup.html'); pop.locator('.cn-note-item').first.click(); pop.fill('#popup-unlock-secret','1234'); pop.click('#btn-popup-confirm-unlock'); pop.wait_for_timeout(600)
    check('B6 lockout survives closing the popup', any('Too many' in x for x in toasts(pop)), toasts(pop)[-1:]); pop.close()

    # ---- D1 two tabs, password changed in A, B edits+saves -> still decryptable ----
    h.reset([note('n1','Shared','original text')])
    a = h.page(); open_note(a,'Shared'); lock_via_ui(a,'old-pass')
    b = h.page(); open_note(b,'Shared'); unlock(b,'old-pass')
    lock_via_ui(a,'new-pass'); b.wait_for_timeout(500)
    b.fill('#note-content','edited in tab B'); b.wait_for_timeout(1800)
    res = a.evaluate('''async () => { const n=(await ClipNote.getNotes())[0]; const out={};
      for (const pw of ['new-pass']) { try { out[pw]=await ClipNote.unlockNoteSession(structuredClone(n), pw, ClipNote.createLockSession()); } catch(e) { out[pw]='FAIL '+e.name+' '+(e.code||e.message); } } return out; }''')
    check('D1 note still opens with the new password after another tab saved', res.get('new-pass') in ('edited in tab B','original text'), res)
    a.close(); b.close()

    # ---- D2 external note while editor dirty is not deleted ----
    h.reset([note('n1','Editing','aaa')])
    bg = h.page('__bg.html'); pg = h.page(); open_note(pg,'Editing')
    pg.locator('#note-content').press_sequentially(' typing', delay=10)
    bg.evaluate("chrome.contextMenus.onClicked._a[0]({menuItemId:'clipnote-save-selection', selectionText:'QUICK SAVED FROM WEB', pageUrl:'https://example.com'}, {title:'Ex'})")
    bg.wait_for_timeout(300); pg.wait_for_timeout(1600)
    titles = [n['title'] for n in h.store(bg)]
    check('D2 quick-saved note survives editor autosave', 'QUICK SAVED FROM WEB' in titles and 'Editing' in titles, titles)
    check('D2b editor kept typed text', 'typing' in [n for n in h.store(bg) if n['title']=='Editing'][0]['content'])
    bg.close(); pg.close()
    # manual save, autosave off
    h.reset([note('n1','Editing','aaa')], settings={'autoSave':False})
    pg = h.page(); open_note(pg,'Editing'); pg.locator('#note-content').press_sequentially(' x')
    pop = h.page('popup.html'); pop.click('#btn-new-note'); pop.fill('#capture-title','FROM POPUP'); pop.click('#btn-save-capture'); pop.wait_for_timeout(600); pop.close()
    pg.click('#btn-save'); pg.wait_for_timeout(600)
    titles = [n['title'] for n in h.store(pg)]; check('D2c popup note survives manual save', 'FROM POPUP' in titles, titles); pg.close()

    # ---- D3 autosave OFF: leaving the editor asks, nothing silently lost ----
    for how in ('Escape','All Notes','Settings'):
        h.reset([note('n1','Draft','OLD'), note('n2','Other','zzz')], settings={'autoSave':False})
        pg = h.page(); open_note(pg,'Draft'); pg.fill('#note-content','NEW IMPORTANT TEXT')
        if how=='Escape': pg.keyboard.press('Escape')
        elif how=='All Notes': pg.click('#nav-all-notes')
        else: pg.click('#btn-settings-nav')
        pg.wait_for_timeout(400)
        asked = pg.is_visible('#unsaved-modal')
        if asked: pg.click('#btn-unsaved-save'); pg.wait_for_timeout(600)
        check(f'D3 {how}: unsaved dialog shown', asked)
        check(f'D3 {how}: text saved', h.store(pg)[0]['content'] == 'NEW IMPORTANT TEXT' if h.store(pg)[0]['id']=='n1' else any(n['content']=='NEW IMPORTANT TEXT' for n in h.store(pg)))
        pg.close()
    # cancel keeps editor open
    h.reset([note('n1','Draft','OLD')], settings={'autoSave':False}); pg = h.page(); open_note(pg,'Draft'); pg.fill('#note-content','keep me'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    pg.click('#btn-unsaved-cancel'); pg.wait_for_timeout(200)
    check('D3b cancel stays in editor with text', pg.is_visible('#view-editor') and pg.input_value('#note-content')=='keep me'); pg.close()

    # ---- D4 typing during an in-flight save is kept (stays dirty + saved by next autosave) ----
    h.reset([note('n1','Race','')]); pg = h.page(); open_note(pg,'Race')
    pg.evaluate('''() => { const t=document.getElementById('note-content'); t.value='first'; t.dispatchEvent(new Event('input'));
        document.getElementById('btn-save').click(); t.value='first + typed during save'; t.dispatchEvent(new Event('input')); }''')
    pg.wait_for_timeout(2600)
    check('D4 text typed during save is persisted', h.store(pg)[0]['content'] == 'first + typed during save', h.store(pg)[0]['content']); pg.close()

    # ---- D5 emptying an EXISTING note and pressing Back does not delete it ----
    h.reset([note('n1','Keep me','important')]); pg = h.page(); open_note(pg,'Keep me'); pg.fill('#note-title',''); pg.fill('#note-content',''); pg.click('#btn-back'); pg.wait_for_timeout(700)
    check('D5 existing note not deleted', len(h.store(pg)) == 1, len(h.store(pg))); pg.close()
    # fresh pristine new note IS discarded
    h.reset([]); pg = h.page(); pg.click('#btn-new-note-header'); pg.wait_for_timeout(700); pg.click('#btn-back'); pg.wait_for_timeout(600)
    check('D5b pristine new note discarded', len(h.store(pg)) == 0, len(h.store(pg))); pg.close()

    # ---- D6 popup: Esc on tag dialog keeps the draft ----
    h.reset([]); pop = h.page('popup.html'); pop.click('#btn-new-note'); pop.fill('#capture-title','My title'); pop.fill('#capture-content','a long text the user wrote')
    pop.click('#btn-capture-add-tag'); pop.locator('#popup-tag-input').press('Escape'); pop.wait_for_timeout(250)
    check('D6 popup draft kept after Esc on tag dialog', pop.is_visible('#quick-capture') and pop.input_value('#capture-content')=='a long text the user wrote' and not pop.is_visible('#popup-tag-modal'))
    # draft restore after popup closes
    pop.wait_for_timeout(400); pop.close()
    pop = h.page('popup.html'); pop.wait_for_timeout(300)
    check('D6b draft restored when popup reopens', pop.is_visible('#quick-capture') and pop.input_value('#capture-content')=='a long text the user wrote', pop.input_value('#capture-content') if pop.is_visible('#quick-capture') else 'capture hidden')
    # Esc with draft -> confirm, not silent discard
    pop.keyboard.press('Escape'); pop.wait_for_timeout(200)
    check('D6c Esc on capture asks before discarding', pop.is_visible('#popup-confirm-modal'))
    pop.close()

    # ---- D7 popup double click save ----
    h.reset([]); pop = h.page('popup.html'); pop.click('#btn-new-note'); pop.fill('#capture-title','Once'); pop.dblclick('#btn-save-capture'); pop.wait_for_timeout(900)
    check('D7 double click creates one note', len(h.store(pop)) == 1, [n['title'] for n in h.store(pop)]); pop.close()

    # ---- D8 remove lock keeps unsaved edits ----
    h.reset([note('n1','L','v1')], settings={'autoSave':False}); pg = h.page(); open_note(pg,'L'); lock_via_ui(pg,'pw-123456'); pg.fill('#note-content','v2 unsaved edit'); pg.click('#btn-remove-lock'); pg.wait_for_timeout(900)
    check('D8 unsaved edit kept when removing the lock', h.store(pg)[0]['content']=='v2 unsaved edit' and not h.store(pg)[0]['lock']['enabled'], h.store(pg)[0]['content']); pg.close()

    # ---- D9 legacy lock + recovery (v1 data made with the ORIGINAL code) ----
    import json
    fx = json.load(open(pathlib.Path(__file__).resolve().parent / 'fixtures' / 'v1_notes.json'))
    legacy, enc_note = fx['legacy_lock'], fx['encrypted_note']
    h.reset([note('n1','Legacy','LEGACY SECRET CONTENT', lock=legacy), enc_note])
    pg = h.page()
    pg.fill('#list-search','LEGACY SECRET'); pg.wait_for_timeout(250)
    check('D9a search no longer matches locked legacy content', pg.locator('.cn-note-item').count()==0, pg.locator('.cn-note-item').count()); pg.fill('#list-search','')
    open_note(pg,'Legacy'); pg.click('#btn-recover-unlock'); pg.fill('#unlock-recovery-answer','ans'); pg.click('#btn-recover-unlock'); pg.wait_for_timeout(1500)
    check('D9 legacy recovery shows the real content (not empty)', pg.input_value('#note-content')=='LEGACY SECRET CONTENT', repr(pg.input_value('#note-content')))
    pg.close()
    pg = h.page(); open_note(pg,'Old enc'); pg.click('#btn-recover-unlock'); pg.fill('#unlock-recovery-answer','ans'); pg.click('#btn-recover-unlock'); pg.wait_for_timeout(1500)
    check('D9b v1 encrypted note + its recovery shows the real content', pg.input_value('#note-content')=='OLD ENCRYPTED SECRET', repr(pg.input_value('#note-content')))
    pg.close()
    pg = h.page(); open_note(pg,'Old enc'); unlock(pg,'oldpass')
    check('D9c v1 encrypted note opens with password', pg.input_value('#note-content')=='OLD ENCRYPTED SECRET', repr(pg.input_value('#note-content')))
    st = [n for n in h.store(pg) if n['id']=='e1'][0]
    check('D9d note upgraded to v2 lock on unlock', st['lock'].get('v')==2 and st['lock'].get('recovery') in (None,{}) and st['lock'].get('recoveryReset')==True, {k: st['lock'].get(k) for k in ('v','iter','recoveryReset')})
    pg.close()
    pg = h.page(); open_note(pg,'Legacy'); unlock(pg,'pw')
    st = [n for n in h.store(pg) if n['id']=='n1'][0]
    check('D9e legacy unencrypted note (short password) encrypted on unlock', st['lock']['encrypted'] and 'LEGACY' not in st['content'] and pg.input_value('#note-content')=='LEGACY SECRET CONTENT', st['lock'].get('encrypted'))
    check('D9f unusable legacy recovery dropped with notice flag', not st['lock'].get('recovery') and st['lock'].get('recoveryReset')==True)
    pg.close()
    print('page errors:', h.errors)
    h.close()
fails = [n for n, ok in RESULTS if not ok]
print(f'\n=== {ORDER}: {len(RESULTS)-len(fails)}/{len(RESULTS)} passed; FAILED: {fails}')
sys.exit(1 if fails else 0)
