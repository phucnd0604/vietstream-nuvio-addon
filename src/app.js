'use strict';

// Một chỗ duy nhất dựng app Express. Node (server.js) và Workers (src/worker.mjs) đều dùng hàm này,
// để middleware thêm sau này không lặng lẽ chỉ có trên một đích.
const express = require('express');
const cors = require('cors');
const routes = require('./routes');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: true }));
  app.use(routes);
  app.use((err, req, res, next) => {
    console.error('[server]', err && err.message);
    if (!res.headersSent) res.status(500).json({ err: 'internal error' });
  });
  return app;
}

module.exports = { createApp };
