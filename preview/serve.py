#!/usr/bin/env python3
"""
Local preview server for the VTuber explainer.

Serves the project root (so ../audio.wav and ../chalkboard_scenes work) and
supports HTTP Range requests, which the <audio> element needs for seeking.

    python3 preview/serve.py [port]
"""
import os
import sys
import mimetypes
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_PORT = 8010


class RangeHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Cache-Control', 'no-store, max-age=0')
        super().end_headers()

    def send_head(self):
        range_header = self.headers.get('Range')
        if not range_header:
            return super().send_head()

        path = self.translate_path(self.path)
        if os.path.isdir(path):
            return super().send_head()
        if not os.path.exists(path):
            self.send_error(404, 'File not found')
            return None

        try:
            f = open(path, 'rb')
        except OSError:
            self.send_error(404, 'File not found')
            return None

        size = os.fstat(f.fileno()).st_size
        start, end = 0, size - 1
        try:
            unit, _, spec = range_header.partition('=')
            if unit.strip().lower() != 'bytes':
                raise ValueError
            first, _, last = spec.strip().partition('-')
            if first:
                start = int(first)
                if last:
                    end = int(last)
            elif last:
                start = max(0, size - int(last))
            start = max(0, min(start, size - 1))
            end = max(start, min(end, size - 1))
        except (ValueError, TypeError):
            f.close()
            self.send_error(416, 'Invalid Range')
            return None

        length = end - start + 1
        ctype = self.guess_type(path)
        self.send_response(206)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Range', 'bytes %d-%d/%d' % (start, end, size))
        self.send_header('Content-Length', str(length))
        self.end_headers()
        f.seek(start)
        return _LimitedReader(f, length)


class _LimitedReader:
    """Wrap a file so copyfile() only streams the requested range."""
    def __init__(self, fp, remaining):
        self.fp = fp
        self.remaining = remaining

    def read(self, amount=-1):
        if self.remaining <= 0:
            return b''
        if amount is None or amount < 0:
            amount = self.remaining
        else:
            amount = min(amount, self.remaining)
        data = self.fp.read(amount)
        self.remaining -= len(data)
        return data

    def close(self):
        try:
            self.fp.close()
        except Exception:
            pass


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_PORT
    mimetypes.add_type('audio/wav', '.wav')
    mimetypes.add_type('text/javascript', '.js')
    mimetypes.add_type('font/woff2', '.woff2')
    server = ThreadingHTTPServer(('127.0.0.1', port), RangeHandler)
    print('VTuber preview: http://127.0.0.1:%d/preview/' % port)
    print('Serving: %s' % ROOT)
    print('Press Ctrl+C to stop.')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nStopped.')


if __name__ == '__main__':
    main()
