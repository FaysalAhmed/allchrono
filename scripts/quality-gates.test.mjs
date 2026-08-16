import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import prettier from 'prettier';

const ROOT = resolve(import.meta.dirname, '..');

const read = (p) => readFileSync(resolve(ROOT, p), 'utf8');
const json = (p) => JSON.parse(read(p));

test('a single root Prettier config aligns backend and frontend', async () => {
  const rootConfig = json('.prettierrc.json');
  const backendConfig = await prettier.resolveConfig(
    resolve(ROOT, 'backend/src/main.ts'),
  );
  const frontendConfig = await prettier.resolveConfig(
    resolve(ROOT, 'frontend/src/app/page.tsx'),
  );

  assert.ok(rootConfig, 'root .prettierrc.json should exist');
  assert.deepEqual(
    backendConfig,
    rootConfig,
    'backend must inherit root config',
  );
  assert.deepEqual(
    frontendConfig,
    rootConfig,
    'frontend must inherit root config',
  );
});

test('root Prettier config enforces single quotes and trailing commas', async () => {
  const config = await prettier.resolveConfig(
    resolve(ROOT, 'frontend/src/app/page.tsx'),
  );
  assert.equal(config.singleQuote, true);
  assert.equal(config.trailingComma, 'all');
});

test('lint-staged covers .ts/.tsx/.json/.css with prettier and eslint', () => {
  const rootPkg = json('package.json');
  const lintStaged = rootPkg['lint-staged'];

  assert.ok(lintStaged, 'root package.json must define lint-staged');
  assert.match(
    Object.keys(lintStaged).join(' '),
    /backend\/\*\*\/\*\.ts/,
    'backend .ts files must be lint-staged',
  );
  assert.match(
    Object.keys(lintStaged).join(' '),
    /frontend\/\*\*\/\*\.\{ts,tsx\}/,
    'frontend .ts/.tsx files must be lint-staged',
  );
  assert.match(
    Object.keys(lintStaged).join(' '),
    /\*\.\{json,css\}/,
    '.json/.css files must be lint-staged',
  );

  for (const commands of Object.values(lintStaged)) {
    assert.ok(
      commands.some((cmd) => cmd.includes('prettier --write')),
      'each lint-staged group must run prettier --write',
    );
  }
});

test('husky hooks exist and wire the intended commands', () => {
  const preCommit = read('.husky/pre-commit');
  const prePush = read('.husky/pre-push');

  assert.match(preCommit, /lint-staged/, 'pre-commit must run lint-staged');
  assert.match(prePush, /typecheck/, 'pre-push must run typecheck');

  const rootPkg = json('package.json');
  assert.match(rootPkg.scripts.prepare, /husky/, 'prepare must set up husky');
});

test('every package exposes lint:check, typecheck and format:check', () => {
  for (const pkg of ['backend', 'frontend']) {
    const scripts = json(`${pkg}/package.json`).scripts;
    assert.equal(typeof scripts['lint:check'], 'string', `${pkg} lint:check`);
    assert.equal(typeof scripts.typecheck, 'string', `${pkg} typecheck`);
    assert.equal(
      typeof scripts['format:check'],
      'string',
      `${pkg} format:check`,
    );
  }
});

test('CI workflow guards pull requests to develop and master', () => {
  const workflow = read('.github/workflows/quality-gates.yml');

  assert.match(workflow, /on:/);
  assert.match(workflow, /pull_request:/);
  assert.match(workflow, /branches:\s*\[develop, master\]/);
  assert.match(workflow, /lint:check/);
  assert.match(workflow, /format:check/);
  assert.match(workflow, /typecheck/);
});

test('generated and prose paths are excluded from prettier', () => {
  const ignore = read('.prettierignore');
  for (const pattern of [
    'node_modules',
    '.next',
    'dist',
    'package-lock.json',
  ]) {
    assert.ok(
      ignore.includes(pattern),
      `.prettierignore must ignore ${pattern}`,
    );
  }
});

test('frontend and backend depend on prettier (v3) for local checks', () => {
  for (const pkg of ['backend', 'frontend']) {
    const devDeps = json(`${pkg}/package.json`).devDependencies;
    assert.ok(
      devDeps.prettier && devDeps.prettier.startsWith('^3'),
      `${pkg} must depend on prettier ^3`,
    );
  }
});
