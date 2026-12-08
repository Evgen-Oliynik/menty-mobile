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
    files: ['**/*.spec.{js,ts,tsx}'],
    languageOptions: { globals: globals.jest },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.spec.{ts,tsx}'],
    rules: { 'no-restricted-syntax': noRawText },
  },
]);
