'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const providerPath = path.join(root, 'src', 'providers', 'kkphim.js');
const routesPath = path.join(root, 'src', 'routes.js');

// Một provider ném lỗi lúc khởi tạo không được kéo sập cả router: nguồn đó bị bỏ qua,
// các nguồn còn lại vẫn phục vụ. Chạy trong tiến trình con vì phải sửa module cache trước khi nạp router.
test('provider lỗi lúc khởi tạo không làm sập router', () => {
  const script = `
    const p = require(${JSON.stringify(providerPath)});
    p.KKphimProvider = class { constructor() { throw new Error('boom'); } };
    require(${JSON.stringify(routesPath)});
    process.stdout.write('ROUTER_LOADED');
  `;
  const run = spawnSync(process.execPath, ['-e', script], { cwd: root, encoding: 'utf8', timeout: 60000 });
  assert.equal(run.status, 0, 'router sập: ' + (run.stderr || ''));
  assert.match(run.stdout, /ROUTER_LOADED/);
});
