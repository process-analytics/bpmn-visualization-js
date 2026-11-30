# Implementation Plan: bump ESLint from 8.57 to v9

## Overview

Bump only `eslint` (to `~9.39.5`, the last 9.x). No plugin needs a bump (see `explore.md`, all declare v9 support).
The resolved rules are already identical between v8 and v9; the only thing that breaks is the new default
`reportUnusedDisableDirectives: "warn"` combined with `--max-warnings 0`, handled per the user's decisions:

1. remove the 5 truly stale `eslint-disable` directives;
2. keep the 2 `import/no-unresolved` directives of the TypeScript support test projects (used on CI, where lint runs
   before the build) and turn the unused directive report off for these 2 projects only;
3. dependabot ignores only the versions that need ESLint 10 (`eslint >=10`, `eslint-plugin-unicorn >=66`);
4. remove `eslint.useFlatConfig` from the VS Code settings (default with v9);
5. prettier "safe by construction": follow-up, not in this PR.

Commits, in this order (each one leaves `lint-check` green on its own ESLint version):

- A. `chore(lint): remove the unused eslint-disable directives`, on ESLint 8.57 (still valid there).
- B. `chore(deps-dev): bump eslint to v9`: dependency, lockfile, `linterOptions` override for the 2 test projects.
- C. `chore(deps): only ignore the eslint and unicorn versions requiring eslint v10` (dependabot).
- D. `chore(vscode): remove the eslint.useFlatConfig setting, default with eslint v9`.
- Task files committed along the way, removal commit last (per the task files rule).

## Dependencies

- Node 24 via nvm in every npm/npx call.
- Commit A before B, so that B's `lint-check` passes with the v9 default.

## File Changes

### `src/component/mxgraph/config/register-style-definitions.ts`
- Remove the `eslint-disable-next-line unicorn/consistent-function-scoping -- Code from mxGraph example` line
  (around line 91). The rule reports nothing there with unicorn 56.

### `src/component/mxgraph/initializer.ts`
- Remove the `eslint-disable-next-line @typescript-eslint/consistent-type-definitions` line (around line 66) above
  `interface Window` in `declare global`. The rule ignores global augmentations.

### `test/integration/helpers/model-expect.ts`
- Remove the same `consistent-type-definitions` directive (around line 69) above `interface Matchers<R>`.

### `test/integration/mxGraph.model.bpmn.elements.test.ts`
- Remove the `eslint-disable-next-line @typescript-eslint/no-loss-of-precision` line (around line 1694). The rule is
  not enabled by the typescript-eslint v8 configs.
- Keep the trailing value comments of the array untouched.

### `test/typescript-support/src/index.ts`
- Remove only the directive above `import type { BpmnGraph } from 'bpmn-visualization'` (line 17): reported unused
  with and without `dist/`.
- Keep the directive above `import { BpmnVisualization } from 'bpmn-visualization'` (line 21).

### `test/typescript-moduleResolution-bundler/src/index.ts`
- No change: its directive (line 17) is needed on CI.

### `package.json` and `package-lock.json`
- `eslint` from `~8.57.0` to `~9.39.5`, through `npm install -D eslint@~9.39.5`, so that the lockfile is regenerated
  consistently. No other dependency change.
- Check `npm ls eslint` shows a single 9.39.x and no peer dependency warning.

### `eslint.config.mjs`
- Add a config object, after the bundles test config at the end, with `files` set to the source files of the two
  TypeScript support test projects (`test/typescript-support/**` and `test/typescript-moduleResolution-bundler/**`)
  and `linterOptions.reportUnusedDisableDirectives: 'off'`.
- Add a short comment explaining why: their `import/no-unresolved` directives are used on CI where lint runs before
  the build, and unused locally once `dist/` exists.
- Nothing else changes in the config (no `@eslint/js`, no `eslint.configs.recommended`).

### `.github/dependabot.yml`
- Replace the `eslint` ignore by one restricted to `versions: [">=10"]`, comment: v10 bump done separately.
- Replace the `eslint-plugin-unicorn` ignore by one restricted to `versions: [">=66"]`, comment: v66+ requires
  ESLint v10 (and Node >= 22).
- Consider: dependabot will then propose unicorn 57 to 65 within the `lint` group. Each major adds recommended rules,
  so those PRs may need code fixes: mention it in the PR description.

### `.vscode/settings.json`
- Remove the `"eslint.useFlatConfig": true,` line.

## Testing Strategy

- `npm run lint-check`: passes with 0 warning, with `dist/` present and with `dist/` moved aside (CI case).
- `npm run lint`: no file modified (`git status` clean apart from the expected changes).
- `npm run build` (type check), to make sure the directive removals touched nothing else.
- Non-regression, non-empty, on ESLint 9 (same method as the flat config migration): in a throwaway set of edits,
  inject one error per plugin and per file type, run `eslint`, check that each expected rule is reported, then
  revert:
  - `.ts` in `src/`: `notice/notice` (broken header), `import/order`, `unicorn/*` (e.g. `unicorn/no-for-loop`),
    `@typescript-eslint/*` (explicit-function-return-type), a typed rule `@typescript-eslint/no-floating-promises`
    (confirms `parserOptions.project` is applied despite the object display in `--print-config`), `prettier/prettier`,
    `no-console`;
  - unit test `.ts`: `jest/*` (e.g. `jest/no-focused-tests`), `jest-extended/*`;
  - e2e or performance `.ts` and bundles `.ts`: `playwright/*` (e.g. `playwright/no-wait-for-timeout`);
  - `.js` (`vite.config.js`), `.mjs` (a `scripts/` file), `.cjs` (`postcss.config.cjs`): `notice/notice`,
    `prettier/prettier`, `unicorn/*`, `import/*`;
  - a new stale directive in a `src/` file: reported as unused (the v9 default now works for us); and the same in
    `test/typescript-support/src/index.ts`: not reported (override applied).
- Compare the injected-errors report with the same injection on ESLint 8.57 (from `master` in a scratch copy, or by
  temporarily reinstalling 8.57): same rules reported, apart from the unused directive check.
- lint-staged: stage a file with a fixable error and run `npx lint-staged` (or commit through the hook) to check
  `eslint --fix` works with v9.
- Manual: VS Code and IntelliJ still lint with the flat config after the setting removal (user check).

## Documentation

- No repository documentation mentions the ESLint version. Nothing to update.

## Rollout Considerations

- `npm run lint` uses `--quiet --fix`: with v9, `--quiet` no longer runs the `warn` rules, so the 3 `jest/prefer-*`
  warn rules are no longer auto-fixed by `npm run lint`. `lint-check` and CI still fail on them. Mention in the PR,
  no change (strictly identical rules wanted).
- PR labels: `chore`, `skip CI e2e tests` (ESLint work: e2e and performance tests bring nothing; the diff touches
  `src/` and `package*.json`, which trigger those workflows).
- Follow-ups, to record in memory `eslint-v9-v10-follow-ups.md` once merged: prettier safe by construction;
  `eslint-plugin-jest-extended` 3.0.1 declares `eslint ^7 || ^8 || ^9` only, to check for v10; unicorn 57 to 65
  bumps; `eslint.configs.recommended` after v10.
