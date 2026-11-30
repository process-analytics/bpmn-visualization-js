# Task: bump ESLint from 8.57 to v9

Branch `chore/bump_eslint_v9`, after the flat config migration (#3613), which stayed on ESLint 8.57 with strictly
identical rules.

Scope given by the user: bump ESLint to v9 and only what v9 compatibility requires, keep the rules strictly identical
where possible, do not enable `eslint.configs.recommended` (kept for after v10).

Success criteria, as for the flat config migration: the lint commands run without error, and a non-empty
non-regression check (each plugin still detects an injected error, for every supported file type).

## Codebase Context

- `package.json:78-79`: `lint` is `eslint "**/*.{js,cjs,mjs,ts,cts,mts}" --max-warnings 0 --quiet --fix`, `lint-check`
  is the same without `--quiet --fix`. `lint-staged` runs `eslint --fix` (`package.json:173-175`).
- `package.json:122-137`: lint dev dependencies.

  | package | current | eslint peer | v9 ok |
  |---|---|---|---|
  | `eslint` | `~8.57.0` | | target `~9.39.5` (latest 9.x, `maintenance` tag; `latest` is 10.16.0) |
  | `@typescript-eslint/eslint-plugin`, `@typescript-eslint/parser` | `~8.56.1` | `^8.57.0 \|\| ^9 \|\| ^10` | yes |
  | `eslint-config-prettier` | `~10.1.8` | `>=7` | yes |
  | `eslint-import-resolver-typescript` | `~4.4.4` | `*` | yes |
  | `eslint-plugin-import` | `~2.32.0` | `... ^8 \|\| ^9` | yes |
  | `eslint-plugin-jest` | `~29.15.0` | `^8.57 \|\| ^9 \|\| ^10` | yes |
  | `eslint-plugin-jest-extended` | `^3.0.1` | `^7 \|\| ^8 \|\| ^9` | yes (not v10) |
  | `eslint-plugin-notice` | `~1.0.0` | `>=3` | yes (1.0.0 is the release made for v9) |
  | `eslint-plugin-playwright` | `~2.9.0` | `>=8.40` | yes |
  | `eslint-plugin-prettier` | `~5.5.5` | `>=8` | yes |
  | `eslint-plugin-unicorn` | `~56.0.1` | `>=8.56.0` | yes |

  So **no plugin has to be bumped for v9**. In particular unicorn 56 already accepts ESLint 9.
- `eslint-plugin-unicorn` versions: 57 to 65 need ESLint 9 (`>=9.20` up to `>=9.38`); 66 and later need ESLint
  `>=10.4` and Node `>=22`. Each major adds rules to `flat/recommended`, so a unicorn bump is a rule change, out of
  this scope.
- `eslint.config.mjs`: flat config, no `@eslint/js` import, no `linterOptions`. Nothing in it is v8-specific.
- `.github/dependabot.yml:20-24`: ignores `eslint` ("bump to v9 done separately, after the switch to flat
  configuration") and `eslint-plugin-unicorn` ("v57+ requires eslint v9 and flat configuration"). The `lint` group
  (`:40-46`) covers `eslint`, `eslint-*`, `@typescript-eslint/*`.
- `.vscode/settings.json:14`: `"eslint.useFlatConfig": true`, added because vscode-eslint defaults to false on 8.57.
  With v9 it is the default, so the line becomes redundant (harmless).
- Node: `.nvmrc` is 24, fine for ESLint 9 (`^18.18 || ^20.9 || >=21.1`).

## Trial run (ESLint 9.39.5 installed, then `package.json` and the lockfile restored)

- `npm install -D eslint@~9.39.5`: no peer dependency conflict.
- `npm run lint-check` with v9: **fails with 7 warnings**, all `Unused eslint-disable directive`, because ESLint 9
  defaults `linterOptions.reportUnusedDisableDirectives` to `warn` and the script uses `--max-warnings 0`:
  - `src/component/mxgraph/config/register-style-definitions.ts:91` (`unicorn/consistent-function-scoping`)
  - `src/component/mxgraph/initializer.ts:66` (`@typescript-eslint/consistent-type-definitions`)
  - `test/integration/helpers/model-expect.ts:69` (`@typescript-eslint/consistent-type-definitions`)
  - `test/integration/mxGraph.model.bpmn.elements.test.ts:1694` (`@typescript-eslint/no-loss-of-precision`)
  - `test/typescript-moduleResolution-bundler/src/index.ts:17` (`import/no-unresolved`)
  - `test/typescript-support/src/index.ts:17` and `:21` (`import/no-unresolved`)
- The same 7 directives are reported by ESLint 8.57 with `--report-unused-disable-directives`: they are pre-existing,
  not caused by v9. Apart from them, v8 and v9 report nothing on the 263 linted files.
- Resolved config (`--print-config`) compared between v8 and v9 on 9 files covering `src`, unit, e2e, performance,
  bundles tests, `eslint.config.mjs`, `vite.config.js`, `postcss.config.cjs`:
  - same rule set, same severity for every rule, same `settings`;
  - v9 prints rule options with their defaults filled in (`meta.defaultOptions`), a display difference only;
  - only real option difference: `@typescript-eslint/no-unused-expressions` loses `enforceForJSX: false` (option
    removed from the base rule in v9). No JSX in the project, no effect;
  - `parserOptions.project` is printed as an object `{"0": ..., "1": ..., "2": ...}` instead of an array. The typed
    rules still ran without the "requires type information" error, so the parser does get the projects, but this
    is to verify explicitly (inject a floating promise, check `@typescript-eslint/no-floating-promises` reports it).
- The `Multiple projects found ... noWarnOnMultipleProjects` message is printed by both v8 and v9 (pre-existing,
  from `eslint-import-resolver-typescript` with `project: '**/tsconfig.json'`).

## Documentation Insights (ESLint v9 migration guide, breaking changes relevant here)

- `reportUnusedDisableDirectives` defaults to `"warn"`: see the trial run. Options: remove the 7 stale directives,
  or set `linterOptions.reportUnusedDisableDirectives: 'off'` to stay strictly identical.
- `--quiet` no longer runs the rules set to `warn`. `npm run lint` uses `--quiet --fix`, so it will no longer
  auto-fix the `warn` rules (`jest/prefer-expect-resolves`, `jest/prefer-spy-on`, `jest/prefer-todo`). `lint-check`
  (no `--quiet`) still reports them and fails on them (`--max-warnings 0`), so CI is unchanged; only the local
  auto-fix of these 3 rules is lost.
- Flat config is the default and eslintrc is not read anymore: already done by #3613.
- ESLint 9 reports an error when a CLI pattern matches no file; the patterns used all match files.
- Removed formatters and `context` methods: concern plugins only; all of them declare v9 support.

## Points needing a decision or a check

1. **`import/no-unresolved` directives** in `test/typescript-support` and `test/typescript-moduleResolution-bundler`:
   they import the `bpmn-visualization` package, which resolves only once `dist/` is built. CI runs `lint-check`
   before the build (`.github/workflows/build.yml:77-80`). Checked with `dist/` moved aside:
   - `test/typescript-support/src/index.ts:17` (`import type { BpmnGraph }`) is unused **with and without** `dist/`:
     the type-only import is never reported, so it can be removed;
   - `test/typescript-support/src/index.ts:21` and `test/typescript-moduleResolution-bundler/src/index.ts:17` are
     **used without `dist/`** (CI) and unused with it (local after a build). They must stay, and the unused report
     has to be silenced for them only, otherwise a local `lint-check` fails after a build. Candidate: a config
     object with `linterOptions.reportUnusedDisableDirectives: 'off'` on these two test projects.
2. For the other 5 directives (truly stale): remove them (v9 then keeps reporting new stale ones, a gain) vs a global
   `reportUnusedDisableDirectives: 'off'` (strictly identical to v8 behaviour).
3. Dependabot: `eslint` ignore must not simply go away, or dependabot proposes v10. Options: ignore
   `versions: [">=10"]`, or keep the full ignore. For unicorn: ignore `>=66` (needs ESLint 10), letting dependabot
   propose 57 to 65 as separate rule-change PRs, or keep the full ignore.
4. `.vscode/settings.json` `eslint.useFlatConfig`: keep (harmless) or remove (default with v9).
5. The memory follow-ups from PR 3081 (`unicorn/numeric-separators-style`, `unicorn/prefer-optional-catch-binding`
   off on JS, `disableTypeChecked` on JS files) were needed there because PR 3081 also bumped unicorn and the typed
   config. With unicorn 56 kept and the trial run clean, **they are not needed** for this bump.
6. `tsconfigRootDir`: optional, nothing fails without it.
7. Prettier "safe by construction" (move `prettierRecommendedConfig` last or check with the `eslint-config-prettier`
   CLI): the user wanted it "after the bump"; to confirm whether in this PR or a follow-up.

## Key Files

- `package.json:78-79,122-137,173-175` - scripts and lint dependencies
- `eslint.config.mjs` - flat config, possibly `linterOptions`
- `.github/dependabot.yml:20-24` - ignores to update
- `.vscode/settings.json:14` - `eslint.useFlatConfig`
- the 7 files listed in the trial run - stale disable directives

## Patterns to Follow

- Conventional commits, separate commits for the dependency bump, the directive cleanup and the dependabot change.
- Non-regression method of the flat config migration: inject one error per plugin and per file type, compare the
  reported rules before and after.

## Dependencies

- Node 24 through nvm (`source ~/.nvm/nvm.sh && nvm use`).
- PR label: `skip CI e2e tests` (ESLint work), plus `chore`.
