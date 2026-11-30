# Evidence files

Raw evidence behind the numbers in the README, [`docs/MEASUREMENTS.md`](../MEASUREMENTS.md), the deck and the submission text. The
files are JSON or JSONL written by the measurement scripts. Field names are in Malay: for example `saat` = seconds, `murid` = pupil,
`lulus` = passed, `bait` = bytes, `templat` = template. Start from [`docs/MEASUREMENTS.md`](../MEASUREMENTS.md): it is generated from
these files (`scripts/tulis-ukuran.ts`) and links each number to the file it comes from.

Folder names follow the build plan:

| Prefix | What it is |
| --- | --- |
| `j…` | one numbered build or measurement job, for example `j9` (device runs; `j9/gpu.json` is the GPU laptop run) and `j31` (live cloud kit attempts in Chrome) |
| `p…` | one plan step, for example `p5h` (the acceptance runs behind [`docs/BUKTI-2.2.md`](../BUKTI-2.2.md)) and `p12a` (the build report of this public copy) |
| `r…` | one review round before submission, for example `r60` (the demo video checks) |
| `spike-nano` | the first Gemini Nano test, reported in [`docs/SPIKE-NANO.md`](../SPIKE-NANO.md) |

Some notes in these folders were written in Malay for the project owner during the build. They are kept as they were.
