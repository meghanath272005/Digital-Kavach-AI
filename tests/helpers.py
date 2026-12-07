import json
import socket
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

import uvicorn

from backend.app.main import create_app

ROOT = Path(__file__).resolve().parents[1]


class LiveServer:
    """Run the FastAPI app over HTTP on an OS-assigned port."""

    def __init__(self, rate_limit=1000, db_path=":memory:", **options):
        app = create_app(db_path=db_path, rate_limit=rate_limit, **options)
        self.socket = socket.socket()
        self.socket.bind(("127.0.0.1", 0))
        self.base = f"http://127.0.0.1:{self.socket.getsockname()[1]}"
        self.server = uvicorn.Server(uvicorn.Config(app, access_log=False, log_level="critical", lifespan="on"))
        self.thread = threading.Thread(target=self.server.run, kwargs={"sockets": [self.socket]}, daemon=True)
        self.thread.start()
        deadline = time.monotonic() + 10
        while not self.server.started and self.thread.is_alive() and time.monotonic() < deadline:
            time.sleep(0.01)
        if not self.server.started:
            self.close()
            raise RuntimeError("FastAPI test server did not start.")
        self.db = app.state.db

    def close(self):
        self.server.should_exit = True
        self.thread.join(timeout=10)
        self.socket.close()

    def request(self, method, path, body=None, headers=None, raw=None):
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        h = dict(headers or {})
        if raw is None and body is not None:
            h.setdefault("Content-Type", "application/json")
        if method in ("POST", "PATCH") and data is None:
            data = b""
        req = urllib.request.Request(self.base + path, data=data, method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=20) as response:
                return response.status, dict(response.headers), response.read()
        except urllib.error.HTTPError as error:
            return error.code, dict(error.headers), error.read()

    def json(self, method, path, body=None, **kw):
        status, headers, raw = self.request(method, path, body, **kw)
        try:
            return status, json.loads(raw.decode() or "null"), headers
        except ValueError:
            return status, None, headers
