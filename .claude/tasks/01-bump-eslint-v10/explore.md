# Task: bump ESLint from 9.39 to v10

Branch `chore/bump_eslint_v10`, after the v9 bump (#3619).

Request (reformulated with the user, 4D coaching):

- Versions: ESLint 10 and the plugins it requires. If `eslint-plugin-import` still does not support v10, switch to
  `eslint-plugin-import-x` (as on maxGraph), renaming rules and directives.
- Rules: only the new recommended rules of the bumped plugins. A new rule that changes more than ~20 files or touches
  the public API is turned off with a comment and added to the follow-ups. No `eslint.configs.recommended`.
- Split: propose whether to bump unicorn first on v9 in a separate PR.
- Success: lint commands pass (incl. the CI case without build), resolved config compared before/after with every
  added or removed rule listed and justified, one injected error per plugin and per file type detected, public API
  unchanged.

## Codebase Context

- `package.json`: lint dev dependencies `eslint ~9.39.5`, `@typescript-eslint/* ~8.56.1`, `eslint-config-prettier
  ~10.1.8`, `eslint-import-resolver-typescript ~4.4.4`, `eslint-plugin-import ~2.32.0`, `eslint-plugin-jest ~29.15.0`,
  `eslint-plugin-jest-extended ^3.0.1`, `eslint-plugin-notice ~1.0.0`, `eslint-plugin-playwright ~2.9.0`,
  `eslint-plugin-prettier ~5.5.5`, `eslint-plugin-unicorn ~56.0.1`. `overrides` already holds `@types/node`.
- `eslint.config.mjs`: uses `importPlugin.flatConfigs.recommended` / `.typescript`, the `import/*` rules
  (`newline-after-import`, `first`, `order`), `settings['import/resolver']` (2 places), `unicornPlugin.configs
  ['flat/recommended']`, `noticePlugin` under `plugins`.
- `import/*` disable directives: `rollup.config.mjs:21`, `scripts/generate-users-documentation.mjs:20`,
  `scripts/utils/rollup.config.mjs:17`, `test/typescript-support/src/index.ts:20`,
  `test/typescript-moduleResolution-bundler/src/index.ts:17` (all `import/no-unresolved`).
- `.github/dependabot.yml`: ignores `eslint >=10` and `eslint-plugin-unicorn >=66`; `lint` group patterns
  `@typescript-eslint/*`, `eslint`, `eslint-*`, `lint-staged`, `prettier` (no `@eslint/*`).
- Single config file (`eslint.config.mjs` at the root, no nested config), no `eslint-env` comment, no POSIX class in
  the lint globs. `.nvmrc` is 24.
- maxGraph (https://github.com/maxGraph/maxGraph, at `0d723e4391367e1410bbd242d64070ed2cc04147`) runs ESLint
  `~10.14.0` with `eslint-plugin-import-x ~4.18.0` and `eslint-plugin-unicorn ~79.0.0`, but uses only a few
  import-x rules and a subset of unicorn rules (no recommended config for either).

## Plugin support of ESLint 10 (npm registry, 2026-11-30)

| package | latest | eslint peer | v10 |
|---|---|---|---|
| `eslint` | 10.16.0 | | Node `^20.19 \|\| ^22.13 \|\| >=24` |
| `@typescript-eslint/*` | 8.74.0 (current 8.56.1 also ok) | `^8.57 \|\| ^9 \|\| ^10` | yes |
| `eslint-config-prettier` | 10.1.9 | `>=7` | yes |
| `eslint-import-resolver-typescript` | 4.4.5 | `*` | yes (works with import-x) |
| `eslint-plugin-import` | 2.32.0 | `... \|\| ^8 \|\| ^9` | **no** (still no v10 release) |
| `eslint-plugin-import-x` | 4.18.1 | `^8.57 \|\| ^9 \|\| ^10` | yes |
| `eslint-plugin-jest` | 29.17.2 (current 29.15 ok) | `^8.57 \|\| ^9 \|\| ^10` | yes |
| `eslint-plugin-jest-extended` | 3.0.1 (last release 2025-09) | `^7 \|\| ^8 \|\| ^9` | **peer only**: upstream PR jest-community/eslint-plugin-jest-extended#311 (open, 2026-11-06) only widens the peer range and states the rules already work on v10; confirmed by the trial |
| `eslint-plugin-notice` | 1.0.0 (1.1.0-rc1, last commit 2024-06) | `>=3` | **runtime crash**: `context.getFilename is not a function` (removed in v10). Issues #35 and #36 open, rc1 has the same code |
| `eslint-plugin-playwright` | 2.12.2 (current 2.9 ok) | `>=8.40` | yes |
| `eslint-plugin-prettier` | 5.5.7 | `>=8` | yes (runs in the trial) |
| `eslint-plugin-unicorn` | 80.0.0 (current 56.0.1) | 56: `>=8.56`; 57-65: `>=9.x`; 66+: `>=10.4`, Node `>=22.13` | 56 runs on v10 (trial) |
| `@eslint/compat` | 2.1.1 | `^8.40 \|\| 9 \|\| 10` | `fixupPluginRules` restores `getFilename`, `getSourceCode`, `getScope`... |

Alternatives to `eslint-plugin-notice` (not tried): `eslint-plugin-headers` 1.3.5, `@tony.ganchev/eslint-plugin-header`
3.4.4, `eslint-plugin-license-header` 0.9.0 (`^9 || ^10`).

## Documentation Insights (ESLint v10 migration guide)

14 breaking changes for users; relevant here:

- Node `< 20.19`, 21, 23 dropped: CI uses `.nvmrc` (24), fine.
- Config lookup starts from each linted file's directory: one root config, no impact.
- Old config format removed, `eslint-env` comments are errors: nothing left in the repo.
- `eslint:recommended` updated: not used.
- Rule context: `getCwd`, `getFilename`, `getPhysicalFilename`, `getSourceCode`, `parserOptions`, `parserPath`
  removed (this breaks `eslint-plugin-notice`).
- No change to `--quiet`, `--max-warnings`, `--fix`, `reportUnusedDisableDirectives`, `languageOptions` defaults.

## Trial runs (temporary worktrees, removed afterwards)

1. **unicorn 65 on ESLint 9** (to answer "unicorn first on v9"): new reports, files touched:
   `prefer-https` 263 (the `http://www.apache.org/licenses/LICENSE-2.0` of every license header),
   `prevent-abbreviations` 46, `consistent-compound-words` 25, `no-this-outside-of-class` 7,
   `numeric-separators-style` 5, and 6 more rules on 1 to 3 files each.
2. **ESLint 10.16 + import-x 4.18.1 + unicorn 80 + latest jest/playwright/typescript-eslint**, config adapted
   (`'import/` → `'import-x/`, `unicornPlugin.configs.recommended`, notice wrapped with `fixupPluginRules`, npm override
   for jest-extended): 263 files linted, every plugin loads. Enabled rules compared on 5 files
   (src, unit, e2e, `.js`, `.cjs`): **234 rules newly enabled** (232 unicorn, `playwright/no-identical-title`,
   `playwright/no-unnecessary-assertions`), **7 no longer enabled**, all unicorn and mostly renamed
   (`prevent-abbreviations` → `name-replacements`, `no-array-for-each` → `no-for-each`, `prefer-dom-node-dataset` →
   `dom-node-dataset`, `no-instanceof-array` → `no-instanceof-builtins`, `no-length-as-slice-end` →
   `no-unnecessary-slice-end`, `no-array-push-push`, `no-hex-escape`). Unicorn rules above ~20 files:
   `prefer-https` 263, `no-asterisk-prefix-in-documentation-comments` 78, `name-replacements` 55,
   `consistent-class-member-order` 30, `consistent-boolean-name` 29, `consistent-compound-words` 25,
   `single-line-block-comment-style` 24; about 45 more unicorn rules report on 1 to 15 files.
3. **ESLint 10.16 + import-x, unicorn 56 and playwright 2.9 kept** (jest 29.17, typescript-eslint 8.74):
   only 2 differences from today:
   - `import-x/order`: 28 reports in 24 files, all in `src/`, all "type import should occur before/after type import",
     all auto-fixable. Cause: the `alphabetize` comparator. When comparing a sibling (`./x`) and a parent (`../y`)
     import, `eslint-plugin-import` 2.32 breaks out with "equal" ("If one is sibling and the other parent import, no
     need to compare at all, since the paths belong in different groups"), while `eslint-plugin-import-x` 4.18.1
     compares the full strings (`../` before `./`). Only the `type` group mixes sibling and parent imports in this
     config (value imports are split into `parent` and `sibling` groups), hence only type imports move. No import-x
     option restores the "equal" behaviour; removing `'type'` from `groups` would move far more imports.
     Type-only imports: no runtime or bundle effect expected (to verify).
   - 3 `import-x/no-unresolved` directives now unused (`rollup.config.mjs:21`,
     `scripts/generate-users-documentation.mjs:20`, `scripts/utils/rollup.config.mjs:17`): import-x resolves these
     packages. The 2 in the TypeScript test projects stay covered by the `linterOptions` override.

## Split proposal

- **Not** unicorn first on v9: v10 does not require a unicorn bump (56 runs on v10), and unicorn 66+ requires v10, so
  bumping on v9 would mean bumping unicorn twice (65, then 80) and handling renamed rules twice.
- **PR A (this branch)**: ESLint 10 with the minimum: `eslint-plugin-import` → `eslint-plugin-import-x`, notice wrapped
  with `@eslint/compat`, npm override for the jest-extended peer, dependabot update. Rules identical except the
  `import-x/order` type-import sorting.
- **PR B (next)**: unicorn 56 → 80 on v10 with the "new recommended rules, off above ~20 files or public API" rule.
  Possibly together with playwright 2.12 (2 new recommended rules), or left to dependabot.

## Points needing a decision

1. The split above (A: v10 without unicorn, B: unicorn 80).
2. `import-x/order` in 24 `src` files: accept the auto-fixed reordering of type imports (no runtime effect, it is the
   configured `alphabetize` now really applied to the `type` group) or look for an option keeping the old behaviour.
   It is not a new rule, but it exceeds the ~20 files threshold.
3. `eslint-plugin-notice`: `fixupPluginRules` from `@eslint/compat` (1 line, keeps the plugin and its
   `onNonMatchingHeader: 'replace'` behaviour) vs switching to a maintained header plugin (follow-up).
4. `eslint-plugin-jest-extended`: npm `overrides` of its `eslint` peer until #311 is released, vs waiting.
5. Bump the other plugins that already support v10 (typescript-eslint 8.74, jest 29.17, playwright 2.12) in PR A or
   leave them to dependabot. Minimal: leave them.
6. Dependabot: drop both ignores (unicorn then proposed by dependabot as PR B) or keep `eslint-plugin-unicorn` ignored
   until PR B is done by hand; add `@eslint/*` to the `lint` group (for `@eslint/compat`).

## User decisions (2026-12-01)

1. Split accepted: this PR is ESLint 10 without unicorn; unicorn 80 in a next PR.
2. `import-x/order` reordering accepted (24 `src` files, type imports only, auto-fixed): it is the configured order now applied without the parent/sibling exception.
3. `eslint-plugin-notice`: wrap with `fixupPluginRules` of `@eslint/compat`; switching to a maintained header plugin is
   a follow-up.
4. `eslint-plugin-jest-extended`: npm `overrides` of its `eslint` peer until upstream #311 is released.
5. typescript-eslint 8.74, jest 29.17, playwright 2.12: not in this PR, bump them together with unicorn in the next PR
   if possible.
6. Dependabot: drop both ignores (`eslint`, `eslint-plugin-unicorn`), add `@eslint/*` to the `lint` group.

## Key Files

- `package.json` - lint dependencies, `overrides`
- `eslint.config.mjs` - import plugin, unicorn config name, notice plugin, `import/*` rules and settings
- `rollup.config.mjs:21`, `scripts/generate-users-documentation.mjs:20`, `scripts/utils/rollup.config.mjs:17`,
  `test/typescript-support/src/index.ts:20`, `test/typescript-moduleResolution-bundler/src/index.ts:17` - directives
- `.github/dependabot.yml` - ignores and `lint` group
- 24 `src/` files for the `import-x/order` type imports (list produced by the trial)

## Patterns to Follow

- Same method as the v9 bump: resolved config compared on files covering every config object, injected errors per
  plugin and file type compared with the previous version, CI replica in a clean worktree after `npm ci` without build
  (never rename `dist/` inside the repo), lint-staged on the changed files.
- New: the public API check (`npm run build` and the api-extractor report), and a bundle comparison for the
  type-import reordering.
- One commit per concern, task files committed then removed last.
