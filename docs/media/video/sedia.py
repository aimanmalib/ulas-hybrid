"""P8: prepare stage data next to the captures. Copies the container screens (docs/bukti/p8/n-*.png) into work/aset/ and writes
work/aset/salin.js: window.SALIN (rows of the real "Copy all" clipboard text), window.VIDEO_NANO (docs/bukti/p8/video-nano.json),
J21: window.UKURAN (on-device minutes for the class = drafts + note classifier, summed from docs/bukti/j9/peranti-*/ like
docs/MEASUREMENTS.md), window.RAKAMAN_NOTA (date of the recorded teacher-note reading, data/rakaman/) and J30: window.RAKAMAN_KIT
(date of the recorded cloud kit, data/rakaman/ tarikh_kit).
R60: work/aset/d-kit-hidup.png = the kit screen of the one LIVE cloud kit (R57h, D128; real Chrome 158, 1920 wide) cut to the
1440 CSS px column the other captures use (+ its box in kotak.json), and window.KIT_HIDUP (date, model, seconds from
docs/bukti/r57/hidup.json) for the scene chip.
  python3 docs/media/video/sedia.py"""
import datetime
import json
import shutil
from pathlib import Path

from PIL import Image

D = Path(__file__).resolve().parent
AKAR = D.parents[2]
ASET = D / "work" / "aset"
for f in sorted((AKAR / "docs/bukti/p8").glob("n-jana-*.png")) + [AKAR / "docs/bukti/p8/n-ulasan-sedia.png"]:
    shutil.copy(f, ASET / f.name)
baris = [r.split("\t") for r in (ASET / "salin.tsv").read_text().splitlines() if r.strip()]
nano = json.loads((AKAR / "docs/bukti/p8/video-nano.json").read_text())


def minit(label):
    d = AKAR / "docs/bukti/j9" / f"peranti-{label}"
    ms = sum(json.loads(r)["masa_ms"] for f in ("draf.jsonl", "pemerhatian.jsonl") for r in (d / f).read_text().splitlines() if r.strip())
    return f"{round(ms / 1000) / 60:.1f}"


ukuran = {"minit": minit("lalai"), "minit_gemma4": minit("gemma4")}
rakaman = json.loads((AKAR / "data/rakaman/kelas-4-amanah.json").read_text())


def tarikh(iso):
    return datetime.date.fromisoformat(iso).strftime("%-d %b %Y")


nota = {"tarikh": tarikh(rakaman["pemerhatian"]["tarikh"])}
kit = {"tarikh": tarikh(rakaman["tarikh_kit"])}
(ASET / "salin.js").write_text(f"window.SALIN={json.dumps(baris, ensure_ascii=False)};\nwindow.VIDEO_NANO={json.dumps(nano, ensure_ascii=False)};\n"
                               f"window.UKURAN={json.dumps(ukuran)};\nwindow.RAKAMAN_NOTA={json.dumps(nota)};\n"
                               f"window.RAKAMAN_KIT={json.dumps(kit)};\n")
print(len(baris), "rows;", nano.get("availability"), ukuran, nota, kit)

# R60: live kit. The 928 px content column starts at x 489 on the 1920 capture (scrollbar included) and at x 256 on 1440 captures.
POTONG_X = 489 - 256
KAD_KIT = {"x": 506 - POTONG_X - 8, "y": 272, "w": 500, "h": 62}  # "Written by Cloud · Model · Written … 23.7 s", measured on kit-1920.png
r57 = sorted((D / "work" / "r57").glob("2026*/kit-penuh-1920.png"))
sumber = r57[-1] if r57 else AKAR / "docs/bukti/r57/kit-hidup-1920.png"
im = Image.open(sumber).convert("RGB")
im.crop((POTONG_X, 0, POTONG_X + 1440, im.height)).save(ASET / "d-kit-hidup.png")
kotak_f = ASET / "kotak.json"
kotak = json.loads(kotak_f.read_text())
kotak["d-kit-hidup"] = {"saiz": [1440, im.height], "kad": KAD_KIT, "sumber": str(sumber.relative_to(AKAR))}
kotak_f.write_text(json.dumps(kotak, indent=1))
hidup = json.loads((AKAR / "docs/bukti/r57/hidup.json").read_text())["kit"]
kit_hidup = {"tarikh": datetime.datetime.fromisoformat(hidup["t"].replace("Z", "+00:00")).strftime("%-d %b %Y"), "model": hidup["model"],
             "saat": hidup["saat_dipapar_aplikasi"], "sumber": hidup["sumber"]}
with (ASET / "salin.js").open("a") as f:
    f.write(f"window.KIT_HIDUP={json.dumps(kit_hidup)};\n")
print("live kit:", sumber.name, im.size, kit_hidup)
