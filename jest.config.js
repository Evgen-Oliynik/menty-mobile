const preset = require('jest-expo/jest-preset');

// FlashList ships ES modules, which the preset leaves untransformed.
const [nodeModules, ...rest] = preset.transformIgnorePatterns;

module.exports = {
  preset: 'jest-expo',
  setupFiles: ['@shopify/flash-list/jestSetup'],
  transformIgnorePatterns: [
    nodeModules.replace('(?!(', '(?!(@shopify/flash-list|'),
    ...rest,
  ],
};
