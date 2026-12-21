#!/usr/bin/env python3
"""Render the 1280×800 store screenshots into assets/store/ with headless
Chrome (or Edge), using the local preview server and the recorded Covens data.
assets/store/1-gems.png is also copied to assets/screenshot_store.png (README).

Usage: python3 scripts/store_shots.py [path/to/chrome]"""
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'store')
SHOTS = [  # (poe.ninja category, theme, file, tab to click or None)
    ('skill-gems', 'exalted', '1-gems.png', None),
    ('currency', 'vaal', '2-catalysts.png', 'catalysts'),  # Currency opens on Gems
    ('fragments', 'exalted', '3-bosses.png', None),
    ('forbidden-jewels', 'vaal', '4-forbidden.png', None),
]
CANDIDATES = [
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    'google-chrome', 'chromium', 'chromium-browser',
]


def find_browser():
    if len(sys.argv) > 1:
        return sys.argv[1]
    for c in CANDIDATES:
        if os.path.isfile(c) or shutil.which(c):
            return c
    sys.exit('ERROR: no Chrome/Edge found; pass its path as an argument.')


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def main():
    browser = find_browser()
    port = free_port()
    server = subprocess.Popen([sys.executable, os.path.join(ROOT, 'scripts', 'preview_server.py'), str(port)],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                urllib.request.urlopen(f'http://127.0.0.1:{port}/poe1/api/data/index-state', timeout=1)
                break
            except OSError:
                time.sleep(0.1)
        os.makedirs(OUT, exist_ok=True)
        for category, theme, name, tab in SHOTS:
            with tempfile.TemporaryDirectory() as profile:
                dst = os.path.join(OUT, name)
                subprocess.run([browser, '--headless=new', '--disable-gpu', '--hide-scrollbars',
                                f'--user-data-dir={profile}', '--window-size=1280,800',
                                '--force-device-scale-factor=1', '--virtual-time-budget=6000',
                                f'--screenshot={dst}',
                                f'http://127.0.0.1:{port}/poe1/economy/covens/{category}?store=1&theme={theme}'
                                + (f'&tab={tab}' if tab else '')],
                               check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
                print(f'  {name}')
        shutil.copyfile(os.path.join(OUT, SHOTS[0][2]), os.path.join(ROOT, 'assets', 'screenshot_store.png'))
        print(f'done: {OUT} (+ assets/screenshot_store.png)')
    finally:
        server.terminate()


if __name__ == '__main__':
    main()
