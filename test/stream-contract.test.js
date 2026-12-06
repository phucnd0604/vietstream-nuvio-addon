'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const BaseProvider = require('../src/providers/base');

// Kiểm ở seam của LỚP NỀN: nếu một provider override makeStream thì test này vẫn phải đỏ,
// vì hợp đồng là của lớp nền chứ không của nguồn cụ thể.
const provider = new BaseProvider({ id: 'test', name: 'Test', prefix: 'ts_', referer: 'https://test/' });

test('stream có header khai notWebReady để player tự gửi header', () => {
  const stream = provider.makeStream({
    movieName: 'Phim',
    url: 'https://cdn.example/a.m3u8',
    headers: { Referer: 'https://test/' }
  });
  assert.equal(stream.behaviorHints.notWebReady, true);
});

test('stream không header giữ notWebReady false', () => {
  const stream = provider.makeStream({ movieName: 'Phim', url: 'https://cdn.example/b.m3u8' });
  assert.equal(stream.behaviorHints.notWebReady, false);
});
