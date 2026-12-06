'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('plugin phục vụ đủ file provider như trên đĩa', () => {
  const routes = require('../src/routes');
  const assets = routes.PLUGIN_ASSETS;
  assert.ok(assets, 'router chưa có PLUGIN_ASSETS');
  const dir = path.join(root, 'nuvio-plugin', 'providers');
  for (const name of fs.readdirSync(dir)) {
    const onDisk = fs.readFileSync(path.join(dir, name), 'utf8');
    assert.equal(assets.providers[name], onDisk, `lệch nội dung ${name}`);
  }
});
