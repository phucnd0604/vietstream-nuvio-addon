'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { KKphimProvider } = require('../src/providers/kkphim');
const { PROVIDERS } = require('../src/config');

const provider = new KKphimProvider(PROVIDERS.kkphim);

test('stream có header khai notWebReady để player tự gửi header', () => {
  const stream = provider.makeStream({
    movieName: 'Phim',
    url: 'https://cdn.example/a.m3u8',
    headers: { Referer: 'https://phimapi.com/' }
  });
  assert.equal(stream.behaviorHints.notWebReady, true);
});
test('stream không header giữ notWebReady false', () => {
  const stream = provider.makeStream({ movieName: 'Phim', url: 'https://cdn.example/b.m3u8' });
  assert.equal(stream.behaviorHints.notWebReady, false);
});
