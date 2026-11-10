import { useCallback, useEffect, useState } from 'react';
import { appConfig, type Tema } from '../config';

function temaAwal(): Tema {
  const simpan = globalThis.localStorage?.getItem(appConfig.kunci_storan.tema);
  return appConfig.tema.find((t) => t === simpan) ?? 'auto';
}

/** `auto` = ikut `prefers-color-scheme` (tiada atribut); selainnya `data-tema` pada <html>. */
export function pasangTema(tema: Tema): void {
  const akar = document.documentElement;
  if (tema === 'auto') akar.removeAttribute('data-tema');
  else akar.setAttribute('data-tema', tema);
}

export function useTema(): [Tema, (t: Tema) => void] {
  const [tema, setTema] = useState<Tema>(temaAwal);
  useEffect(() => pasangTema(tema), [tema]);
  const tukar = useCallback((t: Tema) => {
    globalThis.localStorage?.setItem(appConfig.kunci_storan.tema, t);
    setTema(t);
  }, []);
  return [tema, tukar];
}
