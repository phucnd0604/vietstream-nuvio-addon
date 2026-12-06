'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

const realFetch = global.fetch;

// Workers giới hạn 50 subrequest mỗi invocation và tính cả từng hop redirect.
// Test chạm mạng thật nên phải khẳng định có stream: mạng hỏng không được phép "pass".
// Chạm mạng thật: đặt SKIP_NETWORK_TESTS=1 để bỏ qua khi không có mạng (ghi rõ, không ẩn).
test('một request /stream giữ dưới trần 50 subrequest', {
  timeout: 60000,
  skip: process.env.SKIP_NETWORK_TESTS === '1'
}, async () => {
  let calls = 0;
  global.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    calls += 1;
    let res = await realFetch(url, { ...(init || {}), redirect: 'manual' });
    let depth = 0;
    while (res.status >= 300 && res.status < 400 && depth < 5) {
      const location = res.headers.get('location');
      if (!location) break;
      calls += 1; // mỗi hop redirect là một subrequest
      depth += 1;
      try { await res.body?.cancel(); } catch { /* bỏ qua */ }
      res = await realFetch(new URL(location, url).href, { ...(init || {}), redirect: 'manual' });
    }
    return res;
  };
  const app = express();
  app.use(require('../src/routes'));
  const server = app.listen(0);
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const res = await realFetch(`${base}/stream/movie/tt0133093.json`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.streams.length > 0, 'không lấy được stream nào — mạng hoặc nguồn đang hỏng');
    console.log(`subrequest cho một /stream: ${calls} (trần Workers: 50), stream trả về: ${body.streams.length}`);
    assert.ok(calls < 50, `gọi ra ngoài ${calls} lần, vượt trần 50 subrequest của Workers`);
  } finally {
    global.fetch = realFetch;
    server.close();
  }
});
