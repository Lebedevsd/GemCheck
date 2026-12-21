#!/usr/bin/env python3
"""Rebuild GemCheck's gem tables from RePoE.

Source: https://repoe-fork.github.io/gems.json (game-file export, ~40 MB).

Writes src/gen/gems.js (GEM_COLORS and TRANSFIG_GEMS), a fully generated
file: it is rewritten whole and never edited by hand.

Usage
  python scripts/update_gems.py                 download RePoE, print diff, write
  python scripts/update_gems.py --repoe FILE    use a local gems.json instead
  python scripts/update_gems.py --check         exit 1 if src/gen/gems.js is out of date (writes nothing)
  python scripts/update_gems.py --ninja         also cross-check against poe.ninja (warnings only)
  python scripts/update_gems.py --dry-run       print diff, write nothing

The script refuses to write suspicious results (any colour with fewer than
MIN_PER_COLOR gems), so a broken download can never wipe the tables.
"""
import argparse
import json
import os
import re
import sys
import urllib.request

ROOT     = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEN_JS   = os.path.join(ROOT, 'src', 'gen', 'gems.js')
GEN_REL  = 'src/gen/gems.js'

REPOE_URL = 'https://repoe-fork.github.io/gems.json'
COLOR_ORDER = ('r', 'g', 'b')
MIN_PER_COLOR = 20

# ── Manual curation of the transfigured pool ────────────────────────────────
# RePoE mirrors the game files, which contain gems that are not obtainable and
# flag some live gems as unreleased. Overrides, checked against patch notes:

# In the game files (release_state "released") but not actually in the game.
EXCLUDE = {
    'Chain Hook of Angling',        # data-mined in 3.28, never announced or dropped
    'Frost Wall of Encroachment',   # data-mined in 3.28, never announced or dropped
}

# Flagged "unreleased" by RePoE but obtainable from the Divine Font.
FORCE_INCLUDE = {
    'Blade Trap of Greatswords',
    'Blade Trap of Laceration',
}

# Base gems that are in the game files as "released" but cannot be obtained as
# gem items (granted by uniques or removed; none is listed on poe.ninja).
BASE_EXCLUDE = {
    'Ancestral Protector', 'Ancestral Warchief', 'Blood Offering',
    'Envy',  # granted by Aul's Uprising only
    'Flammable Shot',
}

# "<Gem> of Trarthus" also use alt_x/alt_y discriminators, but they come from
# Mercenaries of Trarthus, not the Divine Font — always excluded.
TRARTHUS_SUFFIX = ' of Trarthus'


# ── Build ───────────────────────────────────────────────────────────────────

def load_repoe(path):
    if path:
        print(f'RePoE: {path}')
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    print(f'RePoE: downloading {REPOE_URL} …')
    req = urllib.request.Request(REPOE_URL, headers={'User-Agent': 'GemCheck-maintenance/1.0'})
    with urllib.request.urlopen(req, timeout=180) as resp:
        return json.loads(resp.read())


def build(repoe):
    """Return (base, transfig): dicts colour → sorted list of names."""
    base     = {c: set() for c in COLOR_ORDER}
    transfig = {c: set() for c in COLOR_ORDER}
    held     = {}   # unreleased base gems: name → colour (kept if a pool gem needs them)
    seen_overrides = set()

    for gem in repoe.values():
        if gem.get('is_support'):
            continue
        bi = gem.get('base_item')
        if not bi:
            continue  # legacy duplicates; never let them shadow a real entry
        name  = gem.get('display_name') or ''
        color = gem.get('color')
        if color not in COLOR_ORDER or name.endswith(TRARTHUS_SUFFIX):
            continue
        disc = gem.get('discriminator')
        released = bi.get('release_state') == 'released'

        if disc and str(disc).startswith('alt'):
            if name in EXCLUDE or name in FORCE_INCLUDE:
                seen_overrides.add(name)
            if name in EXCLUDE:
                continue
            if released or name in FORCE_INCLUDE:
                transfig[color].add(name)
        elif not disc:
            if name.startswith('Vaal ') or '[' in name or name in BASE_EXCLUDE:
                continue
            if not bi.get('id', '').startswith('Metadata/Items/Gems/'):
                continue  # grafts etc.
            if bi.get('id', '').endswith('Royale'):
                continue  # Royale-mode copies
            if released:
                base[color].add(name)
            else:
                held[name] = color

    # Base gem of every pool gem must be present (e.g. Blade Trap is flagged
    # unreleased together with its transfigured variants).
    for c in COLOR_ORDER:
        for t in transfig[c]:
            b = t.rsplit(' of ', 1)[0]
            if b in held and not any(b in base[x] for x in COLOR_ORDER):
                base[held[b]].add(b)

    stale = (EXCLUDE | FORCE_INCLUDE) - seen_overrides
    stale |= BASE_EXCLUDE - {n for g in repoe.values() for n in [g.get('display_name')]}
    for name in sorted(stale):
        print(f'WARNING: override {name!r} matches nothing in RePoE — remove it?')

    return ({c: sorted(base[c]) for c in COLOR_ORDER},
            {c: sorted(transfig[c]) for c in COLOR_ORDER})


def sanity(label, data):
    problems = [f'{label}: only {len(data[c])} {c} gems (< {MIN_PER_COLOR})'
                for c in COLOR_ORDER if len(data[c]) < MIN_PER_COLOR]
    return problems


# ── gems.js formatting / parsing ────────────────────────────────────────────

def js_str(s):
    return "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"


STR_RE = re.compile(r"'((?:[^'\\]|\\.)*)'")


def js_unstr(s):
    return re.sub(r'\\(.)', r'\1', s)


LABELS = {'r': 'RED (Strength)', 'g': 'GREEN (Dexterity)', 'b': 'BLUE (Intelligence)'}


def fmt_gem_colors(data):
    lines = ['var GEM_COLORS = {']
    for c in COLOR_ORDER:
        lab = LABELS[c]
        lines.append(f"  // ── {lab} {'─' * (55 - len(lab))}")
        items = [f"{js_str(g)}: '{c}'" for g in data[c]]
        for i in range(0, len(items), 4):
            lines.append('  ' + ',     '.join(items[i:i + 4]) + ',')
        lines.append('')
    lines[-1] = '};'
    return lines


def fmt_transfig(data):
    lines = ['var TRANSFIG_GEMS = {']
    for c in COLOR_ORDER:
        lines.append(f'  {c}: [')
        items = [js_str(g) for g in data[c]]
        for i in range(0, len(items), 3):
            lines.append('    ' + ','.join(items[i:i + 3]) + ',')
        lines.append('  ],')
    lines.append('};')
    return lines


FILE_HEADER = [
    '/* GENERATED by scripts/update_gems.py — do not edit.',
    ' * Source: RePoE game-data export (repoe-fork.github.io/gems.json) plus the',
    ' * manual overrides in scripts/update_gems.py. Refresh with `make update`.',
    ' * Loaded before src/data.js; declared as var globals for the other scripts. */',
    '',
]


def render_file(base, transfig):
    """The whole of src/gen/gems.js, LF line endings."""
    out = list(FILE_HEADER)
    out += ['// ─── Gem color lookup (base gem name → \'r\' | \'g\' | \'b\') ──────────────────']
    out += fmt_gem_colors(base)
    out += ['',
            '// ─── Transfigured gem list (Divine Font pool) ────────────────────────────']
    out += fmt_transfig(transfig)
    return '\n'.join(out) + '\n'


TRANSFIG_DECL = 'var TRANSFIG_GEMS = {'


def parse_gen_js(src):
    """Extract (base, transfig) from the current gems.js (empty if missing)."""
    base = {c: [] for c in COLOR_ORDER}
    transfig = {c: [] for c in COLOR_ORDER}
    g, t = src.find('var GEM_COLORS = {'), src.find(TRANSFIG_DECL)
    if g == -1 or t == -1:
        return base, transfig
    for m in re.finditer(r"'((?:[^'\\]|\\.)*)'\s*:\s*'([rgb])'", src[g:t]):
        base[m.group(2)].append(js_unstr(m.group(1)))
    for m in re.finditer(r'\b([rgb]):\s*\[(.*?)\]', src[t:], re.S):
        transfig[m.group(1)] = [js_unstr(s) for s in STR_RE.findall(m.group(2))]
    return base, transfig


# ── Diff ────────────────────────────────────────────────────────────────────

def diff(label, old, new):
    """Print a per-colour diff; return number of changed names."""
    old_c = {n: c for c, names in old.items() for n in names}
    new_c = {n: c for c, names in new.items() for n in names}
    added   = sorted(n for n in new_c if n not in old_c)
    removed = sorted(n for n in old_c if n not in new_c)
    moved   = sorted(n for n in new_c if n in old_c and old_c[n] != new_c[n])
    counts = lambda d: ' / '.join(f'{len(d.get(c, []))}{c}' for c in COLOR_ORDER)
    print(f'{label}: {sum(len(v) for v in old.values())} ({counts(old)}) → '
          f'{sum(len(v) for v in new.values())} ({counts(new)})')
    for n in added:
        print(f'  + {n} ({new_c[n]})')
    for n in removed:
        print(f'  - {n} ({old_c[n]})')
    for n in moved:
        print(f'  ~ {n} ({old_c[n]} → {new_c[n]})')
    changes = len(added) + len(removed) + len(moved)
    if not changes:
        print('  (no changes)')
    return changes


# ── poe.ninja cross-check (warnings only) ───────────────────────────────────

def ninja_crosscheck(transfig, league=None):
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from poeninja import STASH, current_league, get_json
    try:
        league = league or current_league()
        data = get_json(STASH, {'league': league, 'type': 'SkillGem'}, timeout=60)
    except Exception as e:
        print(f'WARNING: poe.ninja cross-check skipped: {e}')
        return
    ours = {n for names in transfig.values() for n in names}
    ninja = {l['name'] for l in data.get('lines', [])
             if (l.get('metadata') or {}).get('gemKind') == 'transfigured'
             and not l['name'].startswith('Vaal ')}
    print(f'poe.ninja ({league}): {len(ninja)} transfigured gems listed')
    for n in sorted(ninja - ours):
        print(f'  WARNING: on poe.ninja but not in our pool: {n}')
    for n in sorted(ours - ninja):
        print(f'  WARNING: in our pool but not listed on poe.ninja: {n}')
    if ninja == ours:
        print('  pool matches poe.ninja exactly')


# ── Main ────────────────────────────────────────────────────────────────────

def read_text(path):
    """File contents with LF line endings ('' if missing)."""
    try:
        with open(path, encoding='utf-8', newline='') as f:
            return f.read().replace('\r\n', '\n')
    except FileNotFoundError:
        return ''


def gha_details(text):
    out = os.environ.get('GITHUB_OUTPUT', '')
    if out:
        with open(out, 'a', encoding='utf-8') as f:
            f.write(f'details<<GHADELIM\n{text}\nGHADELIM\n')


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')  # Windows consoles
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--repoe', metavar='PATH', help='local RePoE gems.json (default: download)')
    ap.add_argument('--check', action='store_true',
                    help=f'exit 1 if {GEN_REL} differs from RePoE; write nothing')
    ap.add_argument('--dry-run', action='store_true', help='print diff, write nothing')
    ap.add_argument('--ninja', nargs='?', const='', metavar='LEAGUE',
                    help='cross-check the pool against poe.ninja (default: current league)')
    args = ap.parse_args()

    try:
        repoe = load_repoe(args.repoe)
    except (OSError, ValueError) as e:  # URLError/HTTPError/timeout are OSError; bad JSON is ValueError
        print(f'ERROR: could not load RePoE gems.json: {e}')
        gha_details(f'Gem pool check: could not load RePoE gems.json ({type(e).__name__}: {e})')
        sys.exit(2)
    base, transfig = build(repoe)
    problems = sanity('base gems', base) + sanity('transfigured gems', transfig)

    cur = read_text(GEN_JS)
    new = render_file(base, transfig)
    cur_base, cur_transfig = parse_gen_js(cur)
    print()
    n = diff(f'GEM_COLORS ({GEN_REL})', cur_base, base)
    n += diff(f'TRANSFIG_GEMS ({GEN_REL})', cur_transfig, transfig)
    if not n and cur != new:
        print(f'{GEN_REL}: same gems, but the file differs from the generator output')
    print()

    if args.ninja is not None:
        ninja_crosscheck(transfig, args.ninja or None)
        print()

    if problems:
        for p in problems:
            print(f'ERROR: suspicious result — {p}')
        print('Refusing to write. Is the RePoE download broken or has its format changed?')
        gha_details('Gem pool check: suspicious RePoE result\n' + '\n'.join(problems))
        sys.exit(2)

    if args.check:
        if n:
            print(f'Gem pool changed: {n} difference(s). Run `make update` and release.')
            gha_details(f'Gem pool changed in RePoE: {n} difference(s) vs {GEN_REL}. '
                        'Run `make update` and release.')
            sys.exit(1)
        if cur != new:
            print(f'{GEN_REL} was edited by hand or is stale. Run `make update`.')
            gha_details(f'{GEN_REL} differs from the generator output. Run `make update`.')
            sys.exit(1)
        print('Gem tables are up to date.')
        return

    if args.dry_run:
        print('Dry run — nothing written.')
        return

    if cur == new:
        print(f'{GEN_REL} is already up to date.')
    else:
        os.makedirs(os.path.dirname(GEN_JS), exist_ok=True)
        with open(GEN_JS, 'w', encoding='utf-8', newline='\n') as f:
            f.write(new)
        print(f'Wrote {GEN_REL}')
    print(f'  base: {sum(map(len, base.values()))}, '
          f'transfigured: {sum(map(len, transfig.values()))} '
          f'({" / ".join(f"{len(transfig[c])}{c}" for c in COLOR_ORDER)})')


if __name__ == '__main__':
    main()
