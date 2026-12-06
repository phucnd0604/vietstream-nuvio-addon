'use strict';

// Quyết định một nguồn có đi qua HLS proxy hay không — tách khỏi router để kiểm được mà
// không cần dựng HTTP, và để chỉ có MỘT nơi định nghĩa chính sách.
// Mặc định không nguồn nào (danh sách rỗng); "*" bật tất cả; "none" tắt hẳn.
function shouldProxy(providerId, providers, proxyProviders) {
  if (!providers[providerId]) return false;
  const list = proxyProviders || [];
  if (list.includes('none')) return false;
  return list.includes('*') || list.includes(providerId);
}

module.exports = { shouldProxy };
