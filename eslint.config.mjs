/*
Copyright 2026 Bonitasoft S.A.

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
*/

import { createRequire } from 'node:module';

import typescriptEslintPlugin from '@typescript-eslint/eslint-plugin';
import typescriptEslintParser from '@typescript-eslint/parser';
import importPlugin from 'eslint-plugin-import';
import jestPlugin from 'eslint-plugin-jest';
import jestExtendedPlugin from 'eslint-plugin-jest-extended';
import noticePlugin from 'eslint-plugin-notice';
import playwrightPlugin from 'eslint-plugin-playwright';
import prettierRecommendedConfig from 'eslint-plugin-prettier/recommended';
import unicornPlugin from 'eslint-plugin-unicorn';

const require = createRequire(import.meta.url);

const lintedFiles = ['**/*.{js,cjs,mjs,ts,cts,mts}'];
const typescriptFiles = ['**/*.ts'];
const testFiles = ['test/**'];
const jestPlaywrightTestFiles = ['test/e2e/**', 'test/performance/**'];
const bundlesTestFiles = ['test/bundles/**'];

const withFiles = (files, configs) => configs.map(config => ({ ...config, files }));

// The order of the config objects reproduces the merge order of the former eslintrc files: the root config with its
// overrides, then the configs of the test folders, which took precedence over the root one.
export default [
  {
    ignores: [
      // ESLint ignored dotfiles and dot folders by default before the flat config
      '**/.*',
      '**/.*/',
      'build/',
      'config/',
      'dist/',
      'scripts/utils/dist/',
      'test/performance/data/',
    ],
  },

  importPlugin.flatConfigs.recommended,
  unicornPlugin.configs['flat/recommended'],
  prettierRecommendedConfig, // Enables eslint-plugin-prettier and eslint-config-prettier. This will display prettier errors as ESLint errors. eslint-config-prettier turns off the rules conflicting with prettier, and a later config object overrides it, so keep it after the configs that may enable such rules.
  {
    files: lintedFiles,
    plugins: {
      notice: noticePlugin,
    },
    languageOptions: {
      parser: typescriptEslintParser, // Specifies the ESLint parser
      ecmaVersion: 2018, // Allows for the parsing of modern ECMAScript features
      sourceType: 'module', // Allows for the use of imports
    },
    rules: {
      'notice/notice': ['error', { templateFile: 'config/license-header.js', onNonMatchingHeader: 'replace' }],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'unicorn/filename-case': [
        'error',
        {
          cases: {
            camelCase: true,
            kebabCase: true,
            pascalCase: true,
            snakeCase: true,
          },
        },
      ],
      'import/newline-after-import': ['error', { count: 1 }],
      'import/first': 'error',
      'import/order': [
        'error',
        {
          groups: ['type', 'builtin', 'external', 'parent', 'sibling', 'index', 'internal'],
          'newlines-between': 'always',
          alphabetize: {
            order: 'asc',
            orderImportKind: 'asc',
            caseInsensitive: true,
          },
        },
      ],
      'unicorn/prefer-keyboard-event-key': 'off', // 'key' doesn't exist in the used ES version
      'unicorn/prefer-module': 'off', // We don't want to change a working configuration
      'unicorn/prefer-string-replace-all': 'off', // String#replaceAll() doesn't exist in the used ES version
      'unicorn/no-new-array': 'off', // In contradiction with unicorn/new-for-builtins: Use `new Array()` instead of `Array()`
      'unicorn/no-null': 'off', // We don't know the impact on mxGraph code
      'unicorn/no-useless-undefined': 'off', // The "undefined" value is useful where we use it and change some mxGraph code
      'unicorn/prefer-global-this': 'off', // We only target the browser, so it is valid to use the window object. In addition, using 'globalThis' require additional changes in the code/configuration to work.
    },
  },

  // typescript
  ...withFiles(typescriptFiles, [
    ...typescriptEslintPlugin.configs['flat/recommended'], // Uses the recommended rules from the @typescript-eslint/eslint-plugin
    prettierRecommendedConfig, // Enables eslint-plugin-prettier and eslint-config-prettier. This will display prettier errors as ESLint errors. eslint-config-prettier turns off the rules conflicting with prettier, and a later config object overrides it, so keep it after the configs that may enable such rules.
    ...typescriptEslintPlugin.configs['flat/stylistic'],
    importPlugin.flatConfigs.typescript,
  ]),
  {
    files: typescriptFiles,
    settings: {
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true, // always try to resolve types under `<root>@types` directory even it doesn't contain any source code, like `@types/unist`
          project: '**/tsconfig.json',
        },
      },
    },
    languageOptions: {
      parserOptions: {
        // This setting is required if you want to use rules which require type information
        // https://typescript-eslint.io/packages/parser/#project
        project: ['./tsconfig.json', './tsconfig.test.json', './tsconfig.utils.json'],
      },
    },
    rules: {
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        {
          allowExpressions: true,
          allowTypedFunctionExpressions: true,
        },
      ],
      '@typescript-eslint/explicit-member-accessibility': [
        'error',
        {
          accessibility: 'no-public',
        },
      ],
      '@typescript-eslint/consistent-type-exports': [
        'error',
        {
          fixMixedExportsWithInlineTypeSpecifier: true,
        },
      ],
      '@typescript-eslint/consistent-type-imports': ['error'],
      '@typescript-eslint/dot-notation': 'error',

      'require-await': 'off', // disable the base eslint rule as it can report incorrect errors when '@typescript-eslint/require-await' is enabled (see official documentation)
      '@typescript-eslint/require-await': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',

      '@typescript-eslint/restrict-plus-operands': 'error',

      // disable the base rule as it can report incorrect errors when using '@typescript-eslint/no-unused-expressions', see https://typescript-eslint.io/rules/no-unused-expressions/#how-to-use
      'no-unused-expressions': 'off',
      '@typescript-eslint/no-unused-expressions': [
        'error',
        {
          allowShortCircuit: true,
          allowTernary: true,
        },
      ],

      '@typescript-eslint/prefer-readonly': 'error',

      // The following lines are commented, because they show errors on files other than the demo:
      // '@typescript-eslint/no-base-to-string': 'error',
      // '@typescript-eslint/no-unsafe-assignment': 'error',
      // '@typescript-eslint/no-unsafe-argument': 'error',
      // '@typescript-eslint/no-unsafe-member-access': 'error',
      // '@typescript-eslint/restrict-template-expressions': 'error',
      // '@typescript-eslint/unbound-method': 'error',
    },
  },
  // Vite 8 and typescript-eslint ship as `exports`-only packages; the default node resolver cannot follow their imports.
  // Use the TypeScript resolver (already a dependency) which honors the `exports` field.
  {
    files: ['vite.config.js', 'eslint.config.mjs'],
    settings: {
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
        },
      },
    },
  },

  // tests
  ...withFiles(testFiles, [jestPlugin.configs['flat/recommended'], jestPlugin.configs['flat/style'], jestExtendedPlugin.configs['flat/all']]),
  {
    files: testFiles,
    settings: {
      jest: {
        version: require('jest/package.json').version,
      },
    },
    rules: {
      /* The rule list: https://github.com/jest-community/eslint-plugin-jest#rules */
      'jest/prefer-expect-resolves': 'warn',
      'jest/prefer-spy-on': 'warn',
      'jest/prefer-todo': 'warn',
      /* The rule didn't find the 'expect' in the called methods */
      'jest/expect-expect': 'off',
    },
  },
  ...withFiles(jestPlaywrightTestFiles, [playwrightPlugin.configs['flat/recommended']]),
  {
    files: jestPlaywrightTestFiles,
    rules: {
      // This rule is for playwright-test and we are using jest-playwright
      'playwright/no-standalone-expect': 'off',
      // not working as expected when introduced in version 2.9.0 of eslint-plugin-playwright
      'playwright/no-duplicate-hooks': 'off',
    },
  },
  ...withFiles(bundlesTestFiles, [playwrightPlugin.configs['flat/recommended']]),
  {
    files: bundlesTestFiles,
    rules: {
      /* This rule is for playwright-test and we are using jest-playwright */
      'playwright/no-standalone-expect': 'off',
    },
  },
  // TypeScript support test projects: their import/no-unresolved directives are only used when the bpmn-visualization
  // package is not built (it happens when running GitHub Actions), so they must not be reported as unused.
  {
    files: ['test/typescript-support/**', 'test/typescript-moduleResolution-bundler/**'],
    linterOptions: {
      reportUnusedDisableDirectives: 'off',
    },
  },
];
