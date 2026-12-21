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
SCRIPTS = ["/preview/shim.js", "/src/interceptor.js", "/src/data.js",
           "/src/loader.js", "/src/content.js"]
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
