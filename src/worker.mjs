// Entry Cloudflare Workers: bọc nguyên ứng dụng Express sẵn có qua cloudflare:node.
// Không chứa logic nghiệp vụ và không tự dựng middleware — việc đó nằm ở src/app.js.
import { httpServerHandler } from 'cloudflare:node';
import { createApp } from './app.js';
import { CONFIG } from './config.js';

const PORT = CONFIG.port;
const app = createApp();
app.listen(PORT);

export default httpServerHandler({ port: PORT });
