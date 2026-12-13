# Popup unlock / edit flow and the automatic upgrade of notes locked by ClipNote 1.3.3.
import os, pathlib
import harness as HM
from harness import *
RESULTS=[]
def check(name, ok, detail=''):
    RESULTS.append((name, bool(ok))); print(('PASS' if ok else 'FAIL'), name, ('| '+str(detail)) if detail!='' else '')
with sync_playwright() as p:
    import json
    enc = json.load(open(pathlib.Path(__file__).resolve().parent / 'fixtures' / 'v1_notes.json'))['encrypted_note']
    h = HM.H(p); h.reset([enc])
    pop = h.page('popup.html')
    check('P-L1 locked v1 note: card shows no content', 'OLD ENCRYPTED SECRET' not in pop.inner_text('#popup-notes-list'))
    pop.locator('.cn-note-item').first.click(); pop.fill('#popup-unlock-secret','oldpass'); pop.click('#btn-popup-confirm-unlock'); pop.wait_for_timeout(1500)
    check('P-L2 popup unlock opens the note', 'OLD ENCRYPTED SECRET' in pop.inner_text('#popup-note-view-content'), pop.inner_text('#popup-note-view-content')[:40])
    st = h.store(pop)[0]
    check('P-L3 popup unlock upgraded the lock to v2 (recovery reset)', st['lock'].get('v')==2 and st['lock'].get('recoveryReset')==True and not st['lock'].get('recovery'), {k: st['lock'].get(k) for k in ('v','recoveryReset')})
    old_cipher = st['content']
    pop.click('#btn-popup-close-note-x'); pop.wait_for_timeout(200); pop.locator('[data-action="edit"]').first.click(); pop.wait_for_timeout(300); pop.fill('#popup-note-edit-content','EDITED IN POPUP'); pop.click('#btn-popup-save-note'); pop.wait_for_timeout(1500)
    st = h.store(pop)[0]
    check('P-L4 edit saved encrypted (ciphertext changed, no plaintext)', st['content']!=old_cipher and 'EDITED' not in st['content'])
    pop.close()
    pg = h.page(); open_note(pg,'Old enc'); unlock(pg,'oldpass')
    check('P-L5 manager sees popup edit after unlock', pg.input_value('#note-content')=='EDITED IN POPUP', pg.input_value('#note-content'))
    pg.close()
    # locked note keeps a neutral title when its title field is cleared in the popup
    pop = h.page('popup.html'); pop.locator('.cn-note-item').first.click(); pop.fill('#popup-unlock-secret','oldpass'); pop.click('#btn-popup-confirm-unlock'); pop.wait_for_timeout(1500)
    pop.click('#btn-popup-close-note-x'); pop.wait_for_timeout(200); pop.locator('[data-action="edit"]').first.click(); pop.wait_for_timeout(300); pop.fill('#popup-note-edit-title',''); pop.click('#btn-popup-save-note'); pop.wait_for_timeout(1200)
    check('P-L6 cleared title of a locked note does not become its content', h.store(pop)[0]['title'] in ('Locked Note',), h.store(pop)[0]['title'])
    print('errors', h.errors); h.close()
f=[n for n,ok in RESULTS if not ok]; print(f'=== {len(RESULTS)-len(f)}/{len(RESULTS)} passed; FAILED: {f}')
import sys; sys.exit(1 if f else 0)
