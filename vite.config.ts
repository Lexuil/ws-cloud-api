import { defineConfig } from 'vite-plus'

export default defineConfig({
  fmt: {
    ignorePatterns: ['.agents/**', '.claude/**', 'skills-lock.json'],
    objectWrap: 'collapse',
    semi: false,
    singleAttributePerLine: true,
    singleQuote: true,
    sortImports: {
      customGroups: [{ elementNamePattern: ['vue'], groupName: 'vue' }],
      groups: [
        'vue',
        'type-import',
        ['value-builtin', 'value-external'],
        'type-internal',
        'value-internal',
        ['type-parent', 'type-sibling', 'type-index'],
        ['value-parent', 'value-sibling', 'value-index'],
        'unknown'
      ]
    },
    trailingComma: 'none'
  },
  lint: {
    ignorePatterns: ['.agents/**', '.claude/**'],
    categories: { correctness: 'error', perf: 'error', suspicious: 'error' },
    env: { builtin: true },
    options: { typeAware: true, typeCheck: true },
    plugins: ['unicorn', 'typescript', 'oxc', 'import', 'promise', 'vue'],
    rules: {
      // Message order, retries and pagination depend on sequential awaits.
      'eslint/no-await-in-loop': 'off',
      // Names from `neverthrow`, used in tests.
      'eslint/no-underscore-dangle': ['error', { allow: ['_unsafeUnwrap', '_unsafeUnwrapErr'] }],
      'import/no-duplicates': 'error',
      // Stylesheets and fonts are imported for their side effects.
      'import/no-unassigned-import': 'off',
      'typescript/consistent-type-imports': 'error',
      'typescript/no-explicit-any': 'error',
      'typescript/no-non-null-assertion': 'error'
    }
  },
  staged: { '*': 'vp check --fix' }
})
