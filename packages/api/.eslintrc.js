module.exports = {
  parser: '@typescript-eslint/parser',
  parserOptions: {
    sourceType: 'module',
    ecmaVersion: 2021,
  },
  extends: ['eslint:recommended'],
  root: true,
  env: {
    node: true,
    jest: true,
    es2021: true,
  },
  ignorePatterns: ['.eslintrc.js', 'dist', 'node_modules', 'coverage'],
  rules: {
    // TypeScript's own compiler already catches undefined symbols and unused
    // vars far more accurately than plain ESLint parsing of TS syntax
    // (decorators, parameter properties, interfaces). Keep this lint pass as
    // a syntax-level smoke test rather than duplicating tsc's job.
    'no-undef': 'off',
    'no-unused-vars': 'off',
  },
};
