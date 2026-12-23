import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
    js.configs.recommended,
    prettier,
    {
        files: ['**/*.js', '**/*.mjs'], // Node: scripts, tests and config files
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: {
                ...globals.node,
            },
        },
        rules: {
            // Disable some rules that might be too strict for game development
            // `const { dropped: _dropped, ...rest } = x` is how the scripts leave a field out
            'no-unused-vars': ['warn', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
            'no-console': 'off', // Allow console.log for debugging
            'no-debugger': 'warn',
            'prefer-const': 'warn',
            'no-var': 'error',
            eqeqeq: ['error', 'always'],
            curly: ['error', 'all'],
            'no-eval': 'error',
            'no-implied-eval': 'error',
            'no-new-func': 'error',
            'no-script-url': 'error',
        },
    },
    {
        files: ['**/*.ts', '**/*.tsx'],
        languageOptions: {
            parser: tsparser,
            parserOptions: {
                ecmaVersion: 2022,
                sourceType: 'module',
                project: './tsconfig.json',
                ecmaFeatures: {
                    jsx: true,
                },
            },
            globals: {
                ...globals.browser,
                // App-specific globals injected by Vite
                __APP_VERSION__: 'readonly',
            },
        },
        plugins: {
            '@typescript-eslint': tseslint,
            react: react,
            'react-hooks': reactHooks,
        },
        rules: {
            'no-unused-vars': 'off',
            '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
            'no-redeclare': 'off',
            '@typescript-eslint/no-redeclare': 'error',
            'no-console': 'off',
            'no-debugger': 'warn',
            'prefer-const': 'warn',
            'no-var': 'error',
            eqeqeq: ['error', 'always'],
            curly: ['error', 'all'],
            'no-eval': 'error',
            'no-implied-eval': 'error',
            'no-new-func': 'error',
            'no-script-url': 'error',

            // Imports of our own files name the full file
            'no-restricted-syntax': [
                'error',
                {
                    selector: String.raw`:matches(ImportDeclaration, ExportNamedDeclaration, ExportAllDeclaration, ImportExpression) > Literal.source[value=/^(@|\.\.?)\/(?!.*\.(ts|tsx|json|css|svg|png)$)/]`,
                    message: 'Write the file extension in the import (e.g. @/data/index.ts).',
                },
            ],

            // React-specific rules
            'react/jsx-uses-react': 'off', // Not needed with React 17+ JSX transform
            'react/react-in-jsx-scope': 'off', // Not needed with React 17+ JSX transform
            'react/prop-types': 'off', // Using TypeScript for prop validation
            'react/jsx-key': 'error',
            'react/no-array-index-key': 'warn',
            'react/no-deprecated': 'warn',
            'react/no-direct-mutation-state': 'error',
            'react/no-unescaped-entities': 'warn',

            // React Hooks rules
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',
        },
        settings: {
            react: {
                version: 'detect',
            },
        },
    },
    {
        files: ['vite.config.ts'],
        languageOptions: { globals: globals.node },
    },
    {
        ignores: [
            'dist/**',
            'dev-dist/**',
            'build/**',
            'node_modules/**',
            '*.min.js',
            'public/**',
            'data/**',
            'docs/**',
            'local_data/**',
            '.claude/**',
            '.venv-markitdown/**',
        ],
    },
];
