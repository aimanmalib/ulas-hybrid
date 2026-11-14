import { useEffect, useState } from 'react';

/** Keadaan talian pelayar (`online`/`offline`). Hanya untuk papar; tiada permintaan rangkaian dibuat untuk menyemaknya. */
export function useDalamTalian(): boolean {
  const [ada, setAda] = useState(() => globalThis.navigator?.onLine !== false);
  useEffect(() => {
    const naik = () => setAda(true);
    const turun = () => setAda(false);
    window.addEventListener('online', naik);
    window.addEventListener('offline', turun);
    return () => {
      window.removeEventListener('online', naik);
      window.removeEventListener('offline', turun);
    };
  }, []);
  return ada;
}
