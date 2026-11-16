// J1h: buang nilai kunci web (apiKey Firebase `key=`, site key reCAPTCHA `k=`) dari HAR bukti sebelum ia masuk repo (D48, D49:
// pohon git tidak menyimpan nilai berbentuk kunci). Nilai awam itu muncul dalam URL pertukaran App Check dan iframe reCAPTCHA.
const paramSulit = new Set(['key', 'k']);
const dalamUrl = /([?&](?:key|k)=)[^&"#\s]+/g;

export const tapisUrl = (s: string): string => s.replace(dalamUrl, '$1[dibuang]');

interface NamaNilai {
  name: string;
  value: string;
}
interface EntriHar {
  request: { url: string; headers: NamaNilai[]; queryString?: NamaNilai[] };
  response: { headers: NamaNilai[]; redirectURL?: string };
}

export function tapisKunciHar(har: { log: { entries: EntriHar[] } }): void {
  for (const e of har.log.entries) {
    e.request.url = tapisUrl(e.request.url);
    e.request.queryString = e.request.queryString?.map((q) => (paramSulit.has(q.name) ? { ...q, value: '[dibuang]' } : q));
    e.request.headers = e.request.headers.map((h) => ({ ...h, value: tapisUrl(h.value) }));
    e.response.headers = e.response.headers.map((h) => ({ ...h, value: tapisUrl(h.value) }));
    if (e.response.redirectURL) e.response.redirectURL = tapisUrl(e.response.redirectURL);
  }
}
