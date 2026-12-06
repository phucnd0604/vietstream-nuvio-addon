'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

// Node và Workers phải phục vụ cùng một app: nếu mỗi entry tự dựng middleware thì hai bên sẽ lệch nhau.
test('createApp dựng app phục vụ manifest', async () => {
  const { createApp } = require('../src/app');
  const server = createApp().listen(0);
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/manifest.json`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.id, 'community.vietstream');
  } finally {
    server.close();
  }
});
