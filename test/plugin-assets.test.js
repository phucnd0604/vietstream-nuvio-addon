'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

// Dùng --check chứ không sinh lại: test không được ghi đè tệp đang track, nếu không "npm test xanh"
// và "git status sạch" (cổng deploy trong AGENTS.md) không thể cùng đúng.
test('dữ liệu đóng gói khớp với nuvio-plugin/', () => {
  const run = spawnSync(process.execPath, ['scripts/gen-plugin-assets.mjs', '--check'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 60000
  });
  assert.equal(run.status, 0, (run.stderr || run.stdout).trim());
});

test('bản sinh phủ đúng tập file provider trên đĩa', () => {
  const assets = require('../src/plugin-assets.generated');
  const dir = path.join(root, 'nuvio-plugin', 'providers');
  assert.deepEqual(Object.keys(assets.providers).sort(), fs.readdirSync(dir).sort());
});
