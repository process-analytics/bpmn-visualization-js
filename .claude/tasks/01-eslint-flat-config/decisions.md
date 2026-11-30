# Decisions

Decisions taken autonomously during the task. "To validate" marks the debatable ones.

## D1. Base the branch on `master`, not on the Bonita connector POC branch

- **Context**: the session started on `poc/bpmn_extension_bonita_connector`.
- **Choice**: `chore/eslint_flat_config` created from `origin/master` (`cd09edeae`).
- **Reason**: the migration is unrelated to the POC and must be mergeable alone.

## D2. Measure the non-regression on every linted file, not on a sample

- **Context**: the prompt asks for a `--print-config` diff on one file per kind.
- **Options**: (a) `eslint --print-config` on about 15 hand-picked files; (b) `calculateConfigForFile`, the API behind `--print-config`, on all 267 linted files.
- **Choice**: (b), plus a few `--print-config` CLI calls as a spot check that the API gives the same result.
- **Reason**: a sample only covers what it samples; the full run takes 2 seconds.

## D3. No `FlatCompat`, no new dependency

- **Context**: every plugin exposes flat configs at its installed version (see explore.md).
- **Choice**: import the plugins' flat configs directly. Do not add `typescript-eslint`, `@eslint/js`, `globals` or `@eslint/eslintrc`.
- **Reason**: nothing needs them; adding packages is out of the scope set by the prompt.

## D4. Replace `'eslint/no-unused-expressions': 'off'` by `'no-unused-expressions': 'off'`

- **Context**: the TS override of `.eslintrc.cjs` disables `eslint/no-unused-expressions`. No plugin is named `eslint`, so the entry targets nothing; eslintrc ignores it, flat config throws `Could not find plugin "eslint"`. The comment says the intent is to disable the core rule.
- **Options**: (a) remove the line; (b) rename it to the core rule `no-unused-expressions`.
- **Choice**: (b), comment kept.
- **Reason**: it matches the written intent. The baseline shows `no-unused-expressions` is already disabled on every TS file by `@typescript-eslint/eslint-recommended`, so no effective rule changes; the only visible difference is the phantom name leaving the disabled list.

## D5. Ignore dotfiles and dot folders

- **Context**: eslintrc ignores files and folders starting with a dot (except `.eslintrc.*`); flat config lints them. `.prettierrc.js` is not linted today and would start to be, as would `.claude/**`.
- **Choice**: add dotfiles and dot folders to the global ignores.
- **Reason**: same linted file list as before. Linting `.prettierrc.js` can be a later, separate change.

## D6. Keep `sourceType: 'module'` on every file, `.cjs` included

- **Context**: flat config defaults `**/*.cjs` to `sourceType: 'commonjs'`; the current config parses every file as `module`.
- **Choice**: keep `module` for every file.
- **Reason**: no behaviour change. Switching `.cjs` to `commonjs` is more correct but belongs to another change. **To validate**.

## D7. Reword the dependabot comment about ESLint v9, keep the ignore

- **Context**: `.github/dependabot.yml` says ESLint v9 "requires to first switch to flat configuration". Once merged, the reason is gone but the v9 bump is still to do separately.
- **Choice**: keep the ignore, reword the comment.
- **Reason**: a stale comment would suggest the migration is still pending. **To validate**: you may prefer to drop the ignore when the PR is merged.

## D8. Do not touch the lint scripts and lint-staged unless the verification requires it

- **Context**: the prompt puts them in scope; the CLI pattern `"**/*.{js,cjs,mjs,ts,cts,mts}"` works in both modes.
- **Choice**: change them only if a check fails.
- **Reason**: minimal diff.

## D9. Accept the differences of declared globals, which come from newer `globals` packages

- **Context**: after the migration, the resolved configs differ only by globals (and by D4). Rules, severities, options, plugins, settings, parser and parser options are identical on the 267 files.
  - all files: `constructor`, `hasOwnProperty`, `isPrototypeOf`, `propertyIsEnumerable`, `toLocaleString`, `toString`, `valueOf` leave the declared globals, `Intl` joins them. eslintrc always enables its `builtin` environment (`node_modules/eslint/lib/linter/linter.js:1295`), built from `globals@13.23.0`; the flat config of unicorn brings `globals.builtin` from its own `globals@15.11.0`.
  - files of `test/e2e`, `test/performance`, `test/bundles`: 13 globals added (`AsyncDisposableStack`, `CloseEvent`, `DisposableStack`, `ErrorEvent`, `localStorage`, `navigator`, `Navigator`, `Performance`, `sessionStorage`, `Storage`, `SuppressedError`, `URLPattern`, `WebSocket`). Same `shared-node-browser` environment, but the flat config of playwright reads it from its own `globals@17.3.0`.
- **Impact checked**:
  - at lint time, flat mode also adds ESLint's own globals for `ecmaVersion` 2018 (`node_modules/eslint/lib/source-code/source-code.js:938`), which still contain the 7 `Object.prototype` names. So they stay declared when linting; the difference only shows in `calculateConfigForFile`.
  - no enabled core rule reads declared globals (`no-undef` and similar are not enabled; the core rules on are `no-console`, `no-var`, `prefer-const`, `prefer-rest-params`, `prefer-spread`).
  - the 4 enabled plugin rules that read the global scope (`unicorn/new-for-builtins`, `unicorn/no-document-cookie`, `unicorn/prefer-number-properties`, `unicorn/prefer-prototype-methods`) track none of `Intl` or the 13 browser globals.
  - empirical: same messages on the injected errors, and 0 message on the codebase, before and after.
- **Options**: (a) accept; (b) force the old globals by importing `globals@13` in the config.
- **Choice**: (a).
- **Reason**: (b) relies on a transitive dependency not declared in `package.json`, to keep obsolete global lists without any effect on the reported problems. **To validate**.

## D10. Lint `eslint.config.mjs` with the TypeScript import resolver

- **Context**: `import/no-unresolved` failed on `@typescript-eslint/eslint-plugin` and `@typescript-eslint/parser` in the new config file. Both are `exports`-only packages, like Vite 8, for which `vite.config.js` already uses the TypeScript resolver.
- **Options**: (a) add the file to the existing `vite.config.js` override; (b) `eslint-disable` comments on the imports, as PR 3081 did.
- **Choice**: (a), override comment updated.
- **Reason**: reuses the existing fix for the same problem, keeps the rule active on the file. It only concerns the new file, no other file's config changes.
