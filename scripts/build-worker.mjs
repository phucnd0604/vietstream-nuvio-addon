// Build bundle cho Cloudflare Workers bằng esbuild, với hai shim đã kiểm chứng:
//  1. thay iconv-lite (body-parser kéo vào, chết ngay lúc nạp trên Workers)
//  2. inject createRequire (depd gọi require("path") động trong bundle ESM)
import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath thay cho import.meta.dirname: repo hứa Node >= 18, mà import.meta.dirname cần 20.11.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const stubIconv = {
  name: 'stub-iconv-lite',
  setup(build) {
    build.onResolve({ filter: /^iconv-lite$/ }, () => ({
      path: path.join(root, 'scripts', 'stubs', 'iconv-lite.cjs')
    }));
  }
};

try {
  const result = await esbuild.build({
    entryPoints: [path.join(root, 'src', 'worker.js')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'esnext',
    external: ['cloudflare:node'],
    banner: {
      js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);'
    },
    plugins: [stubIconv],
    outfile: path.join(root, 'dist', 'worker.mjs'),
    metafile: true,
    logLevel: 'error'
  });
  const out = Object.values(result.metafile.outputs)[0];
  console.log(`worker bundle: dist/worker.mjs (${out.bytes} bytes)`);
} catch (e) {
  console.error('build worker lỗi:', e.message);
  if (e.errors) for (const err of e.errors) console.error('- ' + err.text);
  process.exit(1);
}
