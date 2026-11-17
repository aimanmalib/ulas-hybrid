// Ringkasan laporan Lighthouse (dipanggil oleh scripts/lighthouse.sh): skor setiap larian, median setiap profil, metrik utama,
// dan audit kebolehcapaian/amalan terbaik yang gagal (id sahaja). Ambang PRD §2.2 dibaca dari config/ukuran.json `lighthouse`.
import { readdirSync, readFileSync } from 'node:fs';

const [folder, url, mesin] = process.argv.slice(2);
const ukuran = JSON.parse(readFileSync(new URL('../config/ukuran.json', import.meta.url), 'utf8'));
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const profil = {};
for (const f of readdirSync(folder).filter((n) => n.endsWith('.json')).sort()) {
  const r = JSON.parse(readFileSync(`${folder}/${f}`, 'utf8'));
  const nama = f.replace(/-\d+\.json$/, '');
  const skor = (k) => Math.round((r.categories[k]?.score ?? 0) * 100);
  const gagal = (k) =>
    (r.categories[k]?.auditRefs ?? []).map((a) => r.audits[a.id]).filter((a) => a && a.score !== null && a.score < 1 && a.scoreDisplayMode === 'binary').map((a) => a.id);
  (profil[nama] ??= { larian: [] }).larian.push({
    masa: r.fetchTime,
    lighthouse: r.lighthouseVersion,
    // Indeks penanda aras CPU Lighthouse untuk mesin ini (lebih rendah = CPU lebih perlahan; pendikitan 4x didarab atasnya).
    penanda_aras_cpu: Math.round(r.environment?.benchmarkIndex ?? 0),
    pelayar: r.environment?.hostUserAgent?.match(/(?:Headless)?Chrome\/[\d.]+/)?.[0] ?? null,
    prestasi: skor('performance'),
    kebolehcapaian: skor('accessibility'),
    amalan_terbaik: skor('best-practices'),
    fcp_ms: Math.round(r.audits['first-contentful-paint'].numericValue),
    lcp_ms: Math.round(r.audits['largest-contentful-paint'].numericValue),
    tbt_ms: Math.round(r.audits['total-blocking-time'].numericValue),
    cls: Number(r.audits['cumulative-layout-shift'].numericValue.toFixed(3)),
    bait_dipindah: r.audits['total-byte-weight'].numericValue,
    gagal_kebolehcapaian: gagal('accessibility'),
    gagal_amalan_terbaik: gagal('best-practices'),
  });
}
for (const p of Object.values(profil)) {
  p.median = { prestasi: median(p.larian.map((l) => l.prestasi)), kebolehcapaian: median(p.larian.map((l) => l.kebolehcapaian)) };
}
const ambang = ukuran.lighthouse;
console.log(JSON.stringify({ url, mesin: mesin || null, ambang, profil, lulus: Object.values(profil).every((p) => p.median.prestasi >= ambang.prestasi && p.median.kebolehcapaian >= ambang.kebolehcapaian) }, null, 2));
