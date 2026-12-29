"""Dev server with no-cache headers so module edits are picked up immediately.

Usage: python serve.py [port]   (default 8123)
The site itself is plain static files and also runs from `python -m http.server`.
"""
import http.server
import sys

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, max-age=0')
        super().end_headers()

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
    http.server.test(HandlerClass=NoCacheHandler, port=port)