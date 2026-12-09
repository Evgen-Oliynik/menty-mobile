// No copy is hardcoded: text inside `<Text>` (or any `…Text` component) comes from i18n.
const message =
  'Raw string inside <Text>: put it in src/i18n/en.json and use t().';

const hasText = (value) => /\S/.test(value);

function isTextElement(node) {
  const name = node.openingElement.name;
  const last = name.type === 'JSXMemberExpression' ? name.property : name;
  return last.type === 'JSXIdentifier' && /Text$/.test(last.name);
}

module.exports = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const report = (node) => context.report({ node, message });

    // Walks the parts of an expression that render as text. Call arguments and
    // comparison operands are not text, so they are never entered.
    function checkExpression(node) {
      switch (node.type) {
        case 'Literal':
          if (typeof node.value === 'string' && hasText(node.value))
            report(node);
          break;
        case 'TemplateLiteral':
          node.quasis.filter((q) => hasText(q.value.raw)).forEach(report);
          break;
        case 'ConditionalExpression':
          checkExpression(node.consequent);
          checkExpression(node.alternate);
          break;
        case 'LogicalExpression':
          checkExpression(node.left);
          checkExpression(node.right);
          break;
        case 'BinaryExpression':
          if (node.operator === '+') {
            checkExpression(node.left);
            checkExpression(node.right);
          }
          break;
      }
    }

    function checkChildren(children) {
      for (const child of children) {
        if (child.type === 'JSXText') {
          if (hasText(child.value)) report(child);
        } else if (child.type === 'JSXExpressionContainer') {
          checkExpression(child.expression);
        } else if (child.type === 'JSXFragment') {
          checkChildren(child.children);
        }
      }
    }

    return {
      JSXElement(node) {
        if (isTextElement(node)) checkChildren(node.children);
      },
    };
  },
};
