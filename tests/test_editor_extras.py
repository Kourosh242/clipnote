# Conflict copies, paste-at-caret, remembered ignored suggestions, password policy message, update alarm.
import sys
from harness import *
ORDER = sys.argv[1] if len(sys.argv) > 1 else 'event-first'
RESULTS = []
def check(name, ok, detail=''):
    RESULTS.append((name, bool(ok)))
    print(('PASS' if ok else 'FAIL'), name, ('| ' + str(detail)) if detail != '' else '')

with sync_playwright() as p:
    h = H(p, order=ORDER)
    h.ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='https://ext.test')

    # X1 a note changed elsewhere while it is open is kept as a conflict copy, nothing is lost
    h.reset([note('n1', 'Shared doc', 'base text')])
    a = h.page(); open_note(a, 'Shared doc')
    other = h.page('popup.html')
    a.fill('#note-content', 'my edit from the manager')    # the editor is now dirty (auto-save pending)
    other.evaluate("""async () => { await ClipNote.patchNoteAtomic('n1', n => ({ ...n, content: 'EXTERNAL EDIT', updatedAt: Date.now() + 5000 })); }""")
    a.wait_for_timeout(2200)
    stored = h.store(a)
    contents = sorted(n['content'] for n in stored)
    check('X1 both versions survive (original + conflict copy)', contents == ['EXTERNAL EDIT', 'my edit from the manager'] and len(stored) == 2, contents)
    check('X1b the copy is labelled', any('conflict copy' in n['title'] for n in stored), [n['title'] for n in stored])
    a.close(); other.close()

    # X2 Paste inserts at the caret instead of appending
    h.reset([note('n1', 'Paste test', 'START END')])
    pg = h.page(); open_note(pg, 'Paste test')
    pg.evaluate("navigator.clipboard.writeText('<<PASTED>>')")
    pg.evaluate("() => { const t = document.getElementById('note-content'); t.focus(); t.setSelectionRange(6, 6); }")
    pg.click('#btn-paste'); pg.wait_for_timeout(500)
    check('X2 paste goes to the caret', pg.input_value('#note-content') == 'START <<PASTED>>END', pg.input_value('#note-content'))
    pg.close()

    # X3 ignored smart-tag suggestions are remembered after saving
    h.reset([note('n1', 'Py', 'python script here')])
    pg = h.page(); open_note(pg, 'Py'); pg.wait_for_timeout(300)
    pg.locator('#note-suggested-tags [data-action="ignore"]').first.click()
    pg.fill('#note-content', 'python script here!'); pg.wait_for_timeout(1700)
    st = h.store(pg)[0]
    check('X3 ignored suggestion stored with the note', 'python' in (st.get('ignoredSuggestedTags') or []), st.get('ignoredSuggestedTags'))
    pg.close()

    # X4 password policy message (and nothing is locked)
    h.reset([note('n1', 'Short pw', 'text')])
    pg = h.page(); open_note(pg, 'Short pw'); lock_via_ui(pg, 'abc')
    check('X4 short password is refused with a clear message', any('at least 6' in x for x in toasts(pg)) and not h.store(pg)[0]['lock']['enabled'], toasts(pg)[-1:])
    pg.close()

    # X5 the update alarm is re-created when missing
    h.reset([]); bg = h.page('__bg.html')
    r = bg.evaluate("""() => { const created = []; chrome.alarms.create = (name, info) => created.push([name, info.periodInMinutes]); ensureUpdateAlarm(); return created; }""")
    check('X5 missing update alarm is re-created (6 h period)', r == [['clipnote-update-check', 360]], r)
    bg.close()
    print('page errors:', h.errors)
    h.close()
fails = [n for n, ok in RESULTS if not ok]
print(f'\n=== {ORDER}: {len(RESULTS)-len(fails)}/{len(RESULTS)} passed; FAILED: {fails}')
sys.exit(1 if fails else 0)
