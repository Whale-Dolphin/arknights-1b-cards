#!/usr/bin/env python3
"""Zero-cache local HTTP server so browser refreshes always load latest CSS/JS."""
import http.server
import socketserver
import os

PORT = 8765
ROOT = "/Users/whaledolphin/.gemini/antigravity/scratch/arknights-1b-cards"

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, format, *args):
        pass

class ReuseServer(socketserver.TCPServer):
    allow_reuse_address = True

if __name__ == "__main__":
    with ReuseServer(("", PORT), NoCacheHandler) as httpd:
        print(f"No-cache PRTS server running on http://localhost:{PORT}/", flush=True)
        httpd.serve_forever()
