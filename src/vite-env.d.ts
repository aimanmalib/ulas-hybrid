/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Disuntik oleh vite.config.ts (binaan `production` sahaja, D48). */
  readonly VITE_ULAS_FIREBASE_API_KEY?: string;
  /** Site key App Check, disuntik sama seperti apiKey (D49). */
  readonly VITE_ULAS_APPCHECK_SITE_KEY?: string;
}
