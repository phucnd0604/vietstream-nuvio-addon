'use strict';

const { createApp } = require('./src/app');
const { CONFIG } = require('./src/config');

createApp().listen(CONFIG.port, () => {
  console.log('\n🎬 VietStream addon đang chạy.');
  console.log(`   Manifest (dán vào Nuvio/Stremio): http://localhost:${CONFIG.port}/manifest.json`);
  console.log(`   Trang chủ: http://localhost:${CONFIG.port}/\n`);
});
