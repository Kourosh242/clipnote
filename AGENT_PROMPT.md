# Prompt for the repository review agent

Copy everything inside the block below and give it to the agent.

```text
You are reviewing and finalising a branch of the ClipNote repository. ClipNote is a Manifest V3 Chrome extension written in plain JavaScript (no build step) with an English and Persian (fa, RTL) interface. This branch upgrades it from 1.3.3 to 2.0.0 and fixes 47 defects that were found in an audit. Work carefully, verify with evidence, and do not approve anything you could not verify.

## Layout of the change
- `extension/`  the Chrome extension (manifest.json, background.js, shared.js, popup.*, options.*, shared.css, assets/, icons/). This is the folder loaded in Chrome.
- `tests/`      regression suite (Playwright + a small chrome.* simulation). Entry point: `python tests/run_all.py`.
- `scripts/package_extension.py`  builds dist/clipnote-<version>.zip from extension/ only.
- `.github/workflows/tests.yml`   CI that runs the suite (it was written but never executed in the authoring environment – check it).
- README.md, README.fa.md, CHANGELOG.md, SECURITY.md  documentation for 2.0.0.
Earlier releases kept the extension files at the repository ROOT. Confirm whether stale root-level copies (manifest.json, background.js, shared.*, popup.*, options.*, assets/, icons/) still exist; if they duplicate extension/, remove them in this change. Check whether GitHub Pages / the project wiki (https://kourosh242.github.io/clipnote/), release workflows or any link in the docs depends on the old root layout, and fix those references.

## What changed in 2.0.0 (read CHANGELOG.md and SECURITY.md first)
1. Lock format v2: the stored verifier is no longer the encryption key (v1 leaked it); per-note data key, HMAC-separated verifier/KEK, PBKDF2 600k (password) / 1M (PIN) iterations, persistent attempt limiter, recovery wraps the same data key, automatic upgrade of v1 notes on first unlock (a v1 recovery question is intentionally removed and flagged).
2. All note writes are atomic: a cross-window Web Lock plus read-modify-write on the latest stored array (updateNotes / patchNoteAtomic / addNoteAtomic / removeNotesAtomic / mapNotesAtomic in shared.js). No code path may write a whole notes array from a stale in-memory copy.
3. Editor safety: unsaved-changes dialog, serialised saves with a dirty counter, conflict copies, persistent popup drafts, Esc handled in one place per window.
4. Rewritten Markdown parser (placeholders restored with split/join, so "$&" in user text is safe), update checker (hard deadline, back-off, no pre-releases, DOM-built links), layout-independent shortcuts (Alt+N, Alt+Shift+N), context-menu save that keeps line breaks (activeTab + scripting, falls back to Chrome's selectionText).

## Non-negotiable constraints
- Do not weaken the lock format, lower the PBKDF2 iteration counts, or store any derived key.
- Do not add host permissions, remote code, analytics or new network endpoints. The only network access is GET https://api.github.com/.
- Do not reintroduce whole-array writes of notes, innerHTML with untrusted data, or `String.replace` with user text as the replacement string.
- Do not delete or loosen tests to make them pass. Every fix you make needs a test.
- Keep the Persian documentation and UI strings in sync with the English ones.
- Do not make unrelated refactors. If a fix could plausibly cause a regression and you cannot prove it safe with a test, leave it unchanged and report it instead.

## Tasks
1. Set up: `pip install playwright && python -m playwright install chromium`.
2. Run `for f in extension/*.js; do node --check "$f"; done`, validate extension/manifest.json, then run `python tests/run_all.py` (about 5 minutes). All 8 runs must pass. Also run `python scripts/package_extension.py` and confirm manifest.json sits at the root of the produced zip, then delete dist/.
3. Review the code, not only the tests. Pay particular attention to: lock migration (v1 encrypted, v1 legacy unencrypted, recovery), every remaining `saveWorkspaces/saveCategories/saveCustomTags/saveSettings` call (these are still whole-value writes of small metadata – decide whether any can lose data and report), popup draft restore, Markdown parser edge cases (nested lists, tables, unclosed fences, Persian text), update-check back-off, and the Persian/RTL UI.
4. Verify documentation against the code: versions (all 2.0.0: manifest, README, assets/README.md, UI strings), permission table, shortcut table, upgrade notes. Fix any mismatch.
5. If you can run a real Chrome with `--load-extension=<path>/extension`, perform the manual checks in tests/README.md ("What the simulation cannot show") and report each result. If you cannot, list them as NOT VERIFIED – do not mark them passed.
6. Fix only real defects you can demonstrate, each with a new or extended test in tests/.

## Intentional behaviour – do not "fix"
- A 4-digit PIN is only convenience protection (documented in SECURITY.md).
- Remote images in Markdown are not loaded (shown as links); data: images are.
- A line starting with "# " renders as a heading and hides the "#"; every other "#" is shown as typed.
- Ctrl/Cmd+N is not used (browser-reserved); Alt+N is.
- A v1 recovery question is removed during the v1 -> v2 upgrade of a note.

## Decision
- If all automated checks pass, the documentation matches the code, you found no blocking defect, and every item you could not verify is listed as such: APPROVE the branch and finalise it according to the repository's normal workflow (commit your fixes, open/merge the PR or push to the branch).
- Otherwise do NOT approve. List the blockers.

## Report (always)
1. Result: APPROVED or BLOCKED.
2. Commands run and their outcome (pass/fail counts).
3. Files changed by you and why (with test names).
4. Findings you left unfixed and why.
5. Checks NOT VERIFIED (especially the real-Chrome manual checks).
```
