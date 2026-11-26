"""J24: home page evidence: Chromium 1440 x 900 and WebKit iPhone 13, light and dark, EN, plus 320 px; overflow check; public/og.jpg.
Builds in e2e mode, serves 127.0.0.1:4318, every non-local request blocked. Output: docs/bukti/j24/*.jpg + limpahan.json
(J36: --keluar docs/bukti/j36 for a new evidence folder).
  python3 scripts/tangkap-laman-j24.py [--tanpa-bina] [--keluar <dir>]
"""
import json
import os
import signal
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

AKAR = Path(__file__).resolve().parents[1]
KELUAR = AKAR / (sys.argv[sys.argv.index("--keluar") + 1] if "--keluar" in sys.argv else "docs/bukti/j24")
ASAS = "http://127.0.0.1:4318"
EN = json.loads((AKAR / "src/i18n/en.json").read_text())


def halang(r):
    return r.continue_() if r.request.url.startswith(ASAS) else r.abort()


def ukur(pg):
    return pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")


def main():
    if "--tanpa-bina" not in sys.argv:
        subprocess.run(["pnpm", "-s", "build", "--mode", "e2e"], cwd=AKAR, check=True)
    pelayan = subprocess.Popen(["pnpm", "-s", "preview", "--host", "127.0.0.1", "--port", "4318", "--strictPort"], cwd=AKAR,
                               start_new_session=True)
    hasil = {}
    try:
        for _ in range(60):
            try:
                urllib.request.urlopen(ASAS + "/", timeout=2)
                break
            except OSError:
                time.sleep(1)
        KELUAR.mkdir(parents=True, exist_ok=True)
        with sync_playwright() as p:
            for enjin, nama, opsyen in [
                (p.chromium, "d1440", {"viewport": {"width": 1440, "height": 900}}),
                (p.webkit, "iphone13", p.devices["iPhone 13"]),
            ]:
                b = enjin.launch()
                for tema in ("terang", "gelap"):
                    ctx = b.new_context(**opsyen, color_scheme="dark" if tema == "gelap" else "light", locale="en-GB")
                    ctx.route("**/*", halang)
                    pg = ctx.new_page()
                    pg.goto(ASAS + "/", wait_until="networkidle")
                    pg.get_by_role("button", name=EN["app.bahasa.en"]).click()
                    pg.get_by_role("button", name=EN[f"app.tema.{tema}"]).click()
                    pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
                    pg.wait_for_timeout(1200)
                    pg.evaluate("window.scrollTo(0, 0)")
                    pg.wait_for_timeout(300)
                    imej = pg.evaluate("[...document.images].filter(i => i.complete && i.naturalWidth > 0 && i.offsetParent).map(i => i.getAttribute('src'))")
                    pg.screenshot(path=KELUAR / f"laman-{nama}-{tema}.jpg", full_page=True, type="jpeg", quality=78, scale="css")
                    hasil[f"{nama}-{tema}"] = {"limpahan": ukur(pg), "imej_dipapar": imej}
                    if nama == "d1440" and tema == "terang":
                        # og:image (J23 meta, 1200 x 630, <= 300 KB) regenerated from the new home page.
                        pg.set_viewport_size({"width": 1200, "height": 630})
                        pg.wait_for_timeout(400)
                        pg.screenshot(path=AKAR / "public/og.jpg", type="jpeg", quality=82)
                        hasil["og"] = {"limpahan": ukur(pg), "bait": (AKAR / "public/og.jpg").stat().st_size}
                    if nama == "iphone13" and tema == "terang":
                        pg.set_viewport_size({"width": 320, "height": 640})
                        pg.wait_for_timeout(400)
                        pg.screenshot(path=KELUAR / "laman-w320.jpg", full_page=True, type="jpeg", quality=78, scale="css")
                        hasil["w320"] = {"limpahan": ukur(pg)}
                    ctx.close()
                b.close()
    finally:
        os.killpg(pelayan.pid, signal.SIGTERM)
        pelayan.wait(timeout=30)
    (KELUAR / "limpahan.json").write_text(json.dumps(hasil, indent=1) + "\n")
    print(json.dumps(hasil, indent=1))
    buruk = [k for k, v in hasil.items() if v["limpahan"][0] > v["limpahan"][1]]
    if buruk:
        sys.exit(f"limpahan mendatar: {buruk}")


if __name__ == "__main__":
    main()
