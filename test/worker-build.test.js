'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

// Deploy chạy `npm run build:worker` = gen-plugin-assets + esbuild. Test chạy generator ở chế độ
// --check (không ghi) rồi esbuild, nên nó kiểm đúng chuỗi của deploy mà không làm bẩn cây.
test('chuỗi build Workers sinh bundle chứa httpServerHandler', { timeout: 180000 }, () => {
  const check = spawnSync(process.execPath, ['scripts/gen-plugin-assets.mjs', '--check'], {
    cwd: root, encoding: 'utf8', timeout: 60000
  });
  assert.equal(check.status, 0, 'gen:plugin --check lỗi: ' + (check.stderr || check.stdout));

  const build = spawnSync(process.execPath, ['scripts/build-worker.mjs'], {
    cwd: root, encoding: 'utf8', timeout: 120000
  });
  assert.equal(build.status, 0, 'build lỗi: ' + (build.stderr || build.stdout));

  const bundle = fs.readFileSync(path.join(root, 'dist', 'worker.mjs'), 'utf8');
  assert.ok(bundle.includes('httpServerHandler'), 'bundle không có httpServerHandler');
});
