'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { enabledProviders } = require('../src/manifest');

test('router nạp provider bằng bảng tĩnh phủ đủ nguồn đang bật', () => {
  const routes = require('../src/routes');
  const table = routes.PROVIDER_MODULES;
  assert.ok(table, 'router chưa xuất bảng provider tĩnh');
  const missing = enabledProviders()
    .map((p) => p.id)
    .filter((id) => !table[id]);
  assert.deepEqual(missing, []);
});
