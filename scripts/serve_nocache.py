#!/usr/bin/env python3
"""Zero-cache local HTTP server so browser refreshes always load latest CSS/JS.

Serves the repository root (the parent of this scripts/ directory). Threaded with a deep
listen backlog, because the page loads ~10 ES modules in parallel and a default
socketserver resets some of those connections.
"""
import http.server
from functools import partial
from pathlib import Path

PORT = 8765
ROOT = Path(__file__).resolve().parent.parent


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, format, *args):
        pass


if __name__ == "__main__":
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    # default listen backlog (5) is smaller than the browser's burst of parallel module requests
    http.server.ThreadingHTTPServer.request_queue_size = 64
    handler = partial(NoCacheHandler, directory=str(ROOT))
    with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler) as httpd:
        print(f"No-cache PRTS server running on http://localhost:{PORT}/ (root: {ROOT})", flush=True)
        httpd.serve_forever()
