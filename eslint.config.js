import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['**/dist/', '**/dist-sample/', '**/node_modules/', '**/.wrangler/', 'apps/manager/drizzle/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { languageOptions: { globals: { ...globals.node } } },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // The sample build swaps '@/lib/transport' for an in-browser backend, so the network goes only through it.
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: "Use send from '@/lib/transport'." },
        { name: 'EventSource', message: "Use openEventSource from '@/lib/transport'." },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^\\.\\.?/(.*/)?transport(\\.ts)?$',
              message: "Import '@/lib/transport': the sample build swaps only that specifier.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/src/lib/transport.ts'],
    rules: { 'no-restricted-globals': 'off' },
  },
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
)
