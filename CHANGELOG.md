# Changelog

## 2.0.0

A full audit of 1.3.3 found 47 defects; all of them are fixed in this release, together with five platform issues that needed hardening. Every fix has an automated check (100 checks in `tests/`).

### Security
- **Locked notes can no longer be opened from storage or a backup.** The stored lock verifier used to be the very key that protected the note. Lock format v2 separates the verifier from the key (see SECURITY.md). Existing locked notes upgrade when unlocked.
- Locked notes no longer leak their content through an auto-generated **title** (list, popup, banner, exports).
- The **unlock attempt limiter is persistent** (it reset whenever the popup was closed).
- PIN/password key derivation is much stronger (600 000 / 1 000 000 iterations, up from 150 000); passwords need 6+ characters. A 4-digit PIN is still only convenience protection.
- Locked notes that predate encryption no longer show up in search, and are encrypted on first unlock.
- `javascript:` URL filter hardened (tabs/control characters/case); only http(s), mailto and tel links are kept.
- The update link is built from validated DOM data instead of `innerHTML`; manifest CSP tightened (`connect-src` limited to `api.github.com`, `base-uri 'none'`).

### Data safety
- **Notes can no longer be overwritten by a stale copy.** All note writes are applied to the latest stored data under a cross-window lock. Previously a note saved from the right-click menu or the popup could be deleted by the manager's next auto-save.
- A password change no longer makes a note unrecoverable when another tab still held the old key; the data key now stays constant across password changes and unlocked sessions are re-validated.
- The recovery question keeps working after a password change; recovery of legacy data can no longer show an empty note, and "Remove Lock" can no longer wipe content.
- Emptying an **existing** note and pressing Back no longer deletes it (only a brand-new, never-touched note is discarded).
- With Auto Save **off**: Esc, "All Notes", "Settings", sidebar clicks and "New Note" now ask *Save / Discard / Cancel* instead of silently dropping edits; background saving on tab switch obeys the setting.
- Text typed **while a save is running** is no longer marked as saved.
- Removing a lock keeps unsaved edits. Concurrent edits of one note keep the other version as a "conflict copy".
- Popup: unsaved quick-capture and edit drafts survive the popup closing; Esc/Cancel ask before discarding; **Esc on the tag dialog no longer wipes the note**; double-clicking Save no longer creates duplicates.
- Import tolerates broken entries and no longer renames your default workspace; the update-check failure no longer erases a known update.

### Editor & popup
- Category/workspace choices are no longer reset when a tag is added or storage changes; ignored tag suggestions are remembered.
- "+ Add Tag" in the manager keeps the tag and saves it. Sidebar search/filters leave the editor and show results. Cancelling the unlock of a note opened by URL shows the list.
- `Ctrl+Shift+Z` / `Ctrl+Y` redo; undo includes the last few keystrokes. Paste inserts at the caret.
- A "Re-Lock" button locks an unlocked note again; deleting a tag in use removes it from its notes after confirmation; the quick-save banner stays dismissed.
- Card previews keep every `#` (`C#`, `#123`, `#!/bin/bash`); a note containing only `#` is no longer shown as "Untitled".
- A category or workspace name containing `$&` or `$'` is shown verbatim in confirmation dialogs (it used to be eaten by `String.replace`).

### Markdown
- Code containing `$$`, `$&` or `$'` is no longer corrupted (display and Copy button).
- ` ```c++ `, ` ```c# ` and code placed on the fence line are handled; URLs containing `_`/`*` stay intact; bare URLs are linked.
- Text after a heading or list keeps its line breaks; loose numbered lists stay one list and keep their start number.
- `data:` images render; remote images appear as links (never loaded). Code uses a real monospace font.

### Updates
- The notification shows `v2.1.0`, not `vClipnote_2.1.0`.
- A failed check keeps the last known result, retries after 15–60 min (honouring GitHub's rate-limit reset) and has a 10 s deadline.
- The 6-hour alarm really checks every 6 hours (it used to be swallowed by the cache) and is re-created if it goes missing.
- Pre-release tags are never offered as updates.

### Platform
- Right-click save keeps **line breaks** (uses `activeTab` + `scripting`, with Chrome's text as fallback on restricted pages).
- Popup shortcut changed to `Alt+Shift+N` (`Ctrl+Shift+N` clashes with Chrome's Incognito window). `Alt+N` creates a note (`Ctrl+N` is reserved by the browser).
- Shortcuts work on non-Latin keyboard layouts. Esc no longer closes the whole popup while a dialog is open.
- Local-time grouping is correct across daylight-saving changes. Smart tags: no duplicate `markdown`/`md`, fewer false positives.
- Copy buttons can no longer stay stuck on "Copied!"; a failed copy is reported.
- The chosen accent theme now applies in dark mode.

### Removed
- "Mehdi" removed from the About section and manifest author (now "Created by Kourosh").

## 1.3.3
Previous release.
