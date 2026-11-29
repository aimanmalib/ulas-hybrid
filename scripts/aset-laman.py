"""J24: home page product captures, light and dark, EN and BM, from the REAL app (synthetic sample class only).

Builds the app in e2e mode, serves it on 127.0.0.1:4317, runs docs/media/video/tangkap.py once per theme and language
(stops after the screen named in config aset.henti; J36: a pupil whose recorded draft was kept), then crops the boxes it records into public/laman/*.webp.
Crop sizes and quality live in config/laman.json ("aset"). Run on the host:
  python3 scripts/aset-laman.py
  python3 scripts/aset-laman.py --potong-sahaja   # crop again from the last captures
"""
import json
import os
import signal
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from PIL import Image

AKAR = Path(__file__).resolve().parents[1]
KERJA = AKAR / "docs/media/video/work/laman"
KELUAR = AKAR / "public/laman"
CFG = json.loads((AKAR / "config/laman.json").read_text())["aset"]
# J48: port from ULAS_PORT_ASET (another project's preview may hold 4317); a busy port stops the run before any capture,
# so the captures can never come from someone else's server.
PORT = os.environ.get("ULAS_PORT_ASET", "4317")
ASAS = f"http://127.0.0.1:{PORT}"
VARIAN = [(b, t) for b in ("en", "ms") for t in ("terang", "gelap")]


def port_bebas() -> bool:
    with socket.socket() as s:
        return s.connect_ex(("127.0.0.1", int(PORT))) != 0


def tangkap():
    if not port_bebas():
        raise SystemExit(f"port {PORT} is in use by another server; set ULAS_PORT_ASET to a free port")
    subprocess.run(["pnpm", "-s", "build", "--mode", "e2e"], cwd=AKAR, check=True)
    pelayan = subprocess.Popen(["pnpm", "-s", "preview", "--host", "127.0.0.1", "--port", PORT, "--strictPort"], cwd=AKAR,
                               start_new_session=True)
    try:
        for _ in range(60):
            try:
                urllib.request.urlopen(ASAS + "/", timeout=2)
                break
            except OSError:
                time.sleep(1)
        for b, t in VARIAN:
            d = KERJA / f"{b}-{t}"
            d.mkdir(parents=True, exist_ok=True)
            env = {**os.environ, "ASAS": ASAS, "ASET": str(d), "BAHASA": b, "TEMA": t, "HENTI": CFG["henti"],
                   "MURID": ",".join(CFG["murid_pilihan"][b]),
                   "TELEFON": CFG.get("telefon", "")}
            print("capture", b, t, flush=True)
            subprocess.run([sys.executable, str(AKAR / "docs/media/video/tangkap.py")], env=env, check=True)
    finally:
        os.killpg(pelayan.pid, signal.SIGTERM)  # pnpm + vite child: kill the whole group, the port is freed
        pelayan.wait(timeout=30)


def potong():
    KELUAR.mkdir(parents=True, exist_ok=True)
    for b, t in VARIAN:
        d = KERJA / f"{b}-{t}"
        kotak = json.loads((d / "kotak.json").read_text())
        for nama, s in CFG["potong"].items():
            nama_kotak = s["kotak"][b] if isinstance(s["kotak"], dict) else s["kotak"]  # R65: one list per language
            kk = [kotak[s["fail"]][n] for n in nama_kotak]
            skala = CFG["skala_peranti"]
            x = min(k["x"] for k in kk) + s["dx"]
            y = min(k["y"] for k in kk) + s["dy"]
            w, h = s["w"], (s["h"][b] if isinstance(s["h"], dict) else s["h"])  # R65: h per language
            img = Image.open(d / f"{s['fail']}.png").convert("RGB")
            img = img.crop((x * skala, y * skala, (x + w) * skala, (y + h) * skala))
            lebar = s["lebar_keluar"]
            img = img.resize((lebar, round(img.height * lebar / img.width)), Image.LANCZOS)
            out = KELUAR / f"{nama}-{b}-{t}.webp"
            img.save(out, "WEBP", quality=CFG["kualiti_webp"], method=6)
            saiz = out.stat().st_size
            print(out.relative_to(AKAR), img.size, saiz)
            if saiz > CFG["bait_maks"]:
                sys.exit(f"{out.name}: {saiz} bytes > {CFG['bait_maks']}")


if __name__ == "__main__":
    if "--potong-sahaja" not in sys.argv:
        tangkap()
    potong()
