'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

test('script build sinh bundle Workers chứa httpServerHandler', () => {
  const root = path.join(__dirname, '..');
  const run = spawnSync(process.execPath, ['scripts/build-worker.mjs'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 120000
  });
  assert.equal(run.status, 0, 'build lỗi: ' + (run.stderr || run.stdout));
  const bundle = fs.readFileSync(path.join(root, 'dist', 'worker.mjs'), 'utf8');
  assert.ok(bundle.includes('httpServerHandler'), 'bundle không có httpServerHandler');
});
