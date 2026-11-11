// Dimuatkan dalam Chrome kontena oleh spike.ts. Memanggil Prompt API Chrome terus: Firebase AI Logic `ONLY_ON_DEVICE`
// membalut API yang sama (create → prompt dengan responseConstraint). Halaman ini tidak membuat permintaan rangkaian.
/* global LanguageModel */
window.__muat = null;

window.statusNano = async (opsyen) => {
  if (typeof LanguageModel === 'undefined') return { ada_api: false, status: 'tiada-api' };
  try {
    return { ada_api: true, status: await LanguageModel.availability(opsyen) };
  } catch (e) {
    return { ada_api: true, status: 'ralat', ralat: { name: e.name, message: e.message } };
  }
};

// Mesti dipanggil dengan gerak isyarat pengguna (CDP userGesture) bila model `downloadable`.
window.sediakan = (opsyen) => {
  window.__mula_create = Date.now();
  LanguageModel.create({
    ...opsyen,
    monitor(m) { m.addEventListener('downloadprogress', (e) => { window.__muat = e.loaded; }); },
  }).then((s) => { window.__create = { ok: true, ms: Date.now() - window.__mula_create }; s.destroy(); },
    (e) => { window.__create = { ok: false, ralat: { name: e.name, message: e.message } }; });
  return 'dimulakan';
};

window.ujiSatu = async ({ createOptions, sistem, teks, skema }) => {
  const t0 = performance.now();
  let sesi;
  try {
    sesi = await LanguageModel.create({ ...createOptions, initialPrompts: [{ role: 'system', content: sistem }] });
    const keluar = await sesi.prompt(teks, { responseConstraint: skema });
    return { ok: true, teks: keluar, ms: Math.round(performance.now() - t0) };
  } catch (e) {
    return { ok: false, ralat: { name: e.name, message: String(e.message).slice(0, 300) }, ms: Math.round(performance.now() - t0) };
  } finally {
    sesi?.destroy();
  }
};
