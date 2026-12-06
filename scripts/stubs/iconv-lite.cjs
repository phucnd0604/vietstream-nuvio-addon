// Stub iconv-lite: addon chỉ dùng GET nên không bao giờ parse body.
// Bản thật gọi require_streams() lúc nạp module và chết trên runtime Workers.
function decode(buf) {
  return Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf);
}
function encodingExists() {
  return true;
}
module.exports = { decode, encodingExists };
module.exports.default = module.exports;
