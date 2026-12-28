"""Loopback-only HTTP UI. No remote URLs, telemetry, or user-content disk writes."""
import argparse
import json
import mimetypes
import os
from pathlib import Path
import secrets
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
import webbrowser

from .engine import Engine
from .policy import UserError

ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
UI = ROOT / "ui"


def make_server(port=0, engine=None, token=None):
    engine = engine or Engine()
    token = token or secrets.token_urlsafe(32)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass  # Do not log prompts, screenshots, auth values, or request URLs.

        def send(self, status, body, mime="application/json"):
            data = json.dumps(body).encode() if mime == "application/json" else body
            self.send_response(status)
            self.send_header("Content-Type", mime)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
            self.end_headers()
            try:
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def trusted(self, api=False):
            expected = f"127.0.0.1:{self.server.server_port}"
            if self.headers.get("Host") != expected:
                self.send(403, {"error": "Invalid host."})
                return False
            origin = self.headers.get("Origin")
            if origin and origin != "http://" + expected:
                self.send(403, {"error": "Cross-origin requests are disabled."})
                return False
            if api and not secrets.compare_digest(self.headers.get("X-Stride-Token", ""), token):
                self.send(403, {"error": "Please reopen Stride to restore your local session."})
                return False
            return True

        def do_GET(self):
            path = urlsplit(self.path).path
            if not self.trusted(api=path.startswith("/api/")):
                return
            if path == "/api/status":
                self.send(200, engine.snapshot())
            elif path == "/api/health":
                try:
                    models = engine.client.models()
                    self.send(200, {"connected": True, "models": models, "platform": sys.platform})
                except UserError as exc:
                    self.send(200, {"connected": False, "models": [], "error": str(exc), "platform": sys.platform})
            elif path in ("/", "/index.html", "/app.js", "/studio.js", "/style.css", "/logo.svg", "/practice.html", "/practice.js"):
                file = UI / ("index.html" if path == "/" else path[1:])
                content = file.read_bytes()
                if file.name == "index.html":
                    content = content.replace(b"__STRIDE_TOKEN__", token.encode())
                self.send(200, content, (mimetypes.guess_type(file.name)[0] or "text/plain") + "; charset=utf-8")
            else:
                self.send(404, {"error": "Not found."})

        def do_POST(self):
            if not self.trusted(api=True):
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 90000:
                    raise UserError("Invalid request size.")
                if self.headers.get("Content-Type", "").split(";")[0] != "application/json":
                    raise UserError("Expected JSON.")
                data = json.loads(self.rfile.read(size))
                if not isinstance(data, dict):
                    raise UserError("Expected a JSON object.")
                route = urlsplit(self.path).path
                if route == "/api/start":
                    engine.start(data.get("task"), data.get("model"), data.get("mode"), data.get("mask"))
                elif route == "/api/approve":
                    engine.approve(data.get("approval_id"))
                elif route == "/api/next":
                    engine.next_step()
                elif route == "/api/stop":
                    engine.stop()
                else:
                    self.send(404, {"error": "Not found."})
                    return
                self.send(200, {"ok": True})
            except (ValueError, TypeError, UserError) as exc:
                self.send(400, {"error": str(exc)})

    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.daemon_threads = True
    return server


def main():
    parser = argparse.ArgumentParser(description="Stride Local desktop assistant")
    parser.add_argument("--port", type=int, default=47831)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    server = make_server(args.port, token=os.environ.get("STRIDE_SESSION_TOKEN"))
    url = f"http://127.0.0.1:{server.server_port}"
    print(json.dumps({"url": url}), flush=True)
    if not args.no_browser:
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

