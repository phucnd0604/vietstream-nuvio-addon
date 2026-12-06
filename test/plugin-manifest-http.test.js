'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

async function withApp(run) {
  const app = express();
  app.use(require('../src/routes'));
  const server = app.listen(0);
  try {
    return await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
  }
}

test('manifest plugin trả logo theo host và logo phục vụ được', async () => {
  await withApp(async (base) => {
    const res = await fetch(`${base}/nuvio-plugin/manifest.json`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(Array.isArray(body.scrapers) && body.scrapers.length > 0, 'manifest plugin không có scrapers');
    for (const s of body.scrapers) {
      if (s.logo) assert.equal(s.logo, `${base}/nuvio-plugin/logo.svg`);
    }
    const logo = await fetch(`${base}/nuvio-plugin/logo.svg`);
    assert.equal(logo.status, 200);
    assert.match(logo.headers.get('content-type') || '', /svg/);
  });
});
test('plugin tải được file provider mà manifest trỏ tới', async () => {
  await withApp(async (base) => {
    const manifest = await (await fetch(`${base}/nuvio-plugin/manifest.json`)).json();
    for (const scraper of manifest.scrapers) {
      const res = await fetch(`${base}/nuvio-plugin/${scraper.filename}`);
      assert.equal(res.status, 200, `${scraper.filename} không phục vụ được`);
      assert.match(res.headers.get('content-type') || '', /javascript/);
      assert.ok((await res.text()).length > 0);
    }
  });
});
