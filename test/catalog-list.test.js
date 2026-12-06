'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildManifest, CATALOG_DEFS, enabledProviders } = require('../src/manifest');

// Kỳ vọng suy từ cấu hình, không ghim cứng — PROVIDERS=kkphim là cấu hình hợp lệ và chỉ có 4 catalog.
test('manifest liệt kê đúng số catalog của các nguồn đang bật', () => {
  const expected = enabledProviders().reduce((n, p) => n + (CATALOG_DEFS[p.id] || []).length, 0);
  const ids = buildManifest('http://localhost:7001').catalogs.map((c) => c.id).sort();
  assert.equal(ids.length, expected, 'catalog lệch: ' + ids.join(','));
  for (const expectedId of ['kkphim-phim-le', 'chanxop-motchilltv__new']) {
    assert.ok(ids.includes(expectedId), 'thiếu catalog ' + expectedId);
  }
});
