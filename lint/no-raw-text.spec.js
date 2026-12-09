const { Linter } = require('eslint');

const noRawText = require('./no-raw-text');

function errors(code) {
  return new Linter().verify(code, {
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { local: { rules: { 'no-raw-text': noRawText } } },
    rules: { 'local/no-raw-text': 'error' },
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
    '<Text>{on ? `${n} min` : off}</Text>;',
    "<Text>{a && (b ? 'On' : 'Off')}</Text>;",
    '<Text><>Hello</></Text>;',
    '<Text><>{"Hello"}</></Text>;',
    '<Text>{a || (b && "x")}</Text>;',
    '<Text>{n + " min"}</Text>;',
  ])('rejects %s', (code) => {
    expect(errors(code)).toBeGreaterThan(0);
  });

  it.each([
    '<Text>{t("app.name")}</Text>;',
    '<Text>\n  {name} {count}\n</Text>;',
    '<Text>{`${a}${b}`}</Text>;',
    '<Text>{t("key", { n })}</Text>;',
    '<Text>{x === "a" ? t("a") : t("b")}</Text>;',
    '<Text>{a && t("a")}</Text>;',
    '<Text><>{name}</></Text>;',
    '<View accessibilityLabel="x" />;',
  ])('accepts %s', (code) => {
    expect(errors(code)).toBe(0);
  });
});
