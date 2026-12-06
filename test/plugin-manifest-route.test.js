'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('router không đọc đĩa để phục vụ manifest plugin', () => {
  const source = fs.readFileSync(require.resolve('../src/routes'), 'utf8');
  assert.equal(source.includes('node:fs'), false, 'router còn require node:fs');
  assert.equal(source.includes('__dirname'), false, 'router còn dùng __dirname');
});
