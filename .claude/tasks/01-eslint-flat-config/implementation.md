# Implementation: migrate the ESLint config to flat config, staying on ESLint 8.57

- **Written with**: Claude Code (Claude Opus 5.5)

## Summary

The 5 eslintrc files and `.eslintignore` are replaced by `eslint.config.mjs`, built from the flat configs the installed plugins export. No dependency change, no `FlatCompat`, no source file change. `npm run lint-check` passes, and the non-regression checks show the same detection as before.

## Completed

| Commit | Content |
|---|---|
| `1e722e3fa` | explore phase, baseline of the linted files and of the resolved config of each file, comparison tools |
| `2a1e50b4c` | plan phase, decisions D4 to D8 |
| `b511729bc` | injected errors baseline, taken with the eslintrc config |
| `8d12c3f64` | fixes of the comparison tools (see deviations) |
| `9e31837b0` | `eslint.config.mjs` added, `.eslintrc.cjs` x5 and `.eslintignore` deleted, decisions D9 and D10 |
| `8a4da1a43` | `build.yml` path filters, IntelliJ guide, dependabot comment |
| `63b46dd93` | `.vscode/settings.json`: `eslint.useFlatConfig` enabled, found by the branch review (the VS Code ESLint extension defaults to eslintrc with ESLint 8.x) |

`package.json` is unchanged: the `lint` and `lint-check` scripts and `lint-staged` work as they are (D8).

## Test results

| Check | Command | Result |
|---|---|---|
| 1. Resolved config of the 267 files | `tools/dump-resolved-config.cjs` eslintrc (temporary worktree of `b511729bc`) and flat, then `tools/compare-resolved-configs.cjs` | rules, severities, options, plugins, settings, parser and parser options identical. Differences: `eslint/no-unused-expressions` (D4) and the declared globals (D9), both explained |
| 2. CLI vs API | `npx eslint --print-config` on `src/bpmn-visualization.ts`, `test/e2e/bpmn.colors.test.ts`, `postcss.config.cjs` | same enabled rules as the dump: 164, 226, 118 |
| 3. Linted files | `tools/injected-errors.cjs`, list of the other linted files | 263 files instead of 267: the 5 `.eslintrc.cjs` removed, `eslint.config.mjs` added, nothing else |
| 4. Injected errors | `tools/injected-errors.cjs`, diffed with `baseline/injected-errors.json` | identical: 179 messages in 14 files, 9 plugins and core rules, every location and extension; the dotfile and the files of ignored folders still not linted; `playwright/no-duplicate-hooks` still only in `test/bundles` |
| 5a. `npm run lint-check` | | exit 0, 0 problem |
| 5b. `npm run lint` | | exit 0, no file modified |
| 5c. `lint-staged` | husky pre-commit of `9e31837b0` | `eslint --fix` ran on the staged `eslint.config.mjs` with the flat config, success |
| 6. Typecheck | `npm run build` | exit 0 |

The stderr warning `Multiple projects found` of `eslint-import-resolver-typescript` is printed before and after; it is not an ESLint message.

## Deviations from the plan

- **Comparison tools fixed after the first run** (`8d12c3f64`). The first comparison reported differences created by the tools: the eslintrc `builtin` environment, always enabled by the Linter, was not expanded; the parser was not named the same way in both modes; the `in` operator saw `Object.prototype` keys. The baseline dump was regenerated with the fixed tool, in a temporary worktree of `b511729bc` (eslintrc config), removed afterwards.
- **The config file needed the TypeScript import resolver** (D10), not foreseen in the plan.
- **A commit had to be split.** The deletions of the old config files, staged with `git rm`, went into the tools fix commit. That commit was local, so I undid it with `git reset --soft` and re-committed it in two parts. The backup branch `chore/eslint_flat_config_01_before_split_commit` was created first (your naming convention). Its tree plus `eslint.config.mjs` and the D9/D10 entries equals the final tree. It can be deleted.
- `withFiles` and the glob constants avoid repeating the file patterns between a plugin config and its rule tweaks.

## Decisions to validate

See [decisions.md](decisions.md):

- **D6**: every file is still parsed as an ES module, `.cjs` included (flat config would default `.cjs` to commonjs).
- **D7**: dependabot keeps ignoring ESLint v9, comment reworded.
- **D9**: the declared globals now come from the `globals` versions bundled by unicorn and playwright; no enabled rule depends on the changed names.

The others (D1 to D5, D8, D10) follow directly from the prompt or have no alternative worth discussing.

## Left for the ESLint v9 bump

- Remove the dependabot ignores of `eslint` and `eslint-plugin-unicorn` (v57+ needs ESLint v9).
- In v9, `linterOptions.reportUnusedDisableDirectives` defaults to `warn`; with `--max-warnings 0`, an unused `eslint-disable` comment would fail the lint.
- `languageOptions.parserOptions.tsconfigRootDir` is not set, as before; the project paths are resolved from the working directory. typescript-eslint recommends setting it.
- Optional, not a v9 requirement: lint `.prettierrc.js` (D5), parse `.cjs` as commonjs (D6), revisit `ecmaVersion: 2018` now that the code targets ES2020.

## Not done

- No push, no PR (prompt).
- The task files stay on the branch for the review; they are removed by a last commit once you say the review is done.
- IntelliJ: tested manually by the user after the migration, the flat config is taken into account.
- VS Code: the `eslint.useFlatConfig` setting is not tested in the editor.
