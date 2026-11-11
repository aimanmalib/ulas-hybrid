/** Pecah teks tampal (TSV dari Excel/Sheets) atau CSV (koma atau koma bertitik, petikan RFC 4180) kepada sel. */

function pembatasCsv(teks: string): ',' | ';' {
  const barisPertama = teks.split(/\r?\n/, 1)[0] ?? '';
  const koma = barisPertama.split(',').length;
  const titikKoma = barisPertama.split(';').length;
  return titikKoma > koma ? ';' : ',';
}

export function pecahJadual(mentah: string): string[][] {
  const teks = mentah.replace(/^\uFEFF/, '');
  const pembatas = teks.includes('\t') ? '\t' : pembatasCsv(teks);
  const baris: string[][] = [];
  let sel = '';
  let semasa: string[] = [];
  let dalamPetikan = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (dalamPetikan) {
      if (c === '"' && teks[i + 1] === '"') {
        sel += '"';
        i++;
      } else if (c === '"') dalamPetikan = false;
      else sel += c;
      continue;
    }
    if (c === '"' && sel.trim() === '') {
      dalamPetikan = true;
      sel = '';
    } else if (c === pembatas) {
      semasa.push(sel.trim());
      sel = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && teks[i + 1] === '\n') i++;
      semasa.push(sel.trim());
      baris.push(semasa);
      semasa = [];
      sel = '';
    } else sel += c;
  }
  semasa.push(sel.trim());
  baris.push(semasa);
  return baris.filter((b) => b.some((s) => s !== ''));
}
