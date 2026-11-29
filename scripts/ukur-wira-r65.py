"""R65 (juri J65): is the home page hero readable on a phone? Measures the comment text size inside the hero capture.

The app sets comment text at 16 CSS px; a capture cut w CSS px wide (config/laman.json aset.potong) and shown d px wide puts that
text at 16 * d / w px on screen. Run after `pnpm -s build --mode e2e` (or without --tanpa-bina to build first), on the host:
  ULAS_PORT=<free port> python3 scripts/ukur-wira-r65.py [--tanpa-bina]
Writes docs/bukti/r65/{iphone13,d1440,w320}.png (light theme, EN) and docs/bukti/r65/ukur.json; exits 1 when the
text is under 11 px on WebKit iPhone 13 or any page overflows sideways at 320, 390 or 1440 px.
"""
import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

from pratonton import pelayan

AKAR = Path(__file__).resolve().parents[1]
KELUAR = AKAR / "docs/bukti/r65"
PORT = os.environ.get("ULAS_PORT", "4319")
ASAS = f"http://127.0.0.1:{PORT}"
EN = json.loads((AKAR / "src/i18n/en.json").read_text())
POTONG = json.loads((AKAR / "config/laman.json").read_text())["aset"]["potong"]
SAIZ_TEKS_APLIKASI = 16
MIN_PX = 11

UKUR_JS = """() => {
  const img = [...document.querySelectorAll('figure img')].find((i) => i.offsetParent && i.complete && i.naturalWidth > 0);
  const html = document.documentElement;
  return {src: img ? img.currentSrc : null, lebar: img ? img.clientWidth : 0,
          limpahan: [html.scrollWidth, html.clientWidth]};
}"""


def main():
    hasil = {}
    with pelayan(PORT, bina="--tanpa-bina" not in sys.argv):
        KELUAR.mkdir(parents=True, exist_ok=True)
        with sync_playwright() as p:
            for enjin, nama, opsyen in [
                (p.webkit, "iphone13", p.devices["iPhone 13"]),
                (p.webkit, "w320", {**p.devices["iPhone 13"], "viewport": {"width": 320, "height": 640}}),
                (p.chromium, "d1440", {"viewport": {"width": 1440, "height": 900}}),
            ]:
                b = enjin.launch()
                ctx = b.new_context(**opsyen, color_scheme="light", locale="en-GB")
                ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ASAS) else r.abort())
                pg = ctx.new_page()
                pg.goto(ASAS + "/", wait_until="networkidle")
                pg.get_by_role("button", name=EN["app.bahasa.en"]).click()
                fig = pg.locator("figure").first
                fig.scroll_into_view_if_needed()
                pg.wait_for_function("[...document.querySelectorAll('figure img')].some((i) => i.offsetParent && i.complete && i.naturalWidth > 0)")
                pg.wait_for_timeout(500)
                u = pg.evaluate(UKUR_JS)
                kunci = "wira-telefon" if "wira-telefon-" in (u["src"] or "") else "wira"
                u["potong"] = kunci
                u["teks_px"] = round(SAIZ_TEKS_APLIKASI * u["lebar"] / POTONG[kunci]["w"], 2)
                # Phones: the screen with the hero frame in view (the 320 px whole page is laman-w320.jpg); desktop: the first screen.
                if nama == "d1440":
                    pg.evaluate("window.scrollTo(0, 0)")
                    pg.wait_for_timeout(300)
                pg.screenshot(path=KELUAR / f"{nama}.png")
                hasil[nama] = u
                b.close()
    (KELUAR / "ukur.json").write_text(json.dumps(hasil, indent=1) + "\n")
    print(json.dumps(hasil, indent=1))
    buruk = [k for k, v in hasil.items() if v["limpahan"][0] > v["limpahan"][1]]
    if hasil["iphone13"]["teks_px"] < MIN_PX:
        buruk.append(f"iphone13 teks {hasil['iphone13']['teks_px']} px < {MIN_PX}")
    if buruk:
        sys.exit(f"R65 gagal: {buruk}")


if __name__ == "__main__":
    main()
