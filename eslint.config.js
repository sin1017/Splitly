import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'
import refresh from 'eslint-plugin-react-refresh'
import globals from 'globals'

export default tseslint.config(
  { ignores: ['dist/**', '.wrangler/**', 'public/**', 'node_modules/**', 'coverage/**', 'wireframe/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': hooks, 'react-refresh': refresh },
    rules: {
      ...hooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'react-hooks/incompatible-library': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  { files: ['server/**/*.ts'], languageOptions: { globals: globals.worker } },
  { files: ['src/components/ui/*.tsx'], rules: { 'react-refresh/only-export-components': 'off' } },
  { files: ['server/**/*.mjs', 'scripts/*.mjs'], languageOptions: { globals: globals.node } },
  { files: ['vite.config.ts', 'eslint.config.js'], languageOptions: { globals: globals.node } },
)
