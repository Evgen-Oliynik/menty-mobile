// No copy is hardcoded: text inside `<Text>` (or any `…Text` component) comes from i18n.
const text =
  ':matches(JSXElement[openingElement.name.name=/Text$/], JSXElement[openingElement.name.property.name=/Text$/])';
const expression = `${text} > JSXExpressionContainer`;

const selectors = [
  `${text} > JSXText[value=/\\S/]`,
  `${expression} > Literal[value=/\\S/]`,
  `${expression} > TemplateLiteral > TemplateElement[value.raw=/\\S/]`,
  `${expression} > :matches(ConditionalExpression, LogicalExpression, BinaryExpression) > Literal[value=/\\S/]`,
];

const message =
  'Raw string inside <Text>: put it in src/i18n/en.json and use t().';

module.exports = [
  'error',
  ...selectors.map((selector) => ({ selector, message })),
];
