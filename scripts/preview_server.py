#!/usr/bin/env python3
"""Local preview server for the GemCheck panel (stdlib only).

Serves a fake poe.ninja economy page that loads the real extension scripts
from src/ (live from disk) and answers poe.ninja API calls from the recorded
fixtures in tests/fixtures/covens/. No network, no login.

Usage:  python scripts/preview_server.py [port]     (default 8787)
Open:   http://127.0.0.1:8787/poe1/economy/covens/skill-gems
"""
import html
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent.parent
FIXTURES = ROOT / "tests" / "fixtures" / "covens"
CATEGORIES = [
    "skill-gems", "currency", "essences", "delirium-orbs", "fossils",
    "astrolabes", "forbidden-jewels", "fragments", "invitations",
]
SCRIPTS = ["/preview/shim.js", "/src/interceptor.js", "/src/gen/gems.js",
           "/src/data.js", "/src/loader.js",
           "/src/ui/format.js", "/src/ui/prefs.js", "/src/ui/styles.js",
           "/src/ui/html.js", "/src/ui/tabs/gems.js", "/src/ui/tabs/harvest.js",
           "/src/ui/tabs/fjewels.js", "/src/ui/tabs/bosses.js",
           "/src/ui/registry.js", "/src/ui/panel.js",
           "/src/content.js"]
STATIC_DIRS = ("src", "preview", "assets")
MIME = {".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
        ".png": "image/png", ".json": "application/json; charset=utf-8",
        ".html": "text/html; charset=utf-8", ".svg": "image/svg+xml"}


def page(league, category):
    tabs = " ".join(
        f'<a href="/poe1/economy/{league}/{c}"{" class=on" if c == category else ""}>{c}</a>'
        for c in CATEGORIES)
    rows = "".join(
        f"<tr><td>Placeholder item {i}</td><td>{i * 3}c</td><td>{i * 7}</td></tr>"
        for i in range(1, 25))
    scripts = "\n".join(f'<script src="{s}"></script>' for s in SCRIPTS)
    title = html.escape(f"{category} - {league} - poe.ninja (GemCheck preview)")
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>{title}</title>
<style>
 body{{margin:0;background:#0b0b0d;color:#c8c8c8;font:14px/1.4 system-ui,sans-serif}}
 header{{background:#141417;border-bottom:1px solid #26262b;padding:10px 20px}}
 header b{{color:#e8e8e8}} nav a{{color:#8a8a93;margin-right:12px;text-decoration:none}}
 nav a.on{{color:#fff}} main{{padding:20px}}
 table{{border-collapse:collapse;width:100%;max-width:900px}}
 td,th{{border-bottom:1px solid #222227;padding:6px 10px;text-align:left}}
</style>
{scripts}
</head><body>
<header><b>poe.ninja</b> <small>(GemCheck local preview — fixtures: Covens)</small>
<nav>{tabs}</nav></header>
<main><h2>{html.escape(category)}</h2>
<table><tr><th>Name</th><th>Value</th><th>Listed</th></tr>{rows}</table></main>
</body></html>"""


STORE_COPY = {
    "skill-gems": ("Which gem colour should you roll?",
                   ["Average value of a Divine Font roll for red, green and blue",
                    "Top prizes with 7-day price change, one click to the trade site",
                    "Best gems to transfigure when you choose the version"]),
    "currency": ("Swap or keep? For every catalyst.",
                 ["Harvest swap profit for each item after lifeforce",
                  "Real swap chances from ~2,000 recorded swaps",
                  "Essences, Delirium Orbs and Astrolabes too"]),
    "fragments": ("Is the boss worth the fragments?",
                  ["Profit per kill for every pinnacle boss, normal and uber",
                   "One table, sorted by profit: click a boss for its drops",
                   "Drop chances with live poe.ninja prices"]),
    "forbidden-jewels": ("What is a Forbidden jewel worth?",
                         ["Unidentified Flame and Flesh value, in divines",
                          "Normal boss vs Uber boss, with the 7 Uber-only passives",
                          "Typical, average, cheapest and priciest at a glance"]),
}


def tab_script(tab):
    """Click a panel tab once the panel is up (for pages that open on another tab)."""
    if not tab:
        return ""
    sel = json.dumps(f'.tab[data-tab="{tab}"]')
    return ("<script>(function go(n){var h=[].find.call(document.querySelectorAll('*'),function(e){return e.shadowRoot});"
            f"var b=h&&h.shadowRoot.querySelector({sel});"
            "if(b)b.click();else if(n)setTimeout(function(){go(n-1)},100);})(50);</script>")


def store_page(league, category, theme, tab=None):
    """1280×800 store screenshot: marketing copy on the left, the real panel on the right."""
    head, bullets = STORE_COPY.get(category, STORE_COPY["skill-gems"])
    theme = "vaal" if theme == "vaal" else "exalted"
    accent = "#f2894a" if theme == "vaal" else "#e9b64f"
    bg = "#0e0b09" if theme == "vaal" else "#0a0e16"
    text2 = "#a99b87" if theme == "vaal" else "#9aa3b2"
    prefs = json.dumps({"theme": theme, "topN": 8, "lq": "1-0",
                        "pos": {"left": 700, "top": 40}, "size": {"w": 540, "h": 720}})
    lis = "".join(f"<li>{html.escape(b)}</li>" for b in bullets)
    scripts = "\n".join(f'<script src="{s}"></script>' for s in SCRIPTS)
    return f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>GemCheck store shot</title>
<script>localStorage.clear();localStorage.setItem('gc-preview:gemcheckPrefs', {json.dumps(prefs)});</script>
<style>
 html,body{{margin:0;width:1280px;height:800px;overflow:hidden;background:{bg};color:#e7eaf0;
   font:16px/1.5 system-ui,sans-serif}}
 .copy{{position:absolute;left:72px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center}}
 .brand{{color:{accent};font-weight:700;font-size:20px;letter-spacing:.2px;margin-bottom:18px}}
 h1{{font-size:40px;line-height:1.15;margin:0 0 26px;font-weight:700}}
 ul{{margin:0;padding:0;list-style:none}} li{{color:{text2};font-size:19px;margin:0 0 14px;padding-left:26px;position:relative}}
 li::before{{content:'';position:absolute;left:0;top:11px;width:10px;height:10px;border-radius:50%;background:{accent}}}
 .foot{{position:absolute;left:72px;bottom:40px;color:{text2};font-size:14px}}
</style>
{scripts}
{tab_script(tab)}
</head><body>
<div class="copy"><div class="brand">GemCheck for poe.ninja</div><h1>{html.escape(head)}</h1><ul>{lis}</ul></div>
<div class="foot">Live prices · Chrome &amp; Firefox · free</div>
</body></html>"""


def fixture(prefix, type_):
    if not type_ or "/" in type_ or "\\" in type_ or ".." in type_:
        return None
    f = FIXTURES / f"{prefix}_{type_}.json"
    return f.read_bytes() if f.is_file() else None


class Handler(BaseHTTPRequestHandler):
    def send(self, code, body, ctype):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def json(self, body):
        self.send(200, body if isinstance(body, bytes) else json.dumps(body), MIME[".json"])

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        u = urlsplit(self.path)
        path, q = u.path, parse_qs(u.query)
        type_ = (q.get("type") or [""])[0]
        parts = [p for p in path.split("/") if p]

        if path == "/" or path == "/poe1/economy" or path == "/poe1/economy/":
            return self.redirect("/poe1/economy/covens/skill-gems")
        if len(parts) == 4 and parts[:2] == ["poe1", "economy"]:
            cat = parts[3]
            if cat in CATEGORIES:
                if q.get("store"):
                    theme = (q.get("theme") or ["exalted"])[0]
                    tab = (q.get("tab") or [""])[0]
                    tab = tab if tab.isalpha() else None
                    return self.send(200, store_page(parts[2], cat, theme, tab), MIME[".html"])
                return self.send(200, page(parts[2], cat), MIME[".html"])
        if path == "/poe1/api/data/index-state":
            return self.json((FIXTURES / "index-state.json").read_bytes())
        if path == "/poe1/api/economy/stash/current/item/overview":
            return self.json(fixture("stash", type_) or {"lines": []})
        if path == "/poe1/api/economy/exchange/current/overview":
            return self.json(fixture("exchange", type_) or {"lines": []})
        if path.startswith("/api/data/") or path.startswith("/poe1/api/"):
            # legacy itemoverview / currencyoverview and anything else: empty
            return self.json({"lines": []})
        if parts and parts[0] in STATIC_DIRS:
            f = (ROOT / Path(*parts)).resolve()
            if (ROOT / parts[0]).resolve() in f.parents and f.is_file():
                return self.send(200, f.read_bytes(), MIME.get(f.suffix, "application/octet-stream"))
        self.send(404, "not found", "text/plain; charset=utf-8")

    def redirect(self, to):
        self.send_response(302)
        self.send_header("Location", to)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("[preview] " + (fmt % args) + "\n")


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"GemCheck preview: http://127.0.0.1:{port}/poe1/economy/covens/skill-gems", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
