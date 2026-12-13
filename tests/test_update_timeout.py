# A hanging GitHub request must end with an error after the 10 s deadline (never 'Checking...' forever).
from harness import *
with sync_playwright() as p:
    h = H(p)
    h.reset([], clipnote_update_info=None)
    pg = h.ctx.new_page(); pg.add_init_script("window.fetch = () => new Promise(()=>{})"); pg.on('dialog', lambda d: d.accept())
    pg.goto(h.url('options.html?view=settings')); pg.wait_for_timeout(13000)
    status = pg.inner_text('#version-status-text')
    print('PASS' if status == 'Could not check for updates.' else 'FAIL', 'U5 hung update request ends with an error message |', repr(status))
    h.close()
import sys; sys.exit(0 if status == 'Could not check for updates.' else 1)
