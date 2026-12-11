const prettier = require('eslint-config-prettier/flat');
const expo = require('eslint-config-expo/flat');
const { defineConfig } = require('eslint/config');
const globals = require('globals');

const noRawText = require('./lint/no-raw-text');

module.exports = defineConfig([
  { ignores: ['.expo/', 'dist/', 'coverage/', 'ios/', 'android/'] },
  expo,
  prettier,
  {
    files: ['**/*.spec.{js,ts,tsx}', '__mocks__/**'],
    languageOptions: { globals: globals.jest },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.spec.{ts,tsx}'],
    plugins: { local: { rules: { 'no-raw-text': noRawText } } },
    rules: { 'local/no-raw-text': 'error' },
  },
]);
