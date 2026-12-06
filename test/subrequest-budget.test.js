'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

const realFetch = global.fetch;

// Workers giới hạn 50 subrequest mỗi invocation; /stream fan-out ra mọi nguồn nên đây là
// đường dễ vượt trần nhất. Test chạm mạng thật (các nguồn phim), có timeout rõ ràng.
test('một request /stream giữ dưới trần 50 subrequest', { timeout: 60000 }, async () => {
  let calls = 0;
  global.fetch = (input, init) => {
    calls += 1;
    return realFetch(input, init);
  };
  const app = express();
  app.use(require('../src/routes'));
  const server = app.listen(0);
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const res = await realFetch(`${base}/stream/movie/tt0133093.json`);
    assert.equal(res.status, 200);
    assert.ok(calls < 50, `gọi ra ngoài ${calls} lần, vượt trần 50 subrequest của Workers`);
  } finally {
    global.fetch = realFetch;
    server.close();
  }
});
