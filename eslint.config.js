import parser from '@typescript-eslint/parser';

export default [
  { ignores: ['dist/**', 'test-results/**', 'playwright-report/**'] },
  {
    files: ['**/*.ts'],
    languageOptions: { parser },
    rules: {
      'no-constant-condition': 'error',
      'no-unreachable': 'error',
      'no-duplicate-imports': 'error',
      'no-fallthrough': 'error',
      'eqeqeq': 'error',
      'prefer-const': 'error',
    },
  },
];
