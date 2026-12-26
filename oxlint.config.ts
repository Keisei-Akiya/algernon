import { defineConfig } from 'oxlint'

export default defineConfig({
  plugins: ['typescript', 'unicorn', 'oxc', 'import'],
  categories: { correctness: 'error', suspicious: 'error' },
  options: { typeAware: true },
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: [
          {
            regex: '^\\.{1,2}(/|$)',
            message: 'Use absolute imports instead of relative imports.',
          },
        ],
      },
    ],
  },
  ignorePatterns: ['node_modules', '.cloudflare', '.wrangler', 'dist'],
})
