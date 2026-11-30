/*
Compares two dumps made by dump-resolved-config.cjs, file by file, and prints every difference.
With a single dump, prints the distinct configs and the files sharing each of them.

Usage:
  node compare-resolved-configs.cjs <before.json> <after.json>
  node compare-resolved-configs.cjs --group <dump.json> <grouped-output.json>
*/
const fs = require('node:fs');
const { isDeepStrictEqual } = require('node:util');

function readDump(dumpPath) {
  return JSON.parse(fs.readFileSync(dumpPath, 'utf8'));
}

function groupByConfig(dump) {
  const groups = new Map();
  for (const [file, config] of Object.entries(dump)) {
    const key = JSON.stringify(config);
    if (!groups.has(key)) groups.set(key, { files: [], config });
    groups.get(key).files.push(file);
  }
  return [...groups.values()];
}

function diffObjectKeys(label, before = {}, after = {}) {
  const differences = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!Object.hasOwn(after, key)) differences.push(`${label} removed: ${key} = ${JSON.stringify(before[key])}`);
    else if (!Object.hasOwn(before, key)) differences.push(`${label} added: ${key} = ${JSON.stringify(after[key])}`);
    else if (!isDeepStrictEqual(before[key], after[key]))
      differences.push(`${label} changed: ${key}: ${JSON.stringify(before[key])} -> ${JSON.stringify(after[key])}`);
  }
  return differences;
}

function diffList(label, before = [], after = []) {
  return [
    ...before.filter(item => !after.includes(item)).map(item => `${label} removed: ${item}`),
    ...after.filter(item => !before.includes(item)).map(item => `${label} added: ${item}`),
  ];
}

function diffConfigs(before, after) {
  const differences = [];
  for (const scalarKey of ['parser', 'ecmaVersion', 'sourceType']) {
    if (before[scalarKey] !== after[scalarKey])
      differences.push(`${scalarKey} changed: ${before[scalarKey]} -> ${after[scalarKey]}`);
  }
  differences.push(
    ...diffObjectKeys('parserOptions', before.parserOptions, after.parserOptions),
    ...diffObjectKeys('settings', before.settings, after.settings),
    ...diffObjectKeys('globals', before.globals, after.globals),
    ...diffList('plugin', before.plugins, after.plugins),
    ...diffObjectKeys('rule', before.effectiveRules, after.effectiveRules),
    ...diffList('disabled rule', before.disabledRules, after.disabledRules),
  );
  return differences;
}

function compare(beforePath, afterPath) {
  const before = readDump(beforePath);
  const after = readDump(afterPath);
  const differencesByFiles = new Map();
  const onlyBefore = Object.keys(before).filter(file => !(file in after));
  const onlyAfter = Object.keys(after).filter(file => !(file in before));

  for (const file of Object.keys(before).filter(file => file in after)) {
    const key =
      before[file] && after[file]
        ? diffConfigs(before[file], after[file]).join('\n')
        : `config presence: before ${Boolean(before[file])}, after ${Boolean(after[file])}`;
    if (!differencesByFiles.has(key)) differencesByFiles.set(key, []);
    differencesByFiles.get(key).push(file);
  }

  console.log(`Files only in before: ${onlyBefore.length ? onlyBefore.join(', ') : 'none'}`);
  console.log(`Files only in after: ${onlyAfter.length ? onlyAfter.join(', ') : 'none'}`);
  for (const [differences, files] of differencesByFiles) {
    console.log(`\n=== ${files.length} file(s), e.g. ${files.slice(0, 3).join(', ')}`);
    console.log(differences || 'identical');
  }
}

const args = process.argv.slice(2);
if (args[0] === '--group') {
  const groups = groupByConfig(readDump(args[1]));
  fs.writeFileSync(args[2], JSON.stringify(groups, null, 2) + '\n');
  console.log(`${groups.length} distinct configs written to ${args[2]}`);
} else if (args.length === 2) {
  compare(args[0], args[1]);
} else {
  console.error('Usage: see the header of this file');
  process.exit(1);
}
