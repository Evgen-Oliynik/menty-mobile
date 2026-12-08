// Fails when src/api/generated/ differs from what the contract generates now.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const committed = 'src/api/generated';
// Beside the committed folder, so the generated import of the mutator is the same.
const fresh = fs.mkdtempSync('src/api/check-');

const files = (dir) =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(dir, path.join(entry.parentPath, entry.name)),
    );

const read = (file) =>
  fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined;

try {
  execFileSync('pnpm', ['exec', 'orval'], {
    stdio: 'inherit',
    env: { ...process.env, ORVAL_OUTPUT: fresh },
  });
  const stale = [...new Set([...files(committed), ...files(fresh)])].filter(
    (file) => read(path.join(committed, file)) !== read(path.join(fresh, file)),
  );
  if (stale.length > 0) {
    console.error(
      `${committed}/ is stale, run \`pnpm api:generate\`:\n  ${stale.join('\n  ')}`,
    );
    process.exitCode = 1;
  }
} finally {
  fs.rmSync(fresh, { recursive: true, force: true });
}
