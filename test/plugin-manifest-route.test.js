'use strict';

// Lý do dùng kỹ thuật quét văn bản nguồn (spec cho phép, phải ghi trong tệp):
// đường phục vụ plugin từng đọc `node:fs` + `__dirname`, và Workers không có hệ thống tệp.
// Không có seam công khai nào chứng minh "không còn đọc đĩa" — test hành vi vẫn chạy được trên Node,
// nơi `fs` tồn tại. Quét nguồn là cách duy nhất bắt được việc đọc đĩa quay lại.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('router không đọc đĩa để phục vụ manifest plugin', () => {
  const source = fs.readFileSync(require.resolve('../src/routes'), 'utf8');
  assert.equal(source.includes('node:fs'), false, 'router còn require node:fs');
  assert.equal(source.includes('__dirname'), false, 'router còn dùng __dirname');
});
