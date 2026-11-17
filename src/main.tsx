import './zodTetap';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { PembekalI18n } from './i18n';
import { pasangPengawalFetch } from './keluar/hantarAwan';
import { daftarSw } from './pwa/daftar';
import './app/token.css';

// Pengawal keluar dipasang sebelum apa-apa modul Firebase dimuat (J6, D55).
pasangPengawalFetch();

const akar = document.getElementById('akar');
if (!akar) throw new Error('#akar tiada dalam index.html');

createRoot(akar).render(
  <StrictMode>
    <PembekalI18n>
      <App />
    </PembekalI18n>
  </StrictMode>,
);

daftarSw();
