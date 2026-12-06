'use strict';

// Quyết định một nguồn có đi qua HLS proxy hay không — tách khỏi router để kiểm được mà
// không cần dựng HTTP, và để chỉ có MỘT nơi định nghĩa chính sách.
//
// Hai cách bật, cố ý khác nhau:
//  - chọn tay theo id ("PROXY_PROVIDERS=phim4k"): mọi nguồn đều được, vì đây là van an toàn
//    khi player không gửi Referer — nếu chỉ mở cho nguồn đã khai sẵn thì van vô dụng;
//  - "*": chỉ mở rộng tới nguồn khai "proxy: true", giữ nguyên nghĩa của knob đã tài liệu hoá
//    và không đẩy video của mọi nguồn qua hạ tầng addon (trên Workers là chính sách phát video).
function shouldProxy(providerId, providers, proxyProviders) {
  const cfg = providers[providerId];
  if (!cfg) return false;
  const list = proxyProviders || [];
  if (list.includes('none')) return false;
  if (list.includes(providerId)) return true;
  if (list.includes('*')) return Boolean(cfg.proxy);
  return false;
}

module.exports = { shouldProxy };
