# ClipNote 2.0.0

A fast, private notebook for Chrome. Capture text from any page, organise it with workspaces, categories and tags, write in Markdown, and lock sensitive notes with real encryption. Everything stays on your computer.

**Languages:** English · فارسی ([README.fa.md](README.fa.md)) — the interface itself ships in both, with the Vazirmatn font bundled for offline use.

## Features

- **Quick capture popup** – write a note in one click; an unsaved draft survives the popup closing.
- **Right-click "Save to ClipNote"** – saves the selected text with its source page. Line breaks are preserved (code, lists).
- **Manager page** – full editor with split Markdown preview, undo/redo, auto-save, pin/favourite, colours, search and filters.
- **Workspaces, categories, tags** – plus smart tag suggestions you can accept or ignore.
- **Locked notes** – PIN or password, AES-256-GCM encryption, optional recovery question (see [SECURITY.md](SECURITY.md)).
- **Backup** – export/import JSON, export TXT.
- **Update notice** – checks the public GitHub releases of this project every few hours.
- **Themes** – four accents, light and dark, adjustable font size.

## Install (developer / unpacked)

1. Download or clone this repository.
2. Open `chrome://extensions`, enable **Developer mode**.
3. Click **Load unpacked** and choose the **`extension/`** folder (the one containing `manifest.json`).

To build the installable `.zip` (for sideloading or the Chrome Web Store) run `python scripts/package_extension.py`; it writes `dist/clipnote-<version>.zip` containing only the contents of `extension/`.

Requires a Chromium browser with Manifest V3 support (Chrome 88+; developed and tested against Chromium 158).

## Keyboard shortcuts

| Shortcut | Where | Action |
| --- | --- | --- |
| `Alt+Shift+N` | browser | Open the ClipNote popup (change it at `chrome://extensions/shortcuts`) |
| `Alt+N` | popup / manager | New note (`Ctrl/Cmd+N` is reserved by the browser) |
| `Ctrl/Cmd+S` | editor | Save |
| `Ctrl/Cmd+F` | list | Focus search |
| `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` or `Ctrl/Cmd+Y` | editor | Undo / redo |
| `Esc` | everywhere | Close the top-most dialog; leaving an editor with unsaved changes asks first |

Shortcuts work with non-Latin keyboard layouts (for example Persian): the physical key is used when the layout does not produce a Latin letter.

## Permissions – and why

| Permission | Used for |
| --- | --- |
| `storage` | Your notes and settings (local only) |
| `contextMenus` | The right-click "Save to ClipNote" item |
| `activeTab`, `scripting` | Reading the selected text **with its line breaks** after you click the menu item. Granted only for that click, on that tab; never runs in the background. |
| `clipboardWrite`, `clipboardRead` | Copy buttons and the Paste button (only on your click) |
| `notifications` | "Saved" and "update available" notices |
| `alarms` | A check for a new release every 6 hours |
| host `https://api.github.com/` | Reading the latest public release of ClipNote. No notes or personal data are ever sent. |

ClipNote has no accounts, no analytics and no remote code.

## Markdown notes

Headings, bold/italic/strike, links, lists (including numbered lists that keep their start number), quotes, tables, inline code and fenced code blocks (` ```c++ `, ` ```c# `, ` ```js ` …). Code is shown in a fixed-width font and copied exactly as written. Bare `https://` addresses become links.
Images: `data:image/...;base64` images are shown; remote images are **not loaded** (privacy and extension CSP) and appear as a link instead.
A line that starts with `# ` is a heading and is rendered as one; every other `#` (for example `C#`, `#tag`, `#!/bin/bash`) is shown as typed.

## Upgrading from 1.x

- Your notes, tags, categories and workspaces are kept automatically.
- Locked notes are upgraded the first time you unlock them (see [SECURITY.md](SECURITY.md)). A recovery question created before 2.0.0 is removed during that upgrade – set it again afterwards.
- Old backup files made by 1.x still contain the old, weaker lock data: delete them once you have a fresh export.
- The popup shortcut changed from `Ctrl+Shift+N` (which clashed with Chrome's Incognito window) to `Alt+Shift+N`. A shortcut you already assigned yourself is kept.

## Project layout

```
extension/              the Chrome extension – this is the folder you load in Chrome
  manifest.json           MV3 manifest
  background.js           service worker: right-click save, update alarm, notifications
  shared.js               storage, notes model, encryption, Markdown, update check
  popup.html/js/css       quick-capture popup
  options.html/js/css     full manager and settings
  shared.css              shared design tokens and components
  assets/  icons/         bundled fonts and icons
tests/                  automated regression suite (see tests/README.md)
scripts/                package_extension.py – builds dist/clipnote-<version>.zip
.github/workflows/      CI that runs the suite
AGENT_PROMPT.md         review/approval prompt for an automated reviewer
CHANGELOG.md  SECURITY.md  README.fa.md
```

## Development & tests

See [tests/README.md](tests/README.md). The suite (about 100 checks) runs the real extension files in Chromium with a small `chrome.*` simulation.

## Author

Created by [Kourosh](https://github.com/Kourosh242).
