import { z } from 'zod';

// P5h (PRD §2.2 Lighthouse): zod 4 menyusun setiap skema objek dengan `new Function` pada hurai pertama. Aplikasi ini menghurai setiap
// config sekali sahaja semasa dimuat, jadi penyusunan itu kos tanpa faedah di utas utama (diukur dalam profil laman utama). Mod
// `jitless` juga tidak memerlukan `unsafe-eval` untuk CSP. Diimport PERTAMA dalam main.tsx, sebelum modul yang menghurai config.
z.config({ jitless: true });
