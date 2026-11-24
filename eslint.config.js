import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  // Generated output is not source: never lint build/target artefacts.
  // Nested `**/` matters: `dist` alone only matches the root folder, which let
  // server/dist declaration files contribute hundreds of misleading warnings.
  globalIgnores(['**/dist', '**/build', '**/target', '**/node_modules']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Incremental adoption: this legacy codebase has hundreds of pre-existing
      // `any` / empty-interface usages. Keep them visible as warnings instead of
      // blocking every build; new code should still avoid them.
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',

      // React Compiler advisory rules are new in eslint-plugin-react-hooks v7.
      // They report patterns that are safe today but that we migrate gradually.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/static-components': 'warn',

      // Fast-refresh diagnostics only affect HMR, never production correctness.
      'react-refresh/only-export-components': 'warn',
    },
  },
])
