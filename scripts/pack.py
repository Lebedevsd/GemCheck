#!/usr/bin/env python3
"""Pack the GemCheck extension into a distributable zip.

    python3 scripts/pack.py            → gemcheck.zip (Chrome)
    python3 scripts/pack.py --firefox  → gemcheck_firefox.zip

The Firefox build injects browser_specific_settings into the manifest (so
Firefox assigns a stable add-on ID across installs) and swaps the service
worker for background.scripts. The manifest.json on disk is not modified.
"""
import argparse
import json
import os
import sys
import zipfile

# Paths are relative to the project root (one level up from scripts/)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Every file that ships in the extension (also used by unpacked.py).
FILES = [
    'manifest.json',
    'src/background.js',
    'src/interceptor.js',
    'src/gen/gems.js',
    'src/data.js',
    'src/loader.js',
    'src/ui/format.js',
    'src/ui/prefs.js',
    'src/ui/styles.js',
    'src/ui/html.js',
    'src/ui/tabs/gems.js',
    'src/ui/tabs/harvest.js',
    'src/ui/tabs/fjewels.js',
    'src/ui/tabs/bosses.js',
    'src/ui/registry.js',
    'src/ui/panel.js',
    'src/content.js',
    'assets/icon16.png',
    'assets/icon48.png',
    'assets/icon128.png',
]


def firefox_manifest():
    """manifest.json patched for Firefox, as bytes."""
    with open(os.path.join(ROOT, 'manifest.json')) as f:
        manifest = json.load(f)

    manifest['browser_specific_settings'] = {
        'gecko': {
            'id': 'gemcheck@lebedevsd',
            'strict_min_version': '140.0',
            'data_collection_permissions': {
                'required': ['none'],
                'optional': [],
            },
        },
        'gecko_android': {
            'strict_min_version': '142.0',
        },
    }

    # Firefox doesn't support background.service_worker yet;
    # replace it with background.scripts (event page approach)
    if 'service_worker' in manifest.get('background', {}):
        manifest['background'] = {
            'scripts': [manifest['background']['service_worker']]
        }
    return json.dumps(manifest, indent=2).encode()


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--firefox', action='store_true', help='build gemcheck_firefox.zip')
    args = ap.parse_args()

    os.chdir(ROOT)
    missing = [f for f in FILES if not os.path.exists(f)]
    if missing:
        print(f'ERROR: missing files: {", ".join(missing)}', file=sys.stderr)
        sys.exit(1)

    name = 'gemcheck_firefox.zip' if args.firefox else 'gemcheck.zip'
    output = os.path.join(ROOT, name)
    with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in FILES:
            if args.firefox and f == 'manifest.json':
                z.writestr(f, firefox_manifest())
                print(f'  added: {f} (patched for Firefox)')
            else:
                z.write(f)
                print(f'  added: {f}')

    size = os.path.getsize(output)
    print(f'done: {name} ({size // 1024}K)')


if __name__ == '__main__':
    main()
