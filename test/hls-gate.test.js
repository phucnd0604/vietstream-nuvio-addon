'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { withApp } = require('./helpers/with-app');

// Spec: tắt proxy để dữ liệu video không đi qua hạ tầng addon. Nếu route /hls luôn tồn tại và nhận
// url tuỳ ý thì bất kỳ ai cũng dùng addon làm relay video — chính sách mặc định không chặn được.
test('không nguồn nào được proxy thì /hls không phục vụ', async () => {
  await withApp(async (base) => {
    const res = await fetch(`${base}/hls/manifest.m3u8?url=zzz`);
    assert.equal(res.status, 404);
  });
});
