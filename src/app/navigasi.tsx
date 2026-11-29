import { useMemo, useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';
import { padankan, type Padanan } from './laluan';

const PERISTIWA = 'ulas:navigasi';

function langgan(panggil: () => void): () => void {
  window.addEventListener('popstate', panggil);
  window.addEventListener(PERISTIWA, panggil);
  return () => {
    window.removeEventListener('popstate', panggil);
    window.removeEventListener(PERISTIWA, panggil);
  };
}

/** `ganti` = replace the current history entry (J57: /judge hands over to the Comments screen without a back-button loop). */
export function pergi(ke: string, ganti = false): void {
  if (ke === window.location.pathname) return;
  if (ganti) window.history.replaceState(null, '', ke);
  else window.history.pushState(null, '', ke);
  window.dispatchEvent(new Event(PERISTIWA));
}

export function useLaluan(): Padanan {
  const laluan = useSyncExternalStore(langgan, () => window.location.pathname);
  return useMemo(() => padankan(laluan), [laluan]);
}

/** Pautan dalaman: klik biasa = navigasi tanpa muat semula; klik ubah suai (Ctrl, tengah) = tingkah laku pelayar. */
export function Pautan({ href, onClick, ...lain }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  function klik(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    pergi(href);
  }
  return <a href={href} onClick={klik} {...lain} />;
}
