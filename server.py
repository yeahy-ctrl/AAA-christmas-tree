"""Loopback-only local server; always revalidate application code after changes."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from functools import partial


class LocalHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        if self.path.split('?', 1)[0].endswith(('/', '.html', '.js', '.mjs', '.css', '.json')):
            self.send_header('Cache-Control', 'no-store, max-age=0')
        super().end_headers()


if __name__ == '__main__':
    handler = partial(LocalHandler, directory=str(Path(__file__).resolve().parent))
    print('Open http://127.0.0.1:8765/ — press Ctrl+C to stop.', flush=True)
    ThreadingHTTPServer(('127.0.0.1', 8765), handler).serve_forever()
