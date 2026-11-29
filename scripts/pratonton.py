"""Shared by the home page capture scripts (tangkap-laman-j24.py, ukur-wira-r65.py): build in e2e mode, serve with vite preview."""
import contextlib
import os
import signal
import subprocess
import time
import urllib.request
from pathlib import Path

AKAR = Path(__file__).resolve().parents[1]


@contextlib.contextmanager
def pelayan(port: str, bina: bool = True):
    """Yields the base URL; the whole pnpm + vite process group is stopped afterwards so the port is freed."""
    if bina:
        subprocess.run(["pnpm", "-s", "build", "--mode", "e2e"], cwd=AKAR, check=True)
    proses = subprocess.Popen(["pnpm", "-s", "preview", "--host", "127.0.0.1", "--port", port, "--strictPort"], cwd=AKAR,
                              start_new_session=True)
    asas = f"http://127.0.0.1:{port}"
    try:
        for _ in range(60):
            try:
                urllib.request.urlopen(asas + "/", timeout=2)
                break
            except OSError:
                time.sleep(1)
        yield asas
    finally:
        os.killpg(proses.pid, signal.SIGTERM)
        proses.wait(timeout=30)
