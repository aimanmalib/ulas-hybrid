"""P8: prepare stage data next to the captures. Copies the container screens (docs/bukti/p8/n-*.png) into work/aset/ and writes
work/aset/salin.js: window.SALIN (rows of the real "Copy all" clipboard text) and window.VIDEO_NANO (docs/bukti/p8/video-nano.json).
  python3 docs/media/video/sedia.py"""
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
(ASET / "salin.js").write_text(f"window.SALIN={json.dumps(baris, ensure_ascii=False)};\nwindow.VIDEO_NANO={json.dumps(nano, ensure_ascii=False)};\n")
print(len(baris), "rows;", nano.get("availability"))
