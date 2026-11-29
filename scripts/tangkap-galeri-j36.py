"""J36: README and gallery media from the CURRENT app. Every request that is not 127.0.0.1 is aborted, so nothing reaches the
cloud. Synthetic sample class only. Needs a build in e2e mode in dist/ (scripts/aset-laman.py or `pnpm -s build --mode e2e`).
1. Gallery image 7: WebKit iPhone 13, English interface (submission materials are in English; J46), sample class in template mode (no Gemini Nano on a phone), all 30
   comments built from the kit phrase bank -> docs/media/video/work/galeri/telefon-templat.png (git-ignored; docs/media/galeri/buat.sh).
2. README GIF: Chromium 1440 x 900, EN, the recorded run of the sample class (kit recorded from the cloud, drafts recorded from
   Gemini Nano, both labelled "recorded" on screen): list badges, a kept draft (config/laman.json aset.murid_pilihan.en), then a
   draft the validator rejected, with its reason -> docs/media/ulas-demo.gif (ffmpeg).
  python3 scripts/tangkap-galeri-j36.py
"""
import json
import os
import signal
import subprocess
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

AKAR = Path(__file__).resolve().parents[1]
KELUAR = AKAR / "docs/media/video/work/galeri"
ASAS = "http://127.0.0.1:4319"
MS = json.loads((AKAR / "src/i18n/ms.json").read_text())
EN = json.loads((AKAR / "src/i18n/en.json").read_text())
N = 30


def isi(teks, **n):
    for k, v in n.items():
        teks = teks.replace("{" + k + "}", str(v))
    return teks


def gif(p):
    en = json.loads((AKAR / "src/i18n/en.json").read_text())
    murid = json.loads((AKAR / "config/laman.json").read_text())["aset"]["murid_pilihan"]["en"][0]
    bingkai = KELUAR / "gif"
    bingkai.mkdir(parents=True, exist_ok=True)
    senarai_bingkai = []

    def tangkap(pg, nama, saat):
        pg.wait_for_timeout(500)
        pg.screenshot(path=bingkai / f"{nama}.png")
        senarai_bingkai.append((nama, saat))

    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 1300}, color_scheme="light", locale="en-GB")
    ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ASAS) else r.abort())
    pg = ctx.new_page()
    pg.set_default_timeout(60_000)
    pg.goto(ASAS + "/", wait_until="networkidle")
    pg.get_by_role("button", name=en["app.bahasa.en"]).click()
    pg.get_by_role("button", name=en["app.tema.terang"]).click()
    tangkap(pg, "1-laman", 2.5)
    pg.get_by_role("button", name=en["laman.contoh"]).click()
    pg.get_by_role("table").wait_for()
    tangkap(pg, "2-murid", 2)
    pg.get_by_role("link", name=en["murid.seterusnya"]).click()
    pg.get_by_role("button", name=en["konteks.simpan"]).click()
    pg.get_by_role("navigation", name=en["kelas.langkah"]).get_by_role("link", name=en["kit.tajuk"]).click()
    pg.get_by_role("button", name=en["rakaman.main"]).click()
    pg.wait_for_url("**/ulasan")
    pg.get_by_text(en["ulasan.status.rakaman"], exact=True).first.wait_for()
    tangkap(pg, "3-rakaman", 3)  # the "Recorded run" notice at the top of the screen
    senarai = pg.locator("section[aria-labelledby='tajuk-senarai-ulasan']")
    for i, nama in enumerate((murid, "Adam bin Fauzi")):
        li = pg.locator("ol li").filter(has_text=nama).first
        li.scroll_into_view_if_needed()
        li.locator("button, a").first.click()
        # Same frame for both pupils: the list heading 400 px from the top (or as far down as the page allows).
        pg.evaluate("e => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 400)", senarai.element_handle())
        tangkap(pg, f"{4 + i}-murid", 4)
    ctx.close()
    b.close()
    # Slideshow GIF: one sharp frame per step, held for its seconds; 960 px wide, one 128-colour palette.
    senarai_fail = bingkai / "senarai.txt"
    senarai_fail.write_text("".join(f"file '{n}.png'\nduration {d}\n" for n, d in senarai_bingkai) + f"file '{senarai_bingkai[-1][0]}.png'\n")
    subprocess.run(["ffmpeg", "-hide_banner", "-v", "error", "-y", "-f", "concat", "-i", str(senarai_fail), "-vf",
                    "fps=2,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
                    str(AKAR / "docs/media/ulas-demo.gif")], check=True)
    print("gif:", (AKAR / "docs/media/ulas-demo.gif").stat().st_size, "bytes")


def main():
    pelayan = subprocess.Popen(["pnpm", "-s", "preview", "--host", "127.0.0.1", "--port", "4319", "--strictPort"], cwd=AKAR,
                               start_new_session=True)
    try:
        for _ in range(60):
            try:
                urllib.request.urlopen(ASAS + "/", timeout=2)
                break
            except OSError:
                time.sleep(1)
        KELUAR.mkdir(parents=True, exist_ok=True)
        with sync_playwright() as p:
            b = p.webkit.launch()
            ctx = b.new_context(**p.devices["iPhone 13"], color_scheme="light", locale="en-GB")
            ctx.route("**/*", lambda r: r.continue_() if r.request.url.startswith(ASAS) else r.abort())
            pg = ctx.new_page()
            pg.set_default_timeout(120_000)
            pg.goto(ASAS + "/", wait_until="networkidle")
            pg.get_by_role("button", name=EN["app.bahasa.en"]).click()
            pg.get_by_role("button", name=EN["laman.contoh"]).click()
            pg.get_by_role("table").wait_for()
            pg.get_by_role("link", name=EN["murid.seterusnya"]).click()
            pg.get_by_role("button", name=EN["konteks.simpan"]).click()
            pg.get_by_role("button", name=EN["konteks.tulis_kit"]).click()
            pg.locator("[data-sumber]:visible").first.wait_for()
            print("kit:", pg.locator("[data-sumber]:visible").first.get_attribute("data-sumber"))
            pg.get_by_role("link", name=isi(EN["kit.jana_ulasan"], n=N)).click()
            pg.get_by_role("heading", level=1, name=EN["ulasan.tajuk"]).wait_for()
            pg.get_by_role("button", name=isi(EN["ulasan.jana.templat"], n=N)).click()
            siap = pg.get_by_text(isi(EN["ulasan.kemajuan.siap"], selesai=N, jumlah=N))
            siap.wait_for(timeout=60_000)
            # Frame: template mode panel (badge, button, "Done: 30 of 30") at the top, the pupil list under it.
            pg.evaluate("e => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 300)", siap.element_handle())
            pg.wait_for_timeout(600)
            pg.screenshot(path=KELUAR / "telefon-templat.png")
            print("limpahan:", pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]"))
            b.close()
            gif(p)
    finally:
        os.killpg(pelayan.pid, signal.SIGTERM)
        pelayan.wait(timeout=30)


if __name__ == "__main__":
    main()
