"""Small poe.ninja helpers shared by check_api.py and update_gems.py (stdlib only)."""
import json
import os
import urllib.parse
import urllib.request

UA = 'GemCheck-maintenance/1.0'

INDEX_STATE = 'https://poe.ninja/poe1/api/data/index-state'
STASH       = 'https://poe.ninja/poe1/api/economy/stash/current/item/overview'
EXCHANGE    = 'https://poe.ninja/poe1/api/economy/exchange/current/overview'

PERMANENT = {'standard', 'hardcore'}


def get_json(url, params=None, timeout=30):
    if params:
        url = f'{url}?{urllib.parse.urlencode(params)}'
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read())


def current_league():
    """Current softcore challenge league.

    $LEAGUE overrides. Otherwise the first poe.ninja economy league that is
    neither a permanent league (Standard/Hardcore) nor a hardcore one.
    """
    env = os.environ.get('LEAGUE', '').strip()
    if env:
        return env
    data = get_json(INDEX_STATE)
    for lg in data.get('economyLeagues', []):
        name = lg.get('name', '')
        low = name.lower()
        if (low in PERMANENT or lg.get('isPrivate')
                or any(w in low for w in ('hardcore', 'ruthless', 'ssf'))):
            continue
        return name
    raise RuntimeError('poe.ninja index-state lists no softcore challenge league')
