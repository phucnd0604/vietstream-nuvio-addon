# 🎬 VietStream — Addon phim Việt cho Nuvio / Stremio

Addon tổng hợp luồng xem phim từ các nguồn Việt Nam, hỗ trợ đầy đủ **Vietsub (phụ đề), Lồng tiếng, Thuyết minh**.
Việt theo giao thức addon chuẩn của Stremio nên cài trực tiếp vào **Nuvio** (Android/iOS) và **Stremio v4/Web**.

Đã test thật với phim điện ảnh & phim bộ (IMDb ID → stream m3u8 phát trực tiếp).

> 📺 **Muốn dùng không cần server?** Repo còn kèm **plugin Nuvio** (JS chạy trong app, hệ plugin NuvioMobile) tại
> [`nuvio-plugin/`](nuvio-plugin/README.md) — cài bằng URL:
> `https://raw.githubusercontent.com/henryhnguy/vietstream-nuvio-addon/main/nuvio-plugin/manifest.json`

## 📡 Các nguồn được hỗ trợ

| Nguồn | API | Trạng thái | Ghi chú |
|---|---|---|---|
| **KKphim** | `phimapi.com` | ✅ Hoạt động tốt | m3u8 trực tiếp, có sẵn IMDb ID, catalog + thể loại đầy đủ |
| **NguonC** | `phim.nguonc.com/api` | ✅ Hoạt động tốt | Có m3u8 trực tiếp hoặc link StreamC (addon tự giải mã) |
| **Phim4K** | `vsmov.com/api` | ✅ Hoạt động | Nhóm VSMOV 4K, tự giải mã embed → `master.m3u8`, nhiều server Thuyết minh |
| **Chanxop** | `movie.chanxop.uk` | ✅ Hoạt động | Gộp Motchill và Yanhh3D; trả mp4 hoặc m3u8 trực tiếp |
| **VnStream** | cobephim.biz (API riêng) | ⚠️ Tuỳ mạng | Lấy m3u8 từ trang xem phim; một số nhà mạng chặn, khi đó nguồn này tự bỏ qua |
| **OPhim** | `ophim.live` (cấu hình được) | ⚠️ Tuỳ domain | OPhim gốc đã ngừng hoạt động; đổi domain bằng `OPHIM_API_URL` khi cần |

> ℹ️ **Đã gỡ (2026-12):** K20, Tophim và Xem20 bị loại khỏi addon — hai domain đầu đã NXDOMAIN,
> Xem20 cần tài khoản. Cấu hình và biến môi trường của chúng cũng đã bị gỡ theo.

Nguồn nào chết/không truy cập được **tự động bỏ qua**, không làm treo addon hay các nguồn khác.

## ✨ Tính năng

- **Streams theo IMDb ID** — Nuvio mở bất kỳ phim nào (tt…), addon tra tên phim qua Cinemeta rồi tìm trên các nguồn Việt.
- **Chấm điểm khớp thông minh** — ưu tiên IMDb ID trùng > tên gốc khớp tuyệt đối > khớp một phần, kèm kiểm tra năm sản xuất và số mùa ("Phần N") để tránh nhầm phim bộ nhiều mùa.
- **Ghi nhãn audio** — mỗi stream ghi rõ `Vietsub / Lồng Tiếng / Thuyết Minh / Song Ngữ` + chất lượng (HD/FHD/4K) để phân biệt ngay trong danh sách stream.
- **Catalog cho Discover** — Phim lẻ, Phim bộ, Chiếu rạp, Hoạt hình, 4K… từ các nguồn đang bật.
- **Tìm kiếm** — gõ tên phim (tiếng Việt không dấu hoặc tiếng Anh) là tìm được trên tất cả nguồn.
- **Meta + danh sách tập** — mở phim từ catalog có đầy đủ poster, mô tả, danh sách tập để xem tiếp.
- **HLS proxy chống 403** — bọc m3u8/segment, tự gắn Referer/Origin cho nguồn cần. **Mặc định tắt**; bật lại theo từng nguồn bằng `PROXY_PROVIDERS`.
- **Cache nhiều lớp** — catalog/search/meta/detail đều có TTL, giảm số request về nguồn.

## 🚀 Chạy local

Chạy addon: **Node.js ≥ 18**. Deploy lên Workers: **Node.js ≥ 22.12** — `wrangler` 4.x yêu cầu mức này, nên máy deploy phải cao hơn máy chỉ chạy addon.

```bash
npm install
npm test
npm start
# → Manifest: http://localhost:7001/manifest.json
```

Trang chủ addon (xem trạng thái nguồn): http://localhost:7001/

> 🧪 **Về `npm test`:** suite gồm một test chạm mạng thật (đo trần subrequest cho một request `/stream`) và một test build bundle Workers. Không có mạng thì đặt `SKIP_NETWORK_TESTS=1` — test đó được đánh dấu skip, phần còn lại vẫn chạy.

## 📲 Cài vào Nuvio

1. Mở **Nuvio → Settings → Addons → Add Addon** (hoặc nút ➕ ở mục Addons).
2. Dán URL manifest:
   - Máy tính và điện thoại **cùng mạng Wi-Fi**: `http://<IP-máy-tính>:7001/manifest.json`
     (Xem IP bằng `ipconfig` trên Windows / `ifconfig` trên macOS-Linux. Ví dụ: `http://192.168.1.10:7001/manifest.json`)
   - Đã deploy: dùng URL public, VD `https://nuvio-vietstream.chanxop.uk/manifest.json`
3. Xác nhận — addon hiện trong Discover với các catalog phim Việt.

Stremio v4/Web cài y hệt: dán manifest URL vào ô *Add addon*.

## ☁️ Deploy

Production chạy trên **Cloudflare Workers** tại `https://nuvio-vietstream.chanxop.uk`.

```bash
npm test
npm run build:worker
npx wrangler deploy
```

`wrangler.toml` khai `[build] command = "npm run build:worker"` nên `npx wrangler deploy` tự build bundle trước khi upload.
Chỉ deploy production từ nhánh `main` và khi có xác nhận cho đúng lần deploy đó — xem `AGENTS.md`.

> Workers không có khái niệm "ngủ sau 15 phút" và không có giờ instance; đây là lý do addon rời Render.

**Render — đường lùi, không phải production:** blueprint `render.yaml` vẫn còn nguyên.
Gói free của Render sẽ ngủ sau ~15 phút không ai truy cập; lần mở đầu tiên mất 30–60 giây để thức dậy.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/henryhnguy/vietstream-nuvio-addon)

**Railway** (có giới hạn free hàng tháng):

[![Deploy on Railway](https://railway.com/button.svg)](https://railway.app/new/template?template=https://github.com/henryhnguy/vietstream-nuvio-addon)

**Fly.io / VPS (Docker):** repo có sẵn `fly.toml` — cài [flyctl](https://fly.io/docs/flyctl/), chạy `flyctl launch` rồi `flyctl deploy`. Hoặc VPS bất kỳ:

```bash
docker build -t vietstream-addon .
docker run -d -p 7001:7001 --name vietstream vietstream-addon
```

## ⚙️ Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `7001` | Cổng HTTP |
| `PROVIDERS` | (tất cả) | Chỉ bật các nguồn liệt kê, VD `kkphim,nguonc,phim4k` |
| `PROXY_PROVIDERS` | (rỗng) | Nguồn đi qua HLS proxy: danh sách tên nguồn (chọn tay — mọi nguồn đều được), `*` (chỉ các nguồn khai `proxy: true`), `none`. Mặc định không nguồn nào |
| `KKPHIM_API_URL` | `https://phimapi.com` | API KKphim |
| `NGUONC_API_URL` | `https://phim.nguonc.com/api` | API NguonC (tự fallback `nguonc.com/api`) |
| `PHIM4K_API_URL` | `https://vsmov.com/api` | API Phim4K/VSMOV |
| `OPHIM_API_URL` | `https://www.ophim.live` | API OPhim (đổi khi có domain clone mới) |
| `CHANXOP_API_URL` | `https://movie.chanxop.uk` | API Chanxop |
| `VNSTREAM_API_URL` | (API cobephim) | API VnStream |
| `VNSTREAM_SITE_URL` | `https://cobephim.biz` | Trang web VnStream |
| `CINEMETA_URL` | `https://v3-cinemeta.strem.io` | Cinemeta (tra IMDb → tên phim) |
| `TIMEOUT` / `TIMEOUT_STREAM` | `8000` / `9000` | Timeout request (ms) |
| `DEBUG` | — | Đặt `1` để log chi tiết catalog |

## 🔌 API của addon (cho dev)

| Endpoint | Mô tả |
|---|---|
| `GET /manifest.json` | Manifest Stremio/Nuvio |
| `GET /stream/movie/{tt…}.json` | Streams cho phim lẻ |
| `GET /stream/series/{tt…}:{season}:{episode}.json` | Streams cho tập phim bộ |
| `GET /stream/movie/kk_{slug}.json` | Stream trực tiếp theo ID nguồn (`kk_`, `op_`, `nc_`, `vn_`, `p4k_`, `cx_`) |
| `GET /catalog/{type}/{catalog}.json` | Catalog (VD `catalog/movie/kkphim-phim-le.json`) |
| `GET /catalog/{type}/{catalog}/genre=X&skip=20.json` | Lọc thể loại / phân trang |
| `GET /catalog/{type}/{catalog}/search=…json` | Tìm kiếm |
| `GET /meta/{type}/{prefix}_{slug}.json` | Chi tiết phim + danh sách tập |
| `GET /hls/manifest.m3u8?url=…&ref=…` | HLS proxy (m3u8) |
| `GET /hls/seg?url=…&ref=…` | HLS proxy (segment/key) |

## 🧩 Thêm nguồn mới

Mỗi nguồn là một file trong `src/providers/` kế thừa `BaseProvider`, cài 4 hàm:
`search(q)`, `listCatalog(kind, extra)`, `detail(slug)`, `streamsFromSlug(slug, type, season, episode)`.
Sau đó khai báo ở ba nơi: `src/config.js` (`PROVIDERS`), `src/manifest.js` (`CATALOG_DEFS`), và `src/routes.js` (`PROVIDER_MODULES` — mỗi mục gộp module và tên lớp, vì Workers không hỗ trợ `require` theo tên tính được). Cuối cùng chạy `npm run gen:plugin` nếu có đụng tới `nuvio-plugin/`, rồi `npm test`. Xem `kkphim.js` làm mẫu.

## 🩺 Xử lý sự cố

- **Không hiện stream cho phim nào** — kiểm tra máy có truy cập được `phimapi.com`, `phim.nguonc.com` không (DNS/vpn); xem log server.
- **Stream nguồn X hết hoạt động** — các nguồn Việt đổi domain rất thường xuyên; chỉ cần set biến môi trường API URL tương ứng, không phải sửa code.
- **Stream bị 403 khi phát** — bật proxy cho nguồn đó: `PROXY_PROVIDERS=nguonc,tennguon`.
- **Phim bộ nhiều mùa ra sai tập** — addon thử 3 ứng viên khớp tốt nhất theo mùa; một số nguồn đánh số tập liên tục nên có thể lệch, thử stream của nguồn khác.

## ⚠️ Lưu ý

Addon chỉ **tổng hợp và trỏ tới** các API công khai của bên thứ ba, không lưu trữ nội dung nào.
Dành cho mục đích cá nhân và học tập; người dùng tự chịu trách nhiệm khi sử dụng theo quy định địa phương.
