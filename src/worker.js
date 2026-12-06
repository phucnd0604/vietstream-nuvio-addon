// Entry Cloudflare Workers: bọc nguyên ứng dụng Express sẵn có qua cloudflare:node.
// Không chứa logic nghiệp vụ — logic nằm trong src/routes.js và các provider.
import { httpServerHandler } from 'cloudflare:node';
import express from 'express';
import cors from 'cors';
import routes from './routes.js';

const PORT = 7001;

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: true }));
app.use(routes);
app.use((err, req, res, next) => {
  console.error('[server]', err && err.message);
  if (!res.headersSent) res.status(500).json({ err: 'internal error' });
});

app.listen(PORT);

export default httpServerHandler({ port: PORT });
