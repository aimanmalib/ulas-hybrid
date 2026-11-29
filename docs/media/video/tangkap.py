"""P8: capture the REAL Ulas UI for the demo video -> work/aset/*.png + kotak.json (CSS px boxes for cursor/click overlays).

Runs against the local production build in e2e mode (`pnpm -s build --mode e2e && pnpm -s preview --port 4317`), host Chromium,
EN, light theme, 1440 x 900 at 2x. Every request that is not 127.0.0.1 is blocked; the cloud call (generateContent) gets HTTP 400,
so the app offers its recorded run (J3, real Firebase AI Logic output, labelled "recorded" with its date). Synthetic data only.
  python3 docs/media/video/tangkap.py
J24: home page captures reuse this flow with TEMA=gelap, BAHASA=ms, ASET=<dir> and HENTI=<screen> (scripts/aset-laman.py; J36 = d-ulasan-dikekal).
"""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

AKAR = Path(__file__).resolve().parents[3]
ASET = Path(os.environ.get("ASET", Path(__file__).parent / "work" / "aset"))
ASET.mkdir(parents=True, exist_ok=True)
ASAS = os.environ.get("ASAS", "http://127.0.0.1:4317")
BAHASA = os.environ.get("BAHASA", "en")
TEMA = os.environ.get("TEMA", "terang")
HENTI = os.environ.get("HENTI", "")
# R65: TELEFON="390x844" = after the HENTI screen, the same page again at that phone viewport (<HENTI>-telefon.png, same boxes),
# so the home page hero on a phone shows the comment at a readable size instead of the desktop screen shrunk to a third.
TELEFON = os.environ.get("TELEFON", "")
# EN = the UI strings of the capture language (name kept from P8; BAHASA=ms reads ms.json).
EN = json.loads((AKAR / f"src/i18n/{BAHASA}.json").read_text())
kotak: dict = {}
NOTA_TEKS = "Reads extra storybooks every week."
NOTA_MURID = ["Wong Zhi Jia", "Kavya a/p Subramaniam"]
# R60: LOG_HIDUP=docs/bukti/r60/log-hidup.json = the log row of the one live cloud kit (R57h) replaces the local failed kit row before
# the /keluar shots, so the guard scene shows the real successful request; refused unless the local payload has the same byte size.
LOG_HIDUP = json.loads((AKAR / os.environ["LOG_HIDUP"]).read_text()) if os.environ.get("LOG_HIDUP") else None


GANTI_LOG = """h => new Promise((jadi, gagal) => { const o = indexedDB.open('ulas'); o.onerror = () => gagal(o.error);
  o.onsuccess = () => { const st = o.result.transaction('log_keluar', 'readwrite').objectStore('log_keluar'), r = st.getAll();
    r.onsuccess = () => { const kit = r.result.filter(x => x.status !== 'pengawal');
      if (kit.length !== 1 || kit[0].saiz !== h.saiz) return gagal(new Error('local kit rows ' + JSON.stringify(kit.map(x => [x.status, x.saiz]))));
      st.put({...kit[0], status: h.status, model: h.model, masa: Date.parse(h.masa_utc)});
      st.transaction.oncomplete = () => jadi([kit[0].status, kit[0].saiz, '->', h.status, h.model, h.masa_utc]); }; }; })"""


def kotak_el(pg, loc):
    b = loc.first.bounding_box()
    sx, sy = pg.evaluate("[scrollX, scrollY]")
    return {"x": round(b["x"] + sx), "y": round(b["y"] + sy), "w": round(b["width"]), "h": round(b["height"])}


def laluan(r):
    if "127.0.0.1" in r.request.url:
        return r.continue_()
    if "generatecontent" in r.request.url.lower():
        return r.fulfill(status=400, content_type="application/json", body='{"error":{"code":400,"message":"video"}}')
    return r.abort()


def tangkap(pg, nama, penuh=True, **k):
    pg.wait_for_timeout(600)
    pg.screenshot(path=ASET / f"{nama}.png", full_page=penuh)
    kotak[nama] = {"saiz": pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.scrollHeight]"),
                   **{n: kotak_el(pg, l) for n, l in k.items()}}
    print(nama, kotak[nama]["saiz"])
    if nama == HENTI and TELEFON:
        lebar, tinggi = (int(n) for n in TELEFON.split("x"))
        pg.set_viewport_size({"width": lebar, "height": tinggi})
        pg.evaluate("window.scrollTo(0, 0)")
        pg.wait_for_timeout(800)
        pg.screenshot(path=ASET / f"{nama}-telefon.png", full_page=True)
        kotak[f"{nama}-telefon"] = {"saiz": pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.scrollHeight]"),
                                     **{n: kotak_el(pg, l) for n, l in k.items()}}
        print(f"{nama}-telefon", kotak[f"{nama}-telefon"]["saiz"])
    if nama == HENTI:
        (ASET / "kotak.json").write_text(json.dumps(kotak, indent=1))
        raise SystemExit(0)


with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2, color_scheme="dark" if TEMA == "gelap" else "light",
                        locale="ms-MY" if BAHASA == "ms" else "en-GB",
                        **({"timezone_id": "UTC"} if LOG_HIDUP else {}))
    ctx.route("**/*", laluan)
    pg = ctx.new_page()
    pg.set_default_timeout(120_000)
    pg.goto(ASAS + "/", wait_until="networkidle")
    pg.get_by_role("button", name=EN[f"app.bahasa.{BAHASA}"]).click()
    pg.get_by_role("button", name=EN[f"app.tema.{TEMA}"]).click()
    cth = pg.get_by_role("button", name=EN["laman.contoh"])
    tangkap(pg, "d-laman", penuh=False, contoh=cth)
    cth.click()
    pg.get_by_role("table").wait_for(timeout=30_000)
    tangkap(pg, "d-murid", seterusnya=pg.get_by_role("link", name=EN["murid.seterusnya"]), jadual=pg.get_by_role("table"))
    pg.get_by_role("link", name=EN["murid.seterusnya"]).click()
    pg.get_by_role("button", name=EN["konteks.simpan"]).click()
    panel = pg.get_by_role("button", name=EN["keluar.panel_buka"])
    tangkap(pg, "d-konteks", semak=panel, tulis=pg.get_by_role("button", name=EN["konteks.tulis_kit"]))
    panel.click()
    pg.wait_for_timeout(800)
    tangkap(pg, "d-konteks-semak", tutup=pg.get_by_role("button", name=EN["keluar.panel_tutup"]),
            tajuk=pg.get_by_text(EN["keluar.panel_tajuk"]), payload=pg.get_by_label(EN["keluar.payload"]),
            tulis=pg.get_by_role("button", name=EN["konteks.tulis_kit"]),
            panel=pg.get_by_label(EN["keluar.payload"]).locator("xpath=ancestor::section[1]"))
    pg.get_by_role("button", name=EN["konteks.tulis_kit"]).click()
    pg.get_by_text(EN["kit.sumber.TEMPLAT"], exact=True).first.wait_for(timeout=60_000)
    tangkap(pg, "d-kit-templat", main=pg.get_by_role("button", name=EN["rakaman.main"]))
    pg.get_by_role("button", name=EN["rakaman.main"]).click()
    pg.wait_for_url("**/ulasan")
    pg.wait_for_timeout(1500)
    # J48: the "Where this class was written" card (gallery 08 and the video scene of the hybrid split).
    tangkap(pg, "d-ulasan-rakaman", eksport=pg.get_by_role("link", name=EN["ulasan.ke_eksport"]),
            hibrid=pg.get_by_role("region", name=EN["hibrid.tajuk"]))
    # J36: a pupil whose recorded on-device draft was KEPT: list badge "Built-in AI · recorded" and no "Validator checks" list.
    # MURID (comma list, config/laman.json aset.murid_pilihan) = preferred pupils, tried first; then the list order.
    dikekal = pg.locator("ol li").filter(has=pg.locator("[data-status='rakaman']"))
    print("kept recorded drafts in list:", dikekal.count())
    pilihan = [n for n in os.environ.get("MURID", "").split(",") if n]
    calon = [dikekal.filter(has_text=n).first for n in pilihan] + [dikekal.nth(i) for i in range(dikekal.count())]
    for li in calon:
        if not li.count():
            continue
        li.locator("button, a").first.click()
        pg.wait_for_timeout(500)
        if pg.get_by_role("list", name=EN["ulasan.bendera"]).count() == 0:
            break
    else:
        raise SystemExit("J36: no recorded draft without validator flags")
    print("kept pupil:", pg.locator("#tajuk-murid-ulasan").inner_text())
    pg.evaluate("window.scrollTo(0, 0)")
    tangkap(pg, "d-ulasan-dikekal", en=pg.get_by_label(re.compile(re.escape(EN["ulasan.teks.en"]))),
            bm=pg.get_by_label(re.compile(re.escape(EN["ulasan.teks.ms"]))),
            senarai=pg.locator("section[aria-labelledby='tajuk-senarai-ulasan']"),
            butiran=pg.locator("section[aria-labelledby='tajuk-murid-ulasan']"),
            murid=pg.locator("#tajuk-murid-ulasan"),
            sumber=pg.locator("section[aria-labelledby='tajuk-murid-ulasan'] [data-sumber]"))
    # A student whose recorded draft failed today's validator: list badge "Template" or "Flagged", reasons under "Validator checks".
    lis = pg.locator("ol li").filter(has_text=re.compile(f'{EN["ulasan.status.TEMPLAT"]}|{EN["ulasan.status.bendera"]}'))
    print("flagged/template in list:", lis.count())
    lis.first.locator("button, a").first.click()
    pg.wait_for_timeout(800)
    semak = pg.get_by_role("list", name=EN["ulasan.bendera"]).first
    semak.scroll_into_view_if_needed()
    tangkap(pg, "d-ulasan-bendera", semak=semak, en=pg.get_by_label(re.compile(re.escape(EN["ulasan.teks.en"]))),
            senarai=pg.locator("section[aria-labelledby='tajuk-senarai-ulasan']"),
            butiran=pg.locator("section[aria-labelledby='tajuk-murid-ulasan']"))
    teks = pg.get_by_label(re.compile(re.escape(EN["ulasan.teks.en"]))).first
    teks.click()
    pg.keyboard.press("Control+End")
    pg.keyboard.type(" Well done this term.")
    pg.get_by_role("heading", name=EN["ulasan.tajuk"]).click()
    pg.wait_for_timeout(800)
    tangkap(pg, "d-ulasan-sunting", en=teks)
    # J21: a pupil whose teacher note became an observation code (recorded run): note -> code -> sentence in the comment.
    for nama in NOTA_MURID:
        pg.locator("ol li").filter(has_text=nama).first.locator("button, a").first.click()
        pg.wait_for_timeout(800)
        if pg.locator("[data-ujian='pemerhatian']").count():
            break
    kod = pg.locator("[data-ujian='pemerhatian']").first
    kod.scroll_into_view_if_needed()
    print("note pupil:", nama, "codes:", kod.inner_text())
    tangkap(pg, "d-nota", nota=pg.get_by_text(NOTA_TEKS, exact=True), kod=kod,
            en=pg.get_by_label(re.compile(re.escape(EN["ulasan.teks.en"]))))
    en = pg.get_by_label(re.compile(re.escape(EN["ulasan.teks.en"]))).first.input_value()
    kotak["d-nota"].update(murid=nama, nota_teks=NOTA_TEKS, kod_teks=kod.inner_text(), ayat=[x for x in re.split(r"(?<=\.) ", en) if "read" in x.lower()])
    pg.get_by_role("navigation", name=EN["kelas.langkah"]).get_by_role("link", name=EN["kit.tajuk"]).click()
    pg.get_by_text(EN["kit.bank"]).first.wait_for(timeout=30_000)
    tangkap(pg, "d-kit-rakaman", bank=pg.get_by_text(EN["kit.bank"]))
    pg.get_by_role("navigation", name=EN["kelas.langkah"]).get_by_role("link", name=EN["eksport.tajuk"]).click()
    pg.get_by_text(re.compile("^" + re.escape(EN["eksport.pratonton"].split("{")[0]))).first.wait_for(timeout=30_000)
    salin = pg.get_by_role("button", name=EN["eksport.salin_semua"])
    tangkap(pg, "d-eksport", salin=salin, jadual=pg.get_by_role("table"))
    ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=ASAS)
    salin.click()
    pg.wait_for_timeout(800)
    (ASET / "salin.tsv").write_text(pg.evaluate("navigator.clipboard.readText()"))
    tangkap(pg, "d-eksport-salin", penuh=False, salin=salin)
    pg.goto(ASAS + "/keluar", wait_until="networkidle")
    if LOG_HIDUP:
        print("live log row:", pg.evaluate(GANTI_LOG, LOG_HIDUP))
        pg.reload(wait_until="networkidle")
    tangkap(pg, "d-keluar")
    # J21: "Test the guard" sends the planted canary record through fetch; the guard blocks it and the log gains an entry.
    uji = pg.get_by_role("button", name=EN["keluar.pengawal_uji"])
    uji.scroll_into_view_if_needed()
    tangkap(pg, "d-pengawal-0", uji=uji, rekod=pg.get_by_label(EN["keluar.pengawal_rekod"]))
    uji.click()
    status = pg.locator("[data-status='pengawal_disekat']")
    status.wait_for(timeout=30_000)
    tangkap(pg, "d-pengawal", uji=uji, status=status, log=pg.locator("details[data-status='pengawal']"))
    ctx.close()
    b.close()

(ASET / "kotak.json").write_text(json.dumps(kotak, indent=1))
