"""J21: lay out the video timeline from the REAL narration lengths (video/work/suara/<id>.mp3, made by `pakej video suara`,
copied byte-for-byte into work/suara/). Writes `babak` (scene windows), `suara` (line starts), `sari_kata` and `video.panjang`
into garis.json. Gaps live in garis.json `jadual`.
  python3 docs/media/video/jadual.py"""
import json
import subprocess
from pathlib import Path

D = Path(__file__).resolve().parent
G = json.loads((D / "garis.json").read_text())
J = G["jadual"]
ids = [b["id"] for b in json.loads((D / "skrip.json").read_text())["baris"]]


def tempoh(i):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                          str(D / "work" / "suara" / f"{i}.mp3")], capture_output=True, text=True, check=True).stdout
    return float(out)


t, mula = J["awal_s"], {}
for i in ids:
    mula[i] = round(t, 2)
    t += tempoh(i) + J.get("sela_khas_s", {}).get(i, J["sela_s"])
panjang = round(t - J.get("sela_khas_s", {}).get(ids[-1], J["sela_s"]) + J["akhir_s"], 1)
babak = {}
for n, i in enumerate(ids):
    a = 0 if n == 0 else round(mula[i] - J["masuk_s"], 2)
    b = panjang if n == len(ids) - 1 else round(mula[ids[n + 1]] - J["masuk_s"], 2)
    babak[i] = [a, b]
G["video"]["panjang"] = panjang
G["babak"], G["suara"], G["sari_kata"] = babak, mula, ids
(D / "garis.json").write_text(json.dumps(G, ensure_ascii=False, indent=1) + "\n")
print("panjang", panjang, json.dumps(babak))
