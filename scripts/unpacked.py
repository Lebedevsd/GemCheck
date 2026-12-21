#!/usr/bin/env python3
"""Copy the extension files (same set as pack.py) into .outputs/gemcheck/
so the folder can be loaded with chrome://extensions → Load unpacked.
After a rebuild, press ↻ on the extension card to pick up the changes."""
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import FILES, ROOT  # noqa: E402

OUT = os.path.join(ROOT, '.outputs', 'gemcheck')


def main():
    missing = [f for f in FILES if not os.path.exists(os.path.join(ROOT, f))]
    if missing:
        print(f'ERROR: missing files: {", ".join(missing)}', file=sys.stderr)
        sys.exit(1)
    shutil.rmtree(OUT, ignore_errors=True)
    for f in FILES:
        dst = os.path.join(OUT, f)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(os.path.join(ROOT, f), dst)
    print(f'done: {OUT} ({len(FILES)} files) - load it via chrome://extensions > Load unpacked')


if __name__ == '__main__':
    main()
