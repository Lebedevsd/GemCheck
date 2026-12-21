#!/usr/bin/env python3
"""Daily API health check for GemCheck.

Hits every poe.ninja endpoint the extension uses and asserts non-empty lines.
The league is discovered from poe.ninja's index-state (current softcore
challenge league); set $LEAGUE to override.
Writes a 'details' output for GitHub Actions / Telegram notification on failure.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from poeninja import EXCHANGE, STASH, current_league, get_json  # noqa: E402

STASH_TYPES = [
    'SkillGem', 'UniqueWeapon', 'UniqueArmour', 'UniqueJewel',
    'UniqueAccessory', 'UniqueFlask', 'UniqueMap', 'Invitation',
]
EXCHANGE_TYPES = [
    'Currency', 'Fragment', 'Essence', 'DeliriumOrb', 'Fossil', 'Astrolabe',
]


def write_gha_output(failures):
    gha_output = os.environ.get('GITHUB_OUTPUT', '')
    if gha_output:
        details = '\n'.join(failures) if failures else 'All endpoints OK.'
        with open(gha_output, 'a', encoding='utf-8') as f:
            f.write(f'details<<GHADELIM\n{details}\nGHADELIM\n')


def main():
    failures = []
    try:
        league = current_league()
    except Exception as e:
        failures.append(f'ERROR   league discovery (index-state): {e}')
        print(f'ERROR league discovery: {e}')
        write_gha_output(failures)
        sys.exit(1)
    print(f'League: {league}\n')

    endpoints = ([(STASH, t) for t in STASH_TYPES]
                 + [(EXCHANGE, t) for t in EXCHANGE_TYPES])
    for base, typ in endpoints:
        try:
            data = get_json(base, {'league': league, 'type': typ}, timeout=20)
            count = len(data.get('lines', []))
            if count == 0:
                failures.append(f'EMPTY   {typ} ({base.split("/")[-2]}) in {league}')
                print(f'FAIL  {typ}: 0 lines')
            else:
                print(f'OK    {typ}: {count} lines')
        except Exception as e:
            failures.append(f'ERROR   {typ}: {e}')
            print(f'ERROR {typ}: {e}')

    write_gha_output(failures)
    if failures:
        print(f'\n{len(failures)} endpoint(s) failed.')
        sys.exit(1)
    print('\nAll endpoints healthy.')


if __name__ == '__main__':
    main()
