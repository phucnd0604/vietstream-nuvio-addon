'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { shouldProxy } = require('../src/proxy-policy');
const { PROVIDERS } = require('../src/config');

// Spec: "bật lại theo từng nguồn bằng biến môi trường". Nếu chính sách còn đòi cờ riêng trên
// từng nguồn thì biến môi trường chỉ có tác dụng với nguồn đã bật sẵn — trái yêu cầu.
test('biến môi trường bật proxy cho bất kỳ nguồn nào', () => {
  assert.equal(shouldProxy('phim4k', PROVIDERS, []), false);
  assert.equal(shouldProxy('phim4k', PROVIDERS, ['phim4k']), true);
  assert.equal(shouldProxy('nguonc', PROVIDERS, ['nguonc']), true);
  assert.equal(shouldProxy('kkphim', PROVIDERS, ['*']), true);
  assert.equal(shouldProxy('kkphim', PROVIDERS, ['none']), false);
  assert.equal(shouldProxy('khong-ton-tai', PROVIDERS, ['*']), false);
});
