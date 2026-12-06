'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const configPath = path.resolve(__dirname, '../src/config.js');

// Đọc cấu hình trong tiến trình con: biến môi trường của máy đang chạy test không được ảnh hưởng kết quả.
function readProxy(extraEnv = {}) {
  const env = { ...process.env };
  delete env.PROXY_PROVIDERS;
  Object.assign(env, extraEnv);
  const script = `const {CONFIG}=require(${JSON.stringify(configPath)}); process.stdout.write(JSON.stringify(CONFIG.proxyProviders))`;
  const run = spawnSync(process.execPath, ['-e', script], { env, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout);
}

test('proxy HLS mặc định không bật nguồn nào', () => {
  assert.deepEqual(readProxy(), []);
});

test('biến môi trường vẫn bật proxy theo từng nguồn', () => {
  assert.deepEqual(readProxy({ PROXY_PROVIDERS: 'nguonc' }), ['nguonc']);
});
