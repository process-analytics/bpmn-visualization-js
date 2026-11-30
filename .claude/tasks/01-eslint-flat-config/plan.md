# Implementation plan: migrate the ESLint config to flat config, staying on ESLint 8.57

- **Written with**: Claude Code (Claude Opus 5.5)

## Overview

Replace the 5 eslintrc files and `.eslintignore` by a single `eslint.config.mjs`, built only from the flat configs the installed plugins already export (explore.md, "Plugin support"). The config objects follow the order eslintrc used to merge them, so that the same config wins for every rule:

1. global ignores;
2. root `extends`, in order: import recommended, unicorn recommended, prettier recommended;
3. root settings and rules (parser, `ecmaVersion`, `sourceType`, `notice`, `no-console`, unicorn and import tweaks);
4. TypeScript override (`**/*.ts`): typescript-eslint recommended, prettier recommended again, typescript-eslint stylistic, import typescript, then its settings, parser options and rules;
5. `vite.config.js` override;
6. `test/.eslintrc.cjs` content, scoped to `test/**`;
7. `test/e2e/.eslintrc.cjs` and `test/performance/.eslintrc.cjs` content, scoped to their folder;
8. `test/bundles/.eslintrc.cjs` content, scoped to its folder.

eslintrc puts a nested directory config after the whole root config, overrides included, which is why 6 to 8 come after 4 and 5.

The proof of non-regression is a before/after comparison on every linted file (resolved config, linted file list, messages on injected errors), set up **before** the config changes, while the eslintrc config is still active.

## Dependencies

- Step 1 (injected errors baseline) must run before step 2, since it needs the eslintrc config.
- No package change.

## File changes

### Step 1: baseline of injected errors (task files only)

#### `.claude/tasks/01-eslint-flat-config/tools/injected-errors.cjs` (new)
- Write a set of temporary files that each break one rule per plugin applicable to their location, run the same command as `lint-check` with the JSON formatter, keep only the results of the injected files, then delete them (also on failure).
- Files and expected detections:
  - `src/injected-errors.ts` and `dev/ts/injected-errors.ts`: core `no-console`, `notice`, `unicorn`, `import/order`, `prettier`, `@typescript-eslint` (a non type-aware rule and a type-aware one, `require-await`, to prove `parserOptions.project` still works).
  - `scripts/utils/injected-errors.ts`: same, covers `tsconfig.utils.json`.
  - `injected-errors.js`, `injected-errors.cjs`, `injected-errors.mjs` at the root and `scripts/injected-errors.mjs`: core, `notice`, `unicorn`, `import`, `prettier`; no TypeScript rule expected.
  - `test/unit/injected-errors.test.ts`: the above plus `jest` (recommended and style) and `jest-extended`.
  - `test/unit/injected-errors.cjs`: jest rules on a JS test file.
  - `test/e2e/injected-errors.test.ts`, `test/performance/injected-errors.test.ts`, `test/bundles/injected-errors.test.ts`: `playwright` rules, plus two identical hooks: `playwright/no-duplicate-hooks` must fire in `test/bundles` only.
  - `.injected-errors.js` (dotfile) and `config/injected-errors.js`, `test/performance/data/injected-errors.js` (ignored folders): must not be linted.
- Output: a normalized JSON (file, rule id, line, severity), sorted, so that before and after can be diffed.

#### `.claude/tasks/01-eslint-flat-config/baseline/injected-errors.json` (new)
- Result of the tool with the eslintrc config.

### Step 2: the migration

#### `eslint.config.mjs` (new)
- License header (the `notice` rule adds it with `--fix` from `config/license-header.js`).
- Imports: the typescript-eslint parser and plugin, `eslint-plugin-import`, `eslint-plugin-unicorn`, `eslint-plugin-prettier/recommended`, `eslint-plugin-notice`, `eslint-plugin-jest`, `eslint-plugin-jest-extended`, `eslint-plugin-playwright`. Read the jest version with `createRequire(import.meta.url)`, as `test/.eslintrc.cjs` did with `require`.
- Global ignores: the `.eslintignore` entries, translated (anchored ones such as `/build/` stay at the root, `.github/` and `.idea/` matched at any depth), plus dotfiles and dot folders (D5).
- One object giving the parser `@typescript-eslint/parser`, `ecmaVersion: 2018` and `sourceType: 'module'` to every linted extension, so that `.ts`, `.cts` and `.mts` files given on the CLI are matched (flat mode only lints a file matched by a `files` entry) and `.cjs` keeps `module` (D6).
- The objects listed in the overview, each plugin config scoped with `files` when the eslintrc one was in an override or a nested file. A shared config spread with a `files` key is enough, no helper library.
- Keep every comment of the old files next to its rule.
- Replace `'eslint/no-unused-expressions': 'off'` by `'no-unused-expressions': 'off'` (D4).
- Consider: the config file itself is linted (`import/no-unresolved` on subpath exports, `import/default`): fix with the config if needed, never with a rule change for the other files.

#### `.eslintrc.cjs`, `test/.eslintrc.cjs`, `test/e2e/.eslintrc.cjs`, `test/performance/.eslintrc.cjs`, `test/bundles/.eslintrc.cjs`, `.eslintignore` (deleted)
- Removed in the same commit as the new file: ESLint 8.57 picks the flat config as soon as it exists, so the old files would be dead code.

#### `package.json`
- `lint`, `lint-check` and `lint-staged`: expected to work unchanged, the CLI pattern is the same in flat mode. Change only if the verification shows a need (D8).

### Step 3: references to the old files

#### `.github/workflows/build.yml:20,42`
- Replace the stale `.eslintrc.js` path filter by `eslint.config.mjs`, so that a config change triggers the build.

#### `docs/contributors/ide-configuration.md:104-109`
- Replace `.eslintrc.js` by `eslint.config.mjs` in the IntelliJ manual configuration.

#### `.github/dependabot.yml:21`
- The comment says ESLint v9 first needs the flat config. Reword it to say the flat config is in place and the v9 bump is still to do, keep the ignore (D7).

### Step 4: verification and report

#### `.claude/tasks/01-eslint-flat-config/implementation.md` (new)
- Commands and results of the testing strategy below, and the final summary asked by the prompt.

## Testing strategy

All comparisons against the baseline of commit `1e722e3fa`:

1. **Resolved config**: `tools/dump-resolved-config.cjs flat` on the baseline file list, then `tools/compare-resolved-configs.cjs`. Expected: identical, except `eslint/no-unused-expressions` leaving the disabled rules of TS files (D4). Any other difference: fix the config, or explain it; if it cannot be explained, hard stop.
2. **Spot check of the tool**: `npx eslint --print-config` on 3 files (src ts, e2e ts, root cjs) compared to the dump, to prove the API and the CLI agree.
3. **Linted files**: `lint-check` with the JSON formatter, file list diffed with `baseline/linted-files.txt`. Expected: the 5 `.eslintrc.cjs` gone, `eslint.config.mjs` added, nothing else.
4. **Injected errors**: `tools/injected-errors.cjs`, diffed with `baseline/injected-errors.json`. Expected: identical.
5. **Commands**: `npm run lint-check` passes; `npm run lint` changes no file; `lint-staged` runs `eslint --fix` on a staged file (the commits of the step exercise it through husky).
6. **Typecheck**: `npm run build` still passes (the config file is not part of the TS build, check anyway).

## Documentation

- `docs/contributors/ide-configuration.md` (step 3). Whether IntelliJ's "Apply ESLint Code Style Rules" action works on a flat config file is not verified (uncertain, no IntelliJ here).

## Rollout considerations

- Contributors with an IDE ESLint integration: VS Code's extension and IntelliJ are expected to detect `eslint.config.mjs` automatically in their recent versions. Uncertain: not checked in their docs, not tested here.
- Left for the ESLint v9 bump, to note in implementation.md: dependabot ignores, `reportUnusedDisableDirectives` default changing to `warn` in v9 (with `--max-warnings 0`), `tsconfigRootDir`, the unicorn v57+ upgrade.
