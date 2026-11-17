import type { Kit, Ulasan } from '../kelas/skema';
import type { KunciTeks } from '../i18n';

type T = (k: KunciTeks, n?: Record<string, string | number>) => string;

/** Tarikh rakaman (YYYY-MM-DD) dalam bahasa UI; UTC supaya tarikh tidak beralih ikut zon waktu pelayar. */
export function tarikhRakaman(tarikh: string, bahasa: 'ms' | 'en'): string {
  return new Intl.DateTimeFormat(bahasa === 'ms' ? 'ms-MY' : 'en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${tarikh}T00:00:00Z`));
}

/** "Chrome 143" dari "143.0.7499.40". */
export const chromeUtama = (versi: string) => versi.split('.')[0] ?? versi;

/** Lencana sumber kit. Kit rakaman TIDAK PERNAH berbunyi "Cloud" sahaja: sentiasa "recorded" + tarikh (PRAHANTAR §9.1). */
export function labelSumberKit(kit: Pick<Kit, 'sumber' | 'rakaman'>, t: T, bahasa: 'ms' | 'en'): string {
  return kit.rakaman ? t('kit.sumber.rakaman', { tarikh: tarikhRakaman(kit.rakaman.tarikh, bahasa) }) : t(`kit.sumber.${kit.sumber}` as KunciTeks);
}

/**
 * Lencana sumber ulasan. Draf rakaman = "<model> · recorded (tarikh, Chrome n)", tidak pernah "On device" sahaja. Nama model dari fail
 * rakaman (D59, dibetulkan D60: manifest model dalam profil = Gemini Nano `v3Nano`, walaupun bendera Gemma 4 hidup), bukan nama tertanam.
 */
export function labelSumberUlasan(u: Pick<Ulasan, 'sumber' | 'rakaman'>, t: T, bahasa: 'ms' | 'en'): string {
  return u.rakaman
    ? t('ulasan.sumber.rakaman', { model: u.rakaman.model, tarikh: tarikhRakaman(u.rakaman.tarikh, bahasa), chrome: chromeUtama(u.rakaman.versi_chrome) })
    : t(`ulasan.sumber.${u.sumber}` as KunciTeks);
}
