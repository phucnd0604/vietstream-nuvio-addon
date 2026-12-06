// Sinh src/plugin-assets.generated.js từ nuvio-plugin/ — một nguồn sự thật là thư mục đó.
// Workers không có hệ thống tệp nên manifest, logo và các file provider phải nằm trong bundle;
// test/plugin-assets.test.js chặn trường hợp tệp sinh ra lệch với đĩa.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath thay cho import.meta.dirname: repo hứa Node >= 18, mà import.meta.dirname cần 20.11.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'nuvio-plugin');

const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const logo = fs.readFileSync(path.join(dir, 'logo.svg'), 'utf8');

const providers = {};
const providersDir = path.join(dir, 'providers');
for (const name of fs.readdirSync(providersDir)) {
  providers[name] = fs.readFileSync(path.join(providersDir, name), 'utf8');
}

const body = `// TỆP SINH TỰ ĐỘNG bởi scripts/gen-plugin-assets.mjs — sửa nuvio-plugin/ rồi chạy lại, đừng sửa tay.
module.exports = ${JSON.stringify({ manifest, logo, providers }, null, 2)};
`;

const outFile = path.join(root, 'src', 'plugin-assets.generated.js');
fs.writeFileSync(outFile, body, 'utf8');
console.log(`plugin assets: ${Object.keys(providers).length} provider, ${body.length} bytes`);
