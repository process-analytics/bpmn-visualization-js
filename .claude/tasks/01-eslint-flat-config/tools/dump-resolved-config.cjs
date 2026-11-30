/*
Dumps the resolved ESLint config of a list of files, normalized so that an eslintrc dump and a flat config dump can be
diffed. It calls calculateConfigForFile, the API behind `eslint --print-config`.

Usage: node dump-resolved-config.cjs <eslintrc|flat> <file-list.txt> <output.json>
*/
const fs = require('node:fs');
const path = require('node:path');

const [mode, fileListPath, outputPath] = process.argv.slice(2);
if (!['eslintrc', 'flat'].includes(mode) || !fileListPath || !outputPath) {
  console.error('Usage: node dump-resolved-config.cjs <eslintrc|flat> <file-list.txt> <output.json>');
  process.exit(1);
}

const severityToNumber = { off: 0, warn: 1, error: 2, 0: 0, 1: 1, 2: 2 };

function normalizeRules(rules = {}) {
  const effectiveRules = {};
  const disabledRules = [];
  for (const [ruleName, ruleValue] of Object.entries(rules)) {
    const [severity, ...options] = Array.isArray(ruleValue) ? ruleValue : [ruleValue];
    const severityNumber = severityToNumber[severity];
    if (severityNumber === 0) {
      disabledRules.push(ruleName);
    } else {
      effectiveRules[ruleName] = [severityNumber, ...options];
    }
  }
  return { effectiveRules: sortKeys(effectiveRules), disabledRules: disabledRules.sort() };
}

function sortKeys(object) {
  return Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b)));
}

function normalizeGlobalValue(value) {
  if (value === true || value === 'writable' || value === 'writeable') return 'writable';
  if (value === false || value === 'readonly' || value === 'readable') return 'readonly';
  return value;
}

function normalizeGlobals(globals = {}) {
  return sortKeys(Object.fromEntries(Object.entries(globals).map(([name, value]) => [name, normalizeGlobalValue(value)])));
}

function parserName(parser) {
  if (!parser) return 'espree';
  return parser.meta?.name ?? 'unknown';
}

function splitParserOptions(parserOptions = {}) {
  const { ecmaVersion, sourceType, ...otherParserOptions } = parserOptions;
  return { ecmaVersion, sourceType, otherParserOptions: sortKeys(otherParserOptions) };
}

function expandEslintrcEnvironments(environments = {}) {
  const { Legacy } = require('@eslint/eslintrc');
  const globals = {};
  // the eslintrc Linter always enables the builtin environment, see node_modules/eslint/lib/linter/linter.js:1295
  for (const [environmentName, enabled] of Object.entries({ builtin: true, ...environments })) {
    if (!enabled) continue;
    let environment = Legacy.environments.get(environmentName);
    if (!environment && environmentName.includes('/')) {
      const [pluginName, pluginEnvironmentName] = environmentName.split('/');
      environment = require(`eslint-plugin-${pluginName}`).environments?.[pluginEnvironmentName];
    }
    if (!environment) throw new Error(`Unknown environment ${environmentName}`);
    Object.assign(globals, environment.globals);
  }
  return globals;
}

function normalizeEslintrcConfig(config) {
  const { ecmaVersion, sourceType, otherParserOptions } = splitParserOptions(config.parserOptions);
  return {
    parser: parserName(config.parser ? require(config.parser) : undefined),
    ecmaVersion,
    sourceType,
    parserOptions: otherParserOptions,
    globals: normalizeGlobals({ ...expandEslintrcEnvironments(config.env), ...config.globals }),
    plugins: [...config.plugins].sort(),
    settings: sortKeys(config.settings ?? {}),
    ...normalizeRules(config.rules),
  };
}

function normalizeFlatConfig(config) {
  const languageOptions = config.languageOptions ?? {};
  const { otherParserOptions } = splitParserOptions(languageOptions.parserOptions);
  return {
    parser: parserName(languageOptions.parser),
    ecmaVersion: languageOptions.ecmaVersion,
    sourceType: languageOptions.sourceType,
    parserOptions: otherParserOptions,
    globals: normalizeGlobals(languageOptions.globals),
    plugins: Object.keys(config.plugins ?? {})
      .filter(pluginName => pluginName !== '@')
      .sort(),
    settings: sortKeys(config.settings ?? {}),
    ...normalizeRules(config.rules),
  };
}

async function main() {
  const files = fs
    .readFileSync(fileListPath, 'utf8')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);

  let eslint;
  let normalize;
  if (mode === 'eslintrc') {
    const { ESLint } = require('eslint');
    eslint = new ESLint({ useEslintrc: true });
    normalize = normalizeEslintrcConfig;
  } else {
    const { FlatESLint } = require('eslint/use-at-your-own-risk');
    eslint = new FlatESLint();
    normalize = normalizeFlatConfig;
  }

  const result = {};
  for (const file of files) {
    const config = await eslint.calculateConfigForFile(path.resolve(file));
    result[file] = config ? normalize(config) : null;
  }
  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2) + '\n');
  console.log(`Dumped the resolved config of ${files.length} files to ${outputPath}`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
