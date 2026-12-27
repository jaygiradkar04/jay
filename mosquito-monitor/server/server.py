"""Stores detections in SQLite and serves the dashboard. Standard library only.

  MONITOR_TOKEN=secret python server/server.py --host 0.0.0.0     # real use
  python server/server.py --demo                                  # simulated data
"""
import argparse
import hmac
import json
import math
import os
import random
import sqlite3
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

HERE = Path(__file__).parent
MAX_BODY = 1024


class Store:
    def __init__(self, path):
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.lock = threading.Lock()
        with self.lock, self.db:
            self.db.execute("CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY, ts REAL NOT NULL,"
                            " device TEXT NOT NULL, freq_hz REAL NOT NULL, confidence REAL NOT NULL)")
            self.db.execute("CREATE INDEX IF NOT EXISTS events_ts ON events(ts)")

    def add(self, device, freq, confidence, ts=None):
        with self.lock, self.db:
            self.db.execute("INSERT INTO events (ts, device, freq_hz, confidence) VALUES (?,?,?,?)",
                            (ts or time.time(), device, freq, confidence))

    def since(self, ts):
        with self.lock:
            rows = self.db.execute("SELECT ts, device, freq_hz, confidence FROM events WHERE ts >= ? ORDER BY ts", (ts,))
            return [dict(zip(("ts", "device", "freq_hz", "confidence"), r)) for r in rows]


def parse_event(body):
    """Validate a device's JSON. Raises ValueError if anything is off."""
    e = json.loads(body)
    if not isinstance(e, dict):
        raise ValueError("expected an object")
    device = e.get("device")
    if not isinstance(device, str) or not 1 <= len(device) <= 40:
        raise ValueError("device must be 1-40 characters")
    nums = []
    for key, lo, hi in (("freq_hz", 100, 2000), ("confidence", 0, 1)):
        v = e.get(key)
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not lo <= v <= hi:
            raise ValueError(f"{key} must be a number from {lo} to {hi}")
        nums.append(float(v))
    return device, *nums


def make_server(host, port, store, token, demo=False):
    class Handler(BaseHTTPRequestHandler):
        def reply(self, code, body, ctype="application/json"):
            data = body if isinstance(body, bytes) else json.dumps(body).encode()
            self.send_response(code)
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            url = urlsplit(self.path)
            if url.path == "/":
                return self.reply(200, (HERE / "dashboard.html").read_bytes(), "text/html; charset=utf-8")
            if url.path == "/api/events":
                try:
                    days = min(90, max(1, int(parse_qs(url.query).get("days", ["7"])[0])))
                except ValueError:
                    return self.reply(400, {"error": "days must be a whole number"})
                return self.reply(200, {"demo": demo, "events": store.since(time.time() - days * 86400)})
            self.reply(404, {"error": "not found"})

        def do_POST(self):
            if urlsplit(self.path).path != "/api/events":
                return self.reply(404, {"error": "not found"})
            sent = self.headers.get("X-Device-Token", "")
            if not token or not hmac.compare_digest(sent.encode(), token.encode()):
                return self.reply(401, {"error": "bad or missing X-Device-Token"})
            try:
                n = int(self.headers.get("Content-Length", ""))
                if not 0 < n <= MAX_BODY:
                    raise ValueError("body too large or empty")
                event = parse_event(self.rfile.read(n))
            except ValueError as err:
                return self.reply(400, {"error": str(err)})
            store.add(*event)
            self.reply(201, {"ok": True})

    return ThreadingHTTPServer((host, port), Handler)


def add_demo_data(store, days=30):
    """Simulated detections with a dusk peak and a smaller dawn peak."""
    rng, now = random.Random(7), time.time()
    for h in range(days * 24):
        ts = now - h * 3600
        hour = time.localtime(ts).tm_hour
        for device, scale in (("bedroom", 1.0), ("balcony", 1.9)):
            rate = scale * (0.05 + 1.6 * math.exp(-((hour - 20) / 1.8) ** 2) + 0.6 * math.exp(-((hour - 5) / 1.5) ** 2))
            for _ in range(sum(rng.random() < rate / 6 for _ in range(6))):
                store.add(device, rng.gauss(480, 60), rng.uniform(0.6, 0.99), ts - rng.random() * 3600)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--host", default="127.0.0.1", help="use 0.0.0.0 so the ESP32 can reach it")
    ap.add_argument("--port", type=int, default=8080)
    ap.add_argument("--db", default=str(HERE / "detections.db"))
    ap.add_argument("--demo", action="store_true", help="simulated data, kept in memory only")
    args = ap.parse_args()
    token = os.environ.get("MONITOR_TOKEN", "")
    if not token and not args.demo:
        sys.exit("Set MONITOR_TOKEN to the DEVICE_TOKEN in config.h (or use --demo).")
    store = Store(":memory:" if args.demo else args.db)
    if args.demo:
        add_demo_data(store)
    print(f"Dashboard: http://{args.host}:{args.port}")
    try:
        make_server(args.host, args.port, store, token, args.demo).serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
