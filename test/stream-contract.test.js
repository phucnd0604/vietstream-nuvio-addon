'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const BaseProvider = require('../src/providers/base');
const { needsReadyFlag } = require('../src/utils');

// Kiểm ở seam của LỚP NỀN: nếu provider override makeStream thì test này vẫn phải đỏ.
const provider = new BaseProvider({ id: 'test', name: 'Test', prefix: 'ts_', referer: 'https://test/' });
const mk = (url, headers) => provider.makeStream({ movieName: 'Phim', url, headers });

test('stream mang header khai notWebReady true', () => {
  assert.equal(mk('https://cdn.example/a.mp4', { Referer: 'https://test/' }).behaviorHints.notWebReady, true);
});

test('URL không phải MP4 khai notWebReady true ngay cả khi không header', () => {
  assert.equal(mk('https://cdn.example/a.m3u8', undefined).behaviorHints.notWebReady, true);
});

test('URL http không phải https khai notWebReady true', () => {
  assert.equal(mk('http://cdn.example/a.mp4', undefined).behaviorHints.notWebReady, true);
});

test('mp4 https không header giữ notWebReady false', () => {
  assert.equal(mk('https://cdn.example/a.mp4', undefined).behaviorHints.notWebReady, false);
});

test('quy tắc dùng chung cho mọi đường ra', () => {
  assert.equal(needsReadyFlag('https://x/a.m3u8', null), true);
  assert.equal(needsReadyFlag('https://x/a.mp4', null), false);
});
