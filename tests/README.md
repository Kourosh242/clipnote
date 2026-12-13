# ClipNote regression tests

These tests execute the **real, unmodified extension files** in `extension/` (`shared.js`, `popup.js`, `options.js`, `background.js`, the HTML/CSS) in Chromium through Playwright. Because a plain Chromium test runner cannot load an extension, the `chrome.*` APIs are replaced by a small simulation (`shim.js`): asynchronous `chrome.storage.local` with real `onChanged` semantics (shared between pages), `runtime`, `notifications`, `contextMenus`, `alarms`, `scripting`.

## Run

```bash
pip install playwright
playwright install chromium
python tests/run_all.py                              # everything, both storage-event orderings; exit code 1 on failure

# or one suite at a time:
python tests/test_security_and_data_loss.py          # 32 checks
python tests/test_markdown_updates_ui.py             # 55 checks
python tests/test_popup_lock_upgrade.py              # 6 checks
python tests/test_editor_extras.py                   # 6 checks
python tests/test_update_timeout.py                  # 1 check (takes ~13 s)
```

The first, second and third scripts accept `event-first` (default) or `event-after`: the order in which `storage.onChanged` is delivered relative to the write's completion. Timing-sensitive fixes must pass in both.

`tests/fixtures/v1_notes.json` contains notes locked by ClipNote 1.3.3 (password `oldpass` / `pw`, recovery answer `ans`) to test the automatic upgrade.

## What the simulation cannot show

These need a quick manual check in real Chrome after loading the unpacked extension:

1. Right-click → "Save to ClipNote" on a multi-line selection keeps the line breaks (native menu and `activeTab`).
2. `Alt+Shift+N` opens the popup and `chrome://extensions/shortcuts` shows no conflict.
3. `Esc` inside the popup closes only the open dialog; with nothing open it closes the popup.
4. `Ctrl+S` / `Alt+N` / `Ctrl+Z` with the Persian keyboard layout selected.
5. The 6-hour update alarm and a real GitHub release notification.
