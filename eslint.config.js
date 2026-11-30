import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2023, globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // D9: tiada analitik / Performance Monitoring. Remote Config hanya dalam src/kit/remoteConfig.ts (D137, blok di bawah).
      'no-restricted-imports': [
        'error',
        {
          paths: ['firebase/analytics', 'firebase/performance', 'firebase/remote-config'],
          patterns: ['@firebase/analytics*', '@firebase/performance*', '@firebase/remote-config*'],
        },
      ],
    },
  },
  {
    files: ['src/kit/remoteConfig.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: ['firebase/analytics', 'firebase/performance'], patterns: ['@firebase/analytics*', '@firebase/performance*'] },
      ],
    },
  },
  {
    files: ['scripts/**/*.{js,mjs}', '*.config.{js,ts}'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2023, globals: globals.node },
  },
);
