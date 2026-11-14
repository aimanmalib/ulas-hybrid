import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default defineConfig((env) =>
  mergeConfig(viteConfig(env), {
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      // Ujian skrin jsdom mengambil 2 hingga 4 s biasa tetapi > 5 s bila hos dikongsi sarat (purata beban 30 diukur 14 Nov, D44).
      testTimeout: 20_000,
      setupFiles: ['tests/setup.ts'],
    },
  }),
);
