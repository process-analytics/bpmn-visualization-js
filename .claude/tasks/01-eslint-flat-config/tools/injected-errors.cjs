/*
Writes temporary files breaking at least one rule of each plugin, runs the same ESLint command as `npm run lint-check`
with the JSON formatter, and writes:
- the messages found in the injected files (file, line, rule, severity), sorted;
- the list of the other linted files.
The injected files are always deleted, even when ESLint fails.

Usage, from the repository root: node <this file> <output-folder>
*/
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const outputFolder = process.argv[2];
if (!outputFolder) {
  console.error('Usage: node injected-errors.cjs <output-folder>');
  process.exit(1);
}

const commonContent = `import { missing } from './injected-errors-missing';
import path from 'node:path';

console.log("double quotes break prettier", path, missing);
export const hasValue = [1, 2].indexOf(1) !== -1;
`;

const typescriptContent = `
export class InjectedClass {
  public value = 1;
  async withoutAwait() {
    return this.value;
  }
}
`;

const jestContent = `
describe('injected', () => {
  it.only('focused test', () => {
    expect([1].length).toBe(1);
    expect(hasValue).toBe(true);
  });
});
`;

const playwrightContent = `
beforeAll(() => {});
beforeAll(() => {});
it('pauses the page', async () => {
  await page.pause();
});
`;

const injectedFiles = {
  'src/injected-errors.ts': commonContent + typescriptContent,
  'dev/ts/injected-errors.ts': commonContent + typescriptContent,
  'scripts/utils/injected-errors.ts': commonContent + typescriptContent,
  'injected-errors.js': commonContent,
  'injected-errors.cjs': commonContent,
  'injected-errors.mjs': commonContent,
  'scripts/injected-errors.mjs': commonContent,
  'test/unit/injected-errors.test.ts': commonContent + typescriptContent + jestContent,
  'test/unit/injected-errors.cjs': commonContent + jestContent,
  'test/e2e/injected-errors.test.ts': commonContent + typescriptContent + jestContent + playwrightContent,
  'test/e2e/injected-errors.cjs': commonContent + jestContent + playwrightContent,
  'test/performance/injected-errors.test.ts': commonContent + typescriptContent + jestContent + playwrightContent,
  'test/bundles/injected-errors.test.ts': commonContent + typescriptContent + jestContent + playwrightContent,
  'test/bundles/injected-errors.cjs': commonContent + jestContent + playwrightContent,
  // must not be linted
  '.injected-errors.js': commonContent,
  'config/injected-errors.js': commonContent,
  'test/performance/data/injected-errors.js': commonContent,
};

function runEslint() {
  const eslintOutputPath = path.join(outputFolder, 'eslint-raw-output.json');
  const result = spawnSync(
    'npx',
    ['eslint', '**/*.{js,cjs,mjs,ts,cts,mts}', '--max-warnings', '0', '-f', 'json', '-o', eslintOutputPath],
    { encoding: 'utf8' },
  );
  if (!fs.existsSync(eslintOutputPath)) {
    throw new Error(`ESLint produced no output, exit ${result.status}\n${result.stdout}\n${result.stderr}`);
  }
  const eslintResults = JSON.parse(fs.readFileSync(eslintOutputPath, 'utf8'));
  fs.rmSync(eslintOutputPath);
  return eslintResults;
}

function writeReports(eslintResults) {
  const injectedMessages = [];
  const lintedInjectedFiles = [];
  const otherLintedFiles = [];
  for (const fileResult of eslintResults) {
    const file = path.relative(process.cwd(), fileResult.filePath);
    if (!(file in injectedFiles)) {
      otherLintedFiles.push(file);
      continue;
    }
    lintedInjectedFiles.push(file);
    for (const message of fileResult.messages) {
      injectedMessages.push(`${file}:${message.line} ${message.ruleId ?? 'no-rule: ' + message.message} severity=${message.severity}`);
    }
  }
  const byteOrder = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const report = {
    notLintedInjectedFiles: Object.keys(injectedFiles)
      .filter(file => !lintedInjectedFiles.includes(file))
      .sort(byteOrder),
    messages: injectedMessages.sort(byteOrder),
  };
  fs.writeFileSync(path.join(outputFolder, 'injected-errors.json'), JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(outputFolder, 'linted-files.txt'), otherLintedFiles.sort(byteOrder).join('\n') + '\n');
  console.log(
    `${report.messages.length} messages in ${lintedInjectedFiles.length} injected files, ${otherLintedFiles.length} other linted files`,
  );
}

fs.mkdirSync(outputFolder, { recursive: true });
try {
  for (const [file, content] of Object.entries(injectedFiles)) {
    fs.writeFileSync(file, content);
  }
  writeReports(runEslint());
} finally {
  for (const file of Object.keys(injectedFiles)) {
    fs.rmSync(file, { force: true });
  }
}
