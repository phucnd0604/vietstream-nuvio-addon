'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { withApp } = require('./helpers/with-app');

// Node và Workers phải phục vụ cùng một app: nếu mỗi entry tự dựng middleware thì hai bên sẽ lệch nhau.
test('createApp dựng app phục vụ manifest', async () => {
  await withApp(async (base) => {
    const res = await fetch(`${base}/manifest.json`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.id, 'community.vietstream');
  });
});
