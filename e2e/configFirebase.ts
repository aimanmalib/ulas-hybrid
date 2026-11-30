// D137: Firebase Installations + Remote Config palsu untuk e2e (tiada rangkaian sebenar), bentuk jawapan REST yang SDK web baca:
// Installations = fid + refreshToken + authToken; Remote Config = entries + state + templateVersion dengan pengepala ETag (tanpa ETag
// SDK tidak mengaktifkan templat). `mod`: templat sah, `gagal` (permintaan Remote Config gagal di rangkaian) atau `tamat` (tiada jawapan
// dalam had masa config; jawapan lewat tidak lagi dibaca).
import type { Route } from '@playwright/test';
import aiCfg from '../config/ai.json' with { type: 'json' };
import keluarCfg from '../config/keluar.json' with { type: 'json' };

export const [HOS_INSTALLATIONS, HOS_RC] = keluarCfg.config_firebase.hos as [string, string];
export const HOS_CONFIG: readonly string[] = keluarCfg.config_firebase.hos;
export const RC = aiCfg.remote_config;
/** Token palsu yang Installations pulangkan; log "Apa yang keluar" mesti menyembunyikannya. */
export const TOKEN_PALSU = 'e2e-token-pemasangan';

export type ModRc = { model: string[]; frasa?: string[] } | 'gagal' | 'tamat';

const CORS = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'ETag' };

/** Jawab permintaan ke hos config Firebase; `false` = bukan hos itu (pemanggil mengendalikannya). */
export async function jawabConfigFirebase(route: Route, mod: ModRc): Promise<boolean> {
  const hos = new URL(route.request().url()).hostname;
  if (hos === HOS_INSTALLATIONS) {
    const badan = { name: 'projects/e2e/installations/fid', fid: 'cE2eFid000000000000000', refreshToken: 'e2e-segar', authToken: { token: TOKEN_PALSU, expiresIn: '604800s' } };
    await route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(badan) });
    return true;
  }
  if (hos !== HOS_RC) return false;
  if (mod === 'gagal') {
    await route.abort('failed');
    return true;
  }
  const entries = mod === 'tamat' ? { [RC.parameter.model_awan]: '["gemini-2.5-pro"]' } : {
    [RC.parameter.model_awan]: JSON.stringify(mod.model),
    [RC.parameter.frasa_dilarang]: JSON.stringify(mod.frasa ?? []),
  };
  const jawab = () => route.fulfill({ status: 200, contentType: 'application/json', headers: { ...CORS, ETag: 'e2e-etag-1' }, body: JSON.stringify({ entries, state: 'UPDATE', templateVersion: '7' }) });
  if (mod === 'tamat') setTimeout(() => void jawab().catch(() => undefined), RC.had_masa_ms + 3000);
  else await jawab();
  return true;
}
