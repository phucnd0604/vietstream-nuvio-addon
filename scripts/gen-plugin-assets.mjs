// Sinh src/plugin-assets.generated.js từ nuvio-plugin/ — một nguồn sự thật là thư mục đó.
// Workers không có hệ thống tệp nên manifest, logo và các file provider phải nằm trong bundle.
//
//   node scripts/gen-plugin-assets.mjs           ghi tệp sinh
//   node scripts/gen-plugin-assets.mjs --check   chỉ so sánh, lệch thì exit 1 (dùng trong npm test)
//
// Mọi nội dung được chuẩn hoá EOL về LF trước khi nhúng: nếu không, bản sinh trên Windows mang CRLF
// và mỗi lần chạy test trên Linux lại ghi đè tệp đang track, làm "npm test xanh" và "git status sạch"
// không thể cùng đúng.
import fs from 'node:fs';
import path from 'node:path';
import { root } from './lib/root.mjs';

const dir = path.join(root, 'nuvio-plugin');
const outFile = path.join(root, 'src', 'plugin-assets.generated.js');
const toLf = (s) => String(s).replace(/\r\n/g, '\n');

const manifest = JSON.parse(toLf(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')));
const logo = toLf(fs.readFileSync(path.join(dir, 'logo.svg'), 'utf8'));

const providers = {};
const providersDir = path.join(dir, 'providers');
for (const name of fs.readdirSync(providersDir)) {
  providers[name] = toLf(fs.readFileSync(path.join(providersDir, name), 'utf8'));
}

const body = `// TỆP SINH TỰ ĐỘNG bởi scripts/gen-plugin-assets.mjs — sửa nuvio-plugin/ rồi chạy lại, đừng sửa tay.
module.exports = ${JSON.stringify({ manifest, logo, providers }, null, 2)};
`;

if (process.argv.includes('--check')) {
  const current = fs.existsSync(outFile) ? toLf(fs.readFileSync(outFile, 'utf8')) : '';
  if (current !== body) {
    console.error('plugin assets lệch với nuvio-plugin/: chạy npm run gen:plugin');
    process.exit(1);
  }
  console.log('plugin assets: khớp (' + Object.keys(providers).length + ' provider)');
  process.exit(0);
}

fs.writeFileSync(outFile, body, 'utf8');
console.log(`plugin assets: ${Object.keys(providers).length} provider, ${body.length} bytes`);
