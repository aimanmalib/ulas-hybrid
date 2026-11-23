"""J21: write the .srt subtitle file for the video from the REAL word timings in work/data.js (`vp data`: narration word
start/end in video seconds). One cue per sentence; a comma ends a cue once it holds `HAD` words, and no cue holds more than `MAKS` words.
  python3 docs/media/video/srt.py <out.srt>"""
import json
import sys
from pathlib import Path

D = Path(__file__).resolve().parent
HAD = 6
MAKS = 15
s = (D / "work" / "data.js").read_text()
data = json.loads(s[s.index("{"):s.rindex("}") + 1])


def masa(t):
    ms = round(t * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


cues, kini = [], []
for bid in data["garis"]["sari_kata"]:
    for i, w in enumerate(data["kata"][bid]):
        kini.append(w)
        akhir = i == len(data["kata"][bid]) - 1
        if akhir or w["w"][-1] in ".?:" or (w["w"][-1] == "," and len(kini) >= HAD) or len(kini) >= MAKS:
            cues.append(kini)
            kini = []
tamat = [min(c[-1]["b"] + 0.25, cues[n + 1][0]["a"] - 0.01) if n + 1 < len(cues) else c[-1]["b"] + 0.25 for n, c in enumerate(cues)]
teks = "".join(f"{n + 1}\n{masa(c[0]['a'])} --> {masa(tamat[n])}\n{' '.join(w['w'] for w in c)}\n\n" for n, c in enumerate(cues))
Path(sys.argv[1]).write_text(teks)
print(len(cues), "cues ->", sys.argv[1])
