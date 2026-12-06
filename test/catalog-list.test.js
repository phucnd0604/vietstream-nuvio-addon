'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildManifest } = require('../src/manifest');

// Ghim danh sách catalog người dùng thấy trong Nuvio: đổi nguồn hay đổi def thì test phải đổi theo.
test('manifest vẫn liệt kê catalog người dùng đang thấy', () => {
  const ids = buildManifest('http://localhost:7001').catalogs.map((c) => c.id).sort();
  assert.equal(ids.length, 20, 'số catalog đổi: ' + ids.join(','));
  for (const expected of [
    'kkphim-phim-le',
    'ophim-phim-le',
    'nguonc-phim-le',
    'vnstream-moi',
    'phim4k-phim-le',
    'chanxop-motchilltv__new'
  ]) {
    assert.ok(ids.includes(expected), 'thiếu catalog ' + expected);
  }
});
