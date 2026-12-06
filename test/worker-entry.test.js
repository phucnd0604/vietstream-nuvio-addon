'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');

// package.json là "type": "commonjs"; entry Workers dùng ESM nên phải mang đuôi .mjs,
// nếu không Node không đọc nổi file và chỉ esbuild mới hiểu.
test('entry Workers kiểm cú pháp được bằng node', () => {
  const run = spawnSync(process.execPath, ['--check', 'src/worker.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || 'src/worker.mjs không tồn tại');
});
