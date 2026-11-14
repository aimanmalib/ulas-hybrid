/**
 * Salin ke papan keratan di peranti. Clipboard API dahulu (konteks selamat); sandaran `execCommand` untuk pelayar lama/WebKit
 * yang menolak tanpa gerak isyarat terus. Tiada rangkaian.
 */
export async function salinTeks(teks: string): Promise<boolean> {
  try {
    if (typeof globalThis.navigator?.clipboard?.writeText === 'function') {
      await navigator.clipboard.writeText(teks);
      return true;
    }
  } catch {
    // jatuh ke sandaran di bawah
  }
  try {
    const kawasan = document.createElement('textarea');
    kawasan.value = teks;
    kawasan.setAttribute('readonly', '');
    kawasan.style.position = 'fixed';
    kawasan.style.opacity = '0';
    document.body.appendChild(kawasan);
    kawasan.select();
    const ok = document.execCommand('copy');
    kawasan.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Muat turun fail yang dibina dalam pelayar (Blob + pautan `download`); tiada permintaan rangkaian. */
export function muatTurun(namaFail: string, isi: string, jenis: string): void {
  const url = URL.createObjectURL(new Blob([isi], { type: jenis }));
  const a = document.createElement('a');
  a.href = url;
  a.download = namaFail;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
