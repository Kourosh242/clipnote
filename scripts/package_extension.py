#!/usr/bin/env python3
"""Builds dist/clipnote-<version>.zip (the Chrome Web Store / sideload package) from extension/ only."""
import json, pathlib, zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXT = ROOT / "extension"
version = json.loads((EXT / "manifest.json").read_text(encoding="utf-8"))["version"]
out = ROOT / "dist" / f"clipnote-{version}.zip"
out.parent.mkdir(exist_ok=True)

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
    for path in sorted(EXT.rglob("*")):
        if path.is_file() and "__pycache__" not in path.parts and path.name != ".DS_Store":
            archive.write(path, path.relative_to(EXT).as_posix())

print(f"Wrote {out.relative_to(ROOT)} ({out.stat().st_size} bytes)")
