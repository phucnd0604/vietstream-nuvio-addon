'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ChanxopProvider } = require('../src/providers/chanxop');
const { PROVIDERS } = require('../src/config');

const provider = new ChanxopProvider(PROVIDERS.chanxop);
const mk = (url) => provider.mkStream('Motchill', 'Phim', 'Full', 'Vietsub', 'HD', url);

// SDK Stremio: notWebReady = true khi URL không hỗ trợ https HOẶC không phải MP4. m3u8 không phải MP4.
test('stream m3u8 của Chanxop khai notWebReady true', () => {
  assert.equal(mk('https://cdn.example/a.m3u8').behaviorHints.notWebReady, true);
});

test('stream mp4 trực tiếp của Chanxop giữ notWebReady false', () => {
  assert.equal(mk('https://cdn.example/a.mp4').behaviorHints.notWebReady, false);
});
