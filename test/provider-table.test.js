'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { enabledProviders } = require('../src/manifest');
const { PROVIDERS } = require('../src/config');

// Bảng nạp provider là import tĩnh: phải phủ đủ mọi nguồn đã khai báo, và mọi nguồn đang bật
// phải có module. Không so với "nguồn đang bật" vì PROVIDERS=kkphim sẽ làm test đỏ oan.
test('bảng provider tĩnh phủ đủ nguồn đã khai báo', () => {
  const routes = require('../src/routes');
  const table = routes.PROVIDER_MODULES;
  assert.ok(table, 'router chưa xuất bảng provider tĩnh');
  assert.deepEqual(Object.keys(table).sort(), Object.keys(PROVIDERS).sort());
  for (const p of enabledProviders()) {
    assert.ok(table[p.id], 'thiếu module cho nguồn đang bật ' + p.id);
  }
});
test('mỗi mục trong bảng là lớp provider thật, không phải tên chuỗi', () => {
  const routes = require('../src/routes');
  for (const [id, entry] of Object.entries(routes.PROVIDER_MODULES)) {
    assert.equal(typeof entry.provider, 'function', `nguồn ${id} không trỏ tới lớp provider`);
  }
});
test('mỗi nguồn đang bật đều có khai báo catalog', () => {
  const { CATALOG_DEFS } = require('../src/manifest');
  for (const p of enabledProviders()) {
    assert.ok(Array.isArray(CATALOG_DEFS[p.id]), `nguồn ${p.id} chưa khai báo catalog`);
  }
});
