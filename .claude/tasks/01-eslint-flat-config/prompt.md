# Prompt

Prompt validated by the user on 2026-11-30, after two iterations with the 4D coach.

Use the EPTC workflow (explore, plan, code) in `.claude/tasks/<nn>-eslint-flat-config/`. **You work autonomously, I will not be there to answer.** Take each decision yourself and log it in `decisions.md` in that folder: context, options considered, choice, reason, and "to validate" when it is debatable.

**Goal**: migrate the ESLint config from `.eslintrc.cjs` + `.eslintignore` to a flat config (`eslint.config.mjs`), following the official ESLint migration guide, **while staying on ESLint 8.57**. The v9 bump is out of scope (PR 3081 did both, that was too much; use it only as a reference).

**Scope**: the config, ignores, the `lint`/`lint-check` scripts, `lint-staged`, any nested config, and the docs that mention `.eslintrc`. Same rules, same severities, no rule added or removed.

**Plugins**: check flat config support for each one at its current version (from official docs or changelogs, with sources in `explore.md`). If a plugin lacks support, use `FlatCompat` for that plugin only and log it.

**Hard stops** (log it in `decisions.md`, commit what is clean, then stop): a dependency bump would be needed, a resolved-rule difference cannot be explained or removed, or `npm run lint-check` cannot pass without changing source code.

**Non-regression**, before vs after, with the commands and results recorded in `implementation.md`:
1. a diff of `eslint --print-config` on one file per kind (src, unit/integration/e2e/perf tests, dev, js/cjs/mjs, root configs): identical, or every difference explained;
2. the same list of linted files;
3. one injected error per plugin and per file type, still detected, then reverted (never committed);
4. `npm run lint-check` and `lint-staged` on a staged file pass.

**Git**: one commit per EPTC phase and per implementation step, task files included. Local commits only: no push, no PR.

**At the end**: a summary in `implementation.md` with the results, the list of decisions marked "to validate", and what is left for the v9 bump.
