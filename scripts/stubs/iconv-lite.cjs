// Stub iconv-lite: addon chỉ dùng GET nên không bao giờ parse body.
// Bản thật gọi require_streams() lúc nạp module và chết trên runtime Workers.
function decode(buf) {
  return Buffer.isBuffer(buf) ? buf.toString('utf8') : String(buf);
}
function encode(str) {
  return Buffer.from(String(str), 'utf8');
}
function encodingExists() {
  return true;
}
module.exports = { decode, encode, encodingExists };
module.exports.default = module.exports;
