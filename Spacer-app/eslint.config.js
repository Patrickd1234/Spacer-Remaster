import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'e2e/stack/supabase/functions', 'e2e/test-results', 'e2e/playwright-report']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    // Build config runs in Node, not the browser
    files: ['vite.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    // Playwright tests and the test-stack scripts run in Node; page.evaluate
    // callbacks run in the browser, so both sets of globals apply
    files: ['playwright.config.js', 'e2e/**/*.{js,mjs}'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      // Playwright fixtures are named `use`, which this rule mistakes for React's
      'react-hooks/rules-of-hooks': 'off',
    },
  },
])
