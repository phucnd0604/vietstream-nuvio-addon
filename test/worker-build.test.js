'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

// Deploy chạy `npm run build:worker` = gen-plugin-assets + esbuild. Test phải chạy cả chuỗi,
// nếu không generator hỏng thì test vẫn xanh trong khi wrangler deploy đỏ.
test('chuỗi build Workers sinh bundle chứa httpServerHandler', { timeout: 180000 }, () => {
  for (const script of ['scripts/gen-plugin-assets.mjs', 'scripts/build-worker.mjs']) {
    const run = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8', timeout: 120000 });
    assert.equal(run.status, 0, script + ' lỗi: ' + (run.stderr || run.stdout));
  }
  const bundle = fs.readFileSync(path.join(root, 'dist', 'worker.mjs'), 'utf8');
  assert.ok(bundle.includes('httpServerHandler'), 'bundle không có httpServerHandler');
});
