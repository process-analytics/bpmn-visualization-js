# Implementation: bump ESLint from 8.57 to v9

## Completed

- `chore(lint): remove the unused eslint-disable directives`: 5 directives removed, done on ESLint 8.57.
  `test/typescript-support/src/index.ts` keeps its second `import/no-unresolved` directive (value import), and
  `test/typescript-moduleResolution-bundler/src/index.ts` keeps its directive: both are used when `dist/` is absent.
- `chore(deps-dev): bump eslint to v9`: `eslint` `~8.57.0` to `~9.39.5`, lockfile regenerated, single `eslint@9.39.5`
  in the tree, no peer dependency warning. `eslint.config.mjs`: last config object turns
  `linterOptions.reportUnusedDisableDirectives` off for `test/typescript-support/**` and
  `test/typescript-moduleResolution-bundler/**`.
- `chore(deps): only ignore the eslint and unicorn versions requiring eslint v10`: dependabot ignores `eslint >=10`
  and `eslint-plugin-unicorn >=66`.
- `chore(vscode): remove the eslint.useFlatConfig setting`.

## Deviations from Plan

- None in the changes.
- Testing note: a first run of `lint-check` "without dist" ran for more than 17 minutes. Cause: `dist/` had been renamed
  to `dist.bak-v9/` inside the repository, a folder not ignored, so ESLint linted the minified bundles. Not an ESLint 9
  issue: with `dist/` moved outside the repository, the run takes 23 s.

## Test Results

- `npm run lint-check` on v9: passes with `dist/` (22 s) and without `dist/` (23 s, the CI case, where lint runs
  before the build).
- `npm run lint`: exit 0, no file modified.
- `npm run build` (`tsc --noEmit`): passes.
- lint-staged: `eslint --fix` ran on v9 through the pre-commit hook of the bump commit (`eslint.config.mjs` staged).
- Non-regression with injected errors (same injection on v9 and on 8.57, files restored after each run):

  | file (type) | rules reported on both versions |
  |---|---|
  | `src/bpmn-visualization.ts` (ts) | `notice/notice`, `import/first`, `import/newline-after-import`, `no-console`, `prettier/prettier`, `unicorn/prevent-abbreviations`, `@typescript-eslint/explicit-function-return-type`, `@typescript-eslint/prefer-for-of`, `@typescript-eslint/no-floating-promises` (typed rule: `parserOptions.project` is applied) |
  | `test/unit/component/version.test.ts` | `jest/no-focused-tests`, `jest-extended/prefer-to-be-true` |
  | `test/e2e/bpmn.rendering.test.ts`, `test/performance/bpmn.load.performance.test.ts`, `test/bundles/bundles.test.ts` | `playwright/no-wait-for-timeout`, `jest/no-export` |
  | `vite.config.js` (js), `rollup.config.mjs` (mjs) | `notice/notice`, `import/first`, `import/newline-after-import`, `import/order`, `no-console`, `prettier/prettier`, `unicorn/prevent-abbreviations` |
  | `postcss.config.cjs` (cjs) | `notice/notice`, `no-console`, `prettier/prettier`, `unicorn/prevent-abbreviations` |
  | `test/typescript-support/src/index.ts` (stale directive) | nothing (override applied) |

  Only difference: v9 also reports the stale directive injected in `src/bpmn-visualization.ts`, the intended effect
  of the new default.

## Follow-up Tasks

- Prettier "safe by construction" (move `prettierRecommendedConfig` last, or check with the `eslint-config-prettier`
  CLI), decided as a follow-up.
- Dependabot will now propose `eslint-plugin-unicorn` 57 to 65: each major adds recommended rules, so these PRs may need
  code fixes.
- ESLint v10: `eslint-plugin-jest-extended` 3.0.1 declares `eslint ^7 || ^8 || ^9` only; `eslint.configs.recommended`
  to consider after v10.
- `npm run lint` (`--quiet --fix`) no longer auto-fixes the `warn` rules (`jest/prefer-*`) since v9; `lint-check`
  still fails on them.
- Manual check: VS Code still uses the flat config after the removal of `eslint.useFlatConfig`.
