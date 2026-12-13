#!/usr/bin/env python3
"""Runs every regression suite (both storage-event orderings where supported) and exits non-zero on any failure."""
import subprocess, sys, pathlib

HERE = pathlib.Path(__file__).resolve().parent
RUNS = [
    ("test_security_and_data_loss.py", ["event-first"]),
    ("test_security_and_data_loss.py", ["event-after"]),
    ("test_markdown_updates_ui.py", ["event-first"]),
    ("test_markdown_updates_ui.py", ["event-after"]),
    ("test_editor_extras.py", ["event-first"]),
    ("test_editor_extras.py", ["event-after"]),
    ("test_popup_lock_upgrade.py", []),
    ("test_update_timeout.py", []),
]

failed = []
for script, args in RUNS:
    label = " ".join([script] + args)
    print(f"\n##### {label}", flush=True)
    result = subprocess.run([sys.executable, str(HERE / script)] + args)
    if result.returncode != 0:
        failed.append(label)

print("\n=========== SUMMARY ===========")
if failed:
    print("FAILED:", *failed, sep="\n  - ")
    sys.exit(1)
print(f"All {len(RUNS)} runs passed.")
