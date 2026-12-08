const { Linter } = require('eslint');

const noRawText = require('./no-raw-text');

function errors(code) {
  return new Linter().verify(code, {
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { 'no-restricted-syntax': noRawText },
  }).length;
}

describe('the no-raw-text lint rule', () => {
  it.each([
    '<Text>Hello</Text>;',
    '<Animated.Text>Hello</Animated.Text>;',
    '<Text>{"Hello"}</Text>;',
    '<Text>{`${n} min`}</Text>;',
    '<Text>{on ? "On" : off}</Text>;',
    '<Text><Text>Hello</Text></Text>;',
  ])('rejects %s', (code) => {
    expect(errors(code)).toBeGreaterThan(0);
  });

  it.each([
    '<Text>{t("app.name")}</Text>;',
    '<Text>\n  {name} {count}\n</Text>;',
    '<Text>{`${a}${b}`}</Text>;',
    '<View accessibilityLabel="x" />;',
  ])('accepts %s', (code) => {
    expect(errors(code)).toBe(0);
  });
});
