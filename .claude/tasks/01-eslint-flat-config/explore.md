# Task: migrate the ESLint config to flat config, staying on ESLint 8.57

See [prompt.md](prompt.md) for the request and the success criteria.

- **Written with**: Claude Code (Claude Opus 5.5)

## Codebase context

### Current configuration

| File | Content |
|---|---|
| `.eslintrc.cjs` | `root: true`, parser `@typescript-eslint/parser` for all files, `ecmaVersion: 2018`, `sourceType: module`. Extends `plugin:import/recommended`, `plugin:unicorn/recommended`, `plugin:prettier/recommended`. Plugins `notice`, `unicorn`, `import`. Override `*.ts`: extends `@typescript-eslint/recommended`, `prettier/recommended` (again), `@typescript-eslint/stylistic`, `import/typescript`, plus `parserOptions.project` (3 tsconfig) and TS rules. Override `vite.config.js`: TypeScript import resolver. |
| `test/.eslintrc.cjs` | plugins `jest`, `jest-extended`, `env: jest/globals`, `settings.jest.version` read with `require('jest/package.json')`, extends `jest/recommended`, `jest/style`, `jest-extended/all`, 4 rule tweaks |
| `test/e2e/.eslintrc.cjs`, `test/performance/.eslintrc.cjs` | extends `playwright/recommended`, `playwright/no-standalone-expect` and `playwright/no-duplicate-hooks` off |
| `test/bundles/.eslintrc.cjs` | extends `playwright/recommended`, only `playwright/no-standalone-expect` off (so `no-duplicate-hooks` stays on there) |
| `.eslintignore` | `.github/`, `.idea/`, `/build/`, `/config/`, `/dist/`, `node_modules/`, `scripts/utils/dist/`, `test/performance/data/` |

### Entry points

- `package.json:78-79`: `lint` = `eslint "**/*.{js,cjs,mjs,ts,cts,mts}" --max-warnings 0 --quiet --fix`, `lint-check` = same without `--quiet --fix`.
- `package.json:173-177`: `lint-staged` runs `eslint --fix` on `*.{js,cjs,mjs,ts,cts,mts}`.
- `.github/workflows/build.yml:20,42`: path filters list `.eslintrc.js`, which is already stale (the file is `.eslintrc.cjs`). The nested configs are covered by the `test/**` filters.
- `docs/contributors/ide-configuration.md:104-109`: IntelliJ manual configuration points to `.eslintrc.js` (stale too).
- `.github/dependabot.yml:21-24`: ignores `eslint` (v9 needs flat config first) and `eslint-plugin-unicorn` (v57+ needs ESLint v9). To keep as is: the v9 bump is out of scope.
- `.vscode/settings.json`: no config file path, the extension auto-detects.

### Baseline (before the migration, commit `cd09edeae`)

- `npm run lint-check`: 267 files linted, 0 error, 0 warning ([baseline/linted-files.txt](baseline/linted-files.txt)).
- A warning is printed on stderr by `eslint-import-resolver-typescript`: `Multiple projects found, consider using a single tsconfig with references`. It is not an ESLint message.
- Tracked lintable files that are **not** linted: `.prettierrc.js` (eslintrc ignores dotfiles by default), `config/license-header.js` and `test/performance/data/**/data.js` (`.eslintignore`).
- The nested `.eslintrc.cjs` files **are** linted (eslintrc un-ignores `.eslintrc.*` despite the leading dot).
- The resolved config of all 267 files, through `calculateConfigForFile` (the API behind `--print-config`), gives 9 distinct configs ([baseline/resolved-config-grouped.json](baseline/resolved-config-grouped.json)):

| Files | Example | Plugins | Rules on |
|---|---|---|---|
| 12 | root `*.cjs/mjs/js`, `scripts/**/*.mjs` | import, notice, prettier, unicorn | 118 |
| 1 | `vite.config.js` (other import resolver) | same | 118 |
| 121 | `src/**`, `dev/**`, `scripts/utils/*.ts` | + @typescript-eslint | 164 |
| 7 | `test/**/*.cjs/js` outside playwright folders | + jest, jest-extended | 147 |
| 98 | `test/**/*.ts` outside playwright folders | + @typescript-eslint, jest, jest-extended | 193 |
| 6 | `test/e2e`, `test/performance` js/cjs | + jest, jest-extended, playwright | 180 |
| 17 | `test/e2e`, `test/performance` ts | + everything | 226 |
| 3 | `test/bundles` cjs | + jest, jest-extended, playwright | 181 |
| 2 | `test/bundles` ts | + everything | 227 |

Tools written for the comparison: [tools/dump-resolved-config.cjs](tools/dump-resolved-config.cjs) (dumps eslintrc or flat config, normalized: severities as numbers, `env` expanded to globals, parser name) and [tools/compare-resolved-configs.cjs](tools/compare-resolved-configs.cjs) (per file diff, grouped).

## Documentation insights

### ESLint 8.57 and flat config

Checked in the installed `eslint@8.57.0`:

- `node_modules/eslint/lib/eslint/flat-eslint.js:95-97`: `FLAT_CONFIG_FILENAMES` contains `eslint.config.js`, `eslint.config.mjs` and `eslint.config.cjs`, so `eslint.config.mjs` is supported.
- `flat-eslint.js:1133`: `shouldUseFlatConfig()` returns true when `ESLINT_USE_FLAT_CONFIG` is unset and a flat config file is found. No env variable needed in the scripts.
- `FlatESLint` is exposed by `eslint/use-at-your-own-risk` (used by the comparison tool).

Migration guide: https://eslint.org/docs/v8.x/use/configure/migration-guide. Differences that matter here:

1. **No cascading**: the nested `test/**/.eslintrc.cjs` become config objects with `files` globs in the single root file.
2. **`overrides.files: ['*.ts']`** matched the basename at any depth; flat needs `**/*.ts`.
3. **`.eslintignore` is not read** in flat mode; patterns move to a global `ignores` object. Flat patterns are relative to the config file; `node_modules/` and `.git/` are ignored by default.
4. **Dotfiles are linted** in flat mode, unlike eslintrc: `.prettierrc.js` would start being linted.
5. **`env`** is replaced by `languageOptions.globals`.
6. **CLI patterns**: in flat mode a file given on the CLI is linted only if a config object `files` matches it. Defaults match `**/*.js`, `**/*.mjs`, `**/*.cjs`; `.ts` needs an explicit `files` entry.
7. **Rule names are validated** against the loaded plugins: an entry with an unknown plugin prefix throws, even when `off`.
8. Default `sourceType` of `**/*.cjs` is `commonjs` in flat mode; the current config parses every file as `module`.

### Plugin support of flat config, at the installed versions

Checked by loading each installed package with Node and reading its exported configs and its `peerDependencies.eslint`: this is the source of truth for what is installed. The changelog is cited where it dates the support. The readme of each project documents the same exports; I did not check every readme anchor.

| Plugin | Installed | Peer `eslint` | Flat config export used |
|---|---|---|---|
| `@typescript-eslint/eslint-plugin` + `parser` | 8.56.1 | `^8.57.0 \|\| ^9 \|\| ^10` | `configs['flat/recommended']`, `configs['flat/stylistic']` (arrays: base, eslint-recommended, rule set). The `typescript-eslint` meta package is not installed and not needed. |
| `eslint-plugin-import` | 2.32.0 | `^2 ... \|\| ^9` | `flatConfigs.recommended`, `flatConfigs.typescript`. Added in 2.30.0 ("add support for Flat Config", #3018 in `node_modules/eslint-plugin-import/CHANGELOG.md:64`) |
| `eslint-plugin-unicorn` | 56.0.1 | `>=8.56.0` | `configs['flat/recommended']` |
| `eslint-plugin-prettier` | 5.5.5 | `>=8.0.0` | the `eslint-plugin-prettier/recommended` entry point, which includes `eslint-config-prettier` |
| `eslint-plugin-jest` | 29.15.0 | `^8.57.0 \|\| ^9 \|\| ^10` | `configs['flat/recommended']`, `configs['flat/style']`, both carry the jest globals |
| `eslint-plugin-jest-extended` | 3.0.1 | `^7 \|\| ^8 \|\| ^9` | `configs['flat/all']` |
| `eslint-plugin-playwright` | 2.9.0 | `>=8.40.0` | `configs['flat/recommended']`, with globals |
| `eslint-plugin-notice` | 1.0.0 | `>=3.0.0` | no shareable config, only the `notice` rule: a plain plugin object, usable as `plugins: { notice }` |
| `eslint-config-prettier` | 10.1.8 | | used through `eslint-plugin-prettier/recommended` |
| `eslint-import-resolver-typescript` | 4.4.4 | | a resolver, configured in `settings`, independent of the config format |

Consequence: **no `FlatCompat`, no new dependency, no bump**. `@eslint/js`, `globals` and `@eslint/eslintrc` are not needed by the config.

## Research findings

PR 3081 (open, "chore(deps-dev): bump to ESLint v9") migrated to `eslint.config.mjs` but also bumped ESLint, added `typescript-eslint` and `@eslint/js` (`eslint.configs.recommended` on TS files), changed the `ecmaVersion`, disabled rules for JS files and modified about 90 source files. Useful reference for the structure (one global `ignores` object, `files: ['test/**']` for jest), not for the content: here the rules must stay identical.

## Risks found

| # | Risk | Mitigation |
|---|---|---|
| 1 | `'eslint/no-unused-expressions': 'off'` refers to a plugin `eslint` that does not exist; eslintrc tolerates it, flat throws | see decisions.md |
| 2 | dotfiles start being linted (`.prettierrc.js`, `.claude/**`) | ignore dotfiles and dot folders |
| 3 | `sourceType` of `*.cjs` changes to `commonjs` by default | set `sourceType: 'module'` for all files as before |
| 4 | order of the extended configs changes the winner of a rule | keep the eslintrc order: root extends, root rules, then per override its extends then its rules |
| 5 | `settings.jest.version` uses `require` | `createRequire(import.meta.url)` in the `.mjs` |
| 6 | `parserOptions.project` paths are relative to the cwd | unchanged by the format, keep them as is |
| 7 | `--print-config` alone samples a few files | the comparison covers the 267 files |

## Key files

- `.eslintrc.cjs:17-160`: root config to migrate
- `test/.eslintrc.cjs`, `test/e2e/.eslintrc.cjs`, `test/performance/.eslintrc.cjs`, `test/bundles/.eslintrc.cjs`: nested configs
- `.eslintignore`: ignores
- `package.json:78-79,173-177`: scripts and lint-staged
- `.github/workflows/build.yml:20,42`: path filters
- `docs/contributors/ide-configuration.md:104-109`: IntelliJ manual configuration
- `config/license-header.js`: template of the `notice` rule

## Patterns to follow

- License header on every linted file (the `notice` rule adds it with `--fix`), year of creation.
- Comments of the current config kept next to their rule.
- Commit conventions: `chore(...)`, body explaining why.

## Dependencies

- Node 24 (`.nvmrc`), source nvm before `npm`/`npx`.
- No dependency change.
