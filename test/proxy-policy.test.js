'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { shouldProxy } = require('../src/proxy-policy');
const { PROVIDERS } = require('../src/config');

// Spec: bật lại theo TỪNG nguồn bằng biến môi trường — nên chọn tay phải có tác dụng với mọi nguồn.
// Nhưng "*" là knob đã tài liệu hoá từ trước; nó chỉ được mở rộng tới nguồn khai "proxy: true"
// để "đường chạy Node giữ nguyên hành vi".
test('chọn tay theo id bật proxy cho mọi nguồn', () => {
  assert.equal(shouldProxy('phim4k', PROVIDERS, []), false);
  assert.equal(shouldProxy('phim4k', PROVIDERS, ['phim4k']), true);
  assert.equal(shouldProxy('kkphim', PROVIDERS, ['kkphim']), true);
  assert.equal(shouldProxy('khong-ton-tai', PROVIDERS, ['*']), false);
});

test('"*" chỉ mở rộng tới nguồn đã khai proxy', () => {
  assert.equal(shouldProxy('nguonc', PROVIDERS, ['*']), true);
  assert.equal(shouldProxy('kkphim', PROVIDERS, ['*']), false);
  assert.equal(shouldProxy('nguonc', PROVIDERS, ['none']), false);
});
