'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { CONFIG } = require('../src/config');

test('proxy HLS mặc định tắt khi không đặt biến môi trường', () => {
  assert.deepEqual(CONFIG.proxyProviders, ['none']);
});
