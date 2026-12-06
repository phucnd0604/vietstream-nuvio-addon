'use strict';

// Dựng app thật trên cổng ngẫu nhiên, chạy callback với base URL, rồi đóng lại.
// Ba test HTTP trước đây mỗi cái tự dựng express + listen.
async function withApp(run) {
  const { createApp } = require('../../src/app');
  const server = createApp().listen(0);
  try {
    return await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
  }
}

module.exports = { withApp };
