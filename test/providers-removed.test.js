'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { enabledProviders, buildManifest } = require('../src/manifest');

const REMOVED = ['xem20', 'k20', 'tophim'];

test('ba nguồn đã gỡ không còn trong tập nguồn được bật', () => {
  const ids = enabledProviders().map((p) => p.id);
  assert.deepEqual(ids.filter((id) => REMOVED.includes(id)), []);
});
test('mô tả manifest chỉ nhắc những nguồn còn hỗ trợ', () => {
  const description = buildManifest('http://localhost:7001').description;
  for (const gone of ['K20', 'Xem20', 'Tophim']) {
    assert.equal(description.includes(gone), false, `mô tả vẫn nhắc ${gone}`);
  }
});
test('dependency chỉ Xem20 dùng đã gỡ khỏi package.json', () => {
  const pkg = require('../package.json');
  const left = ['cheerio', 'tough-cookie', 'fetch-cookie'].filter((d) => pkg.dependencies[d]);
  assert.deepEqual(left, []);
});
