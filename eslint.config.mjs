import { defineConfig } from 'eslint/config'
import tseslint from '@electron-toolkit/eslint-config-ts'
import eslintConfigPrettier from '@electron-toolkit/eslint-config-prettier'
import eslintPluginReact from 'eslint-plugin-react'
import eslintPluginReactHooks from 'eslint-plugin-react-hooks'
import eslintPluginReactRefresh from 'eslint-plugin-react-refresh'

export default defineConfig(
  {
    ignores: [
      '**/node_modules',
      '**/dist',
      '**/out',
      '.agents/**',
      // Kit backup snapshots and vendored gates: git already ignores these, so
      // linting them reports defects in copies nobody can commit.
      '.anti-slop/**',
      'src/renderer/src/components/ui/**',
      'src/renderer/src/lib/highlighter.tsx',
      'src/renderer/src/hooks/use-highlighted-code.ts',
      'src/renderer/src/hooks/use-mobile.ts',
      'scripts/anti-slop/**'
    ]
  },
  tseslint.configs.recommended,
  eslintPluginReact.configs.flat.recommended,
  eslintPluginReact.configs.flat['jsx-runtime'],
  {
    settings: {
      react: {
        version: 'detect'
      }
    }
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': eslintPluginReactHooks,
      'react-refresh': eslintPluginReactRefresh
    },
    rules: {
      ...eslintPluginReactHooks.configs.recommended.rules,
      ...eslintPluginReactRefresh.configs.vite.rules
    }
  },
  {
    files: ['scripts/checks/**/*.mjs', 'scripts/codex-usage.mjs'],
    rules: {
      // Plain node CLI scripts: JSDoc on the exported helpers is enough.
      '@typescript-eslint/explicit-function-return-type': 'off'
    }
  },
  eslintConfigPrettier
)
