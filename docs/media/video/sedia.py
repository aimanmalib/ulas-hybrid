"""P8: prepare stage data next to the captures. Copies the container screens (docs/bukti/p8/n-*.png) into work/aset/ and writes
work/aset/salin.js: window.SALIN (rows of the real "Copy all" clipboard text), window.VIDEO_NANO (docs/bukti/p8/video-nano.json),
J21: window.UKURAN (on-device minutes for the class = drafts + note classifier, summed from docs/bukti/j9/peranti-*/ like
docs/MEASUREMENTS.md), window.RAKAMAN_NOTA (date of the recorded teacher-note reading, data/rakaman/) and J30: window.RAKAMAN_KIT
(date of the recorded cloud kit, data/rakaman/ tarikh_kit).
  python3 docs/media/video/sedia.py"""
import datetime
import json
import shutil
from pathlib import Path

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
