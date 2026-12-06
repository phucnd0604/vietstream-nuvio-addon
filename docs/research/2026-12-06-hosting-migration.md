# Nền tảng host miễn phí nào thay Render cho addon Node/Express có proxy HLS — findings

- Câu hỏi: với một addon Node/Express chạy thường trực 24/7, có proxy HLS chảy segment qua chính server, thì nền tảng host miễn phí nào thay Render free, trong bối cảnh domain đã do Cloudflare free quản lý?
- Quyết định mà nó phục vụ: chọn nền tảng đích cho spec "chuyển nhà khỏi Render" của repo này.
- Đường dẫn đã chọn: `docs/research/2026-12-06-hosting-migration.md` — repo chưa có quy ước `research/`/`notes/` nào (chỉ tồn tại `docs/agents/` do init tạo), nên dùng mặc định `docs/research/<YYYY-MM-DD>-<slug>.md` của skill.
- Cách đọc dấu: ✔ = tôi tự tải lại URL trong phiên này và đọc đúng đoạn được trích (2026-12-06); (agent) = do agent nghiên cứu context sạch đọc, trích dẫn kèm URL, tôi chưa mở lại tới đoạn đó.

## Nguồn đã đọc

- https://render.com/docs/free — mục "Spinning down on idle", "Free instance hours", "Local files lost on redeploy" ✔
- https://render.com/docs/outbound-bandwidth — mục "Monthly included bandwidth" ✔
- https://render.com/docs/compute-plans — bảng compute plan (agent)
- https://render.com/pricing — bảng "Services & Workers" (agent)
- https://developers.cloudflare.com/workers/platform/limits/ — mục duration, subrequest, request limit ✔
- https://developers.cloudflare.com/workers/platform/pricing/ — bảng Free/Standard (agent)
- https://developers.cloudflare.com/workers/runtime-apis/nodejs/ — mục supported Node.js APIs (agent)
- https://developers.cloudflare.com/workers/tutorials/deploy-an-express-app/ — mục 2 và 5 (agent)
- https://developers.cloudflare.com/workers/configuration/routing/custom-domains/ (agent)
- https://developers.cloudflare.com/fundamentals/reference/policies-compliances/delivering-videos-with-cloudflare/ — mục "Using Cloudflare's services" ✔
- https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/ (agent)
- https://developers.cloudflare.com/cloudflare-one/account-limits/ — mục Cloudflare Tunnel (agent)
- https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/ — mục large-file-and-streaming-traffic (agent)
- https://fly.io/pricing — mục Plans/New Free + Machines pricing (agent)
- https://railway.com/pricing (agent)
- https://www.koyeb.com/pricing (agent)
- https://cloud.google.com/run/quotas + https://cloud.google.com/free/docs/free-cloud-features#cloud-run (agent)
- https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm — mục compute, additional-services, idle-compute-instances (agent)
- https://vercel.com/docs/functions/limitations (agent)
- https://docs.netlify.com/functions/overview/ (agent)
- https://deno.com/deploy/pricing (agent)
- Trong repo: `render.yaml:5-6`, `.github/workflows/keep-alive.yml:1-2,11`, `README.md:78,97`, `fly.toml:11-12`, `src/hls-proxy.js:104-119`, `package.json:12,14`, `Dockerfile:1,5`
- Đo tại chỗ (2026-12-06): `.tmp/count-subrequests.cjs` — script tạm trong thư mục gitignored, đếm mỗi `fetch` upstream và mỗi hop redirect cho một request HTTP vào addon.

## Nguồn nói rõ

**Ràng buộc lấy từ repo (nguồn: chính repo)**

- Render blueprint đang khai báo `plan: free`, `region: singapore`. — `render.yaml:5-6`
- Workflow keep-alive chạy cron `*/15 * * * *` và comment ghi lý do: "Render cho web service ngủ sau ~15 phút không có request". — `.github/workflows/keep-alive.yml:1-2,11`
- README ghi: gói free của Render ngủ sau ~15 phút, lần mở đầu tiên mất 30–60 giây. — `README.md:78`
- `fly.toml` đặt `auto_stop_machines = "stop"` và `min_machines_running = 0`. — `fly.toml:11-12`
- `/hls/seg` lấy body upstream rồi `Readable.fromWeb(up.body).pipe(res)`, chuyển tiếp `content-range`/`accept-ranges`/`content-length`. — `src/hls-proxy.js:104-119`
- HLS proxy mặc định bật cho nguồn `nguonc` (`PROXY_PROVIDERS`) — đúng ở thời điểm khảo sát; sau thay đổi mặc định là danh sách rỗng (`src/config.js`). — `README.md:97` (bản cũ)
- Server là tiến trình Node thường trực: `npm start` → `node server.js`, engine `node>=18`. — `package.json:12,14`; `Dockerfile:1,5`

**Render free**

- Free web service bị spin-down khi 15 phút không nhận inbound traffic nào (tính cả HTTP request và WebSocket message trên kết nối đang mở). — https://render.com/docs/free#spinning-down-on-idle ✔
- Khi có request mới, service spin up lại và quá trình này "takes about one minute". — cùng mục ✔
- Mỗi workspace được **750 Free instance hours** mỗi tháng; service đã spin-down **không** tiêu hao số giờ này; dùng hết thì toàn bộ free web service bị suspend đến đầu tháng sau; reset về 750, không cộng dồn. — https://render.com/docs/free#free-instance-hours ✔
- Băng thông outbound included theo **workspace plan**: Hobby 5 GB, Pro 25 GB, Scale 1 TB; vượt mức bị tính **$0.15/GB** cho traffic ra internet công cộng. — https://render.com/docs/outbound-bandwidth#monthly-included-bandwidth ✔
- Compute gói free: **0.1 CPU / 512 MB RAM**. — https://render.com/docs/compute-plans (agent)
- Gói trả phí rẻ nhất `0.5c-512mb` (tên cũ "starter"): **7 USD/tháng**, dưới 1 CPU, 512 MB RAM. — https://render.com/pricing (agent)
- Free web service không gắn được persistent disk; filesystem ephemeral, mất dữ liệu mỗi lần redeploy/restart/spin-down. — https://render.com/docs/free#local-files-lost-on-redeploy (agent)

**Cloudflare Workers free**

- Gói Free: **100.000 request/ngày**, reset 00:00 UTC; vượt thì trả **Error 1027**. — https://developers.cloudflare.com/workers/platform/limits/ ✔
- Gói Free: **10 milliseconds CPU time mỗi invocation**. — https://developers.cloudflare.com/workers/platform/pricing/ ✔
- **Subrequests mỗi invocation**: Free 50, Paid 10.000. — https://developers.cloudflare.com/workers/platform/limits/ ✔
- "There is no hard limit on duration for HTTP-triggered Workers. As long as the client remains connected, the Worker can continue processing, making subrequests, and streaming a response body." — https://developers.cloudflare.com/workers/platform/limits/#duration ✔
- `nodejs_compat` bật mặc định với compatibility date từ 2026-08-04; nó cung cấp **tập con** API Node.js, một số API chỉ là shim ném lỗi khi gọi. — https://developers.cloudflare.com/workers/runtime-apis/nodejs/ (agent)
- Express chạy được trên Workers qua `import { httpServerHandler } from "cloudflare:node"` với `nodejs_compat`. — https://developers.cloudflare.com/workers/tutorials/deploy-an-express-app/ (agent)
- Custom domain trên Workers cần một zone Cloudflare đang active; Cloudflare tự tạo DNS record + certificate. — https://developers.cloudflare.com/workers/configuration/routing/custom-domains/ (agent)
- Chính sách video: "From the beginning, we prohibited streaming video content using our bandwidth." — https://developers.cloudflare.com/fundamentals/reference/policies-compliances/delivering-videos-with-cloudflare/ ✔
- Trên Free/Pro/Business, ứng dụng phục vụ video/large file mà không dùng sản phẩm trả phí thì Cloudflare có thể redirect nội dung hoặc can thiệp. — cùng trang, mục "Using Cloudflare's services" (agent)

**Cloudflare Tunnel**

- cloudflared mở kết nối **outbound-only** ra Cloudflare; **không cần mở port router**. — https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/ (agent)
- Giới hạn tài khoản: 1.000 tunnel, 50.000 route, 25 replica cloudflared/tunnel. — https://developers.cloudflare.com/cloudflare-one/account-limits/ (agent)
- Public hostname route trên Free/Pro/Business phải tuân service-specific terms (phục vụ video/large file phải dùng dịch vụ trả phí); **private network route thì không**. — https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/ (agent)

**Ứng viên miễn phí khác**

- Fly.io có gói **"New Free"**: 0 USD/tháng, **5 USD usage/tháng**, tối đa 3 Machines + 3 Sprites, **bắt buộc thẻ tín dụng**; vượt 5 USD thì chuyển Pay As You Go và vẫn chạy. — https://fly.io/pricing (agent)
- Fly.io giá máy: `shared-cpu-1x 256MB` **2,19 USD/tháng**; `shared-cpu-2x 512MB` **4,39 USD/tháng**; egress **0,04 USD/GB** ở Asia Pacific. — https://fly.io/pricing (agent)
- Railway có gói **Free**: 0 USD, **5 USD usage credit/tháng**, "services wake on request", ≤1 vCPU / 0,5 GB RAM mỗi service. — https://railway.com/pricing (agent)
- Koyeb có gói **Free**: 0,25 vCPU / 1 GB RAM / 1 GB storage, nhãn "Free 5h", "scale-to-zero in case of inactivity". — https://www.koyeb.com/pricing (agent)
- Cloud Run: timeout tối đa **60 phút/request**, 80 request đồng thời/instance; free tier **2 triệu request, 360.000 GB-giây, 180.000 vCPU-giây/tháng**. — https://cloud.google.com/run/quotas (agent)
- Oracle Always Free: A1 **1.500 OCPU-giờ + 9.000 GB-giờ/tháng** (≈2 OCPU/12 GB), 2 VM AMD micro, **200 GB** block volume, **10 TB** outbound/tháng. — https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm (agent)
- Oracle có thể reclaim instance Always Free nếu trong 7 ngày p95 CPU < 20%, network < 20%, memory < 20% (memory chỉ áp A1). — cùng trang, mục idle-compute-instances (agent)
- Vercel Hobby: max duration **300 giây, áp dụng cả streamed response**. — https://vercel.com/docs/functions/limitations (agent)
- Netlify function chạy trong "ephemeral runtime environment", không phải tiến trình thường trực. — https://docs.netlify.com/functions/overview/ (agent)
- Deno Deploy Free: **1 triệu request/tháng, 20 GiB egress, 5 custom domain, 10 giờ active CPU/tháng**. — https://deno.com/deploy/pricing (agent)

**Đo trên chính repo này (cache lạnh, không bật Xem20)**

- `GET /stream/movie/tt0133093.json` → **22 subrequest** (21 fetch + 1 hop redirect), 2,5 giây, trả 3 stream. — `.tmp/count-subrequests.cjs` chạy 2026-12-06
- `GET /stream/series/tt0944947:1:1.json` → **21 subrequest**, 2,7 giây, trả 4 stream. — cùng script
- `GET /catalog/movie/kkphim-phim-le.json` và `.../search=matrix.json` → **1 subrequest** mỗi cái. — cùng script
- **Sau khi gỡ Xem20, k20, tophim** (vòng sửa review, 2026-12-06): `GET /stream/movie/tt0133093.json` → **15 subrequest** (đếm cả hop redirect), trả 4 stream. — `test/subrequest-budget.test.js`, in ra con số mỗi lần chạy `npm test`
- **Độ trễ sau khi gỡ nguồn** (cùng ngày, `wrangler dev` local): `/stream/movie/tt0133093.json` → 7.422 ms lần đầu, 567 ms và 407 ms các lần sau; trả 4 stream. Prototype trước đó là 13,4 giây — con số đó không còn. — đo trực tiếp trên runtime Workers
- **Phân rã độ trễ theo nguồn** (cùng ngày, gọi tuần tự từng nguồn): phim4k 1.823 ms · chanxop 375 ms · nguonc 289 ms · vnstream 183 ms · kkphim 180 ms · ophim 138 ms; tổng tuần tự 2.988 ms. Vì `/stream` fan-out song song, trần thực tế là **nguồn chậm nhất (~1,8 s)**, không phải tổng. Kết luận: 7,4 s lần đầu là cold-start của runtime dev cộng nguồn chậm nhất, không phải chi phí kiến trúc; production đo được 2,1 s lần đầu và 0,5 s các lần sau. — `.tmp/latency-per-provider.cjs`
- Một request `/stream` fan-out ra toàn bộ 8 nguồn cộng 1 lần Cinemeta — đúng ở thời điểm đo; sau khi gỡ Xem20/k20/tophim còn 6 nguồn. — `src/routes.js:173-183` (bản cũ)
- Proxy HLS mặc định chỉ bật cho `nguonc` ở thời điểm khảo sát; mp4 đi thẳng; stream đã tự gắn `behaviorHints.proxyHeaders` để player mang Referer. — `src/config.js:126` (bản cũ), `src/routes.js:71-87`, `src/providers/base.js:122`
- Cache là `Map` trong RAM theo tiến trình. — `src/utils.js:127-145`
- cheerio chỉ xuất hiện ở nguồn Xem20 (tuỳ chọn, cần credential). — `src/providers/xem20.js:5,34,48,105`

**Prototype tương thích Workers (chạy `wrangler dev` local, không lên edge)**

- cheerio `load` + select chạy được, 5 ms cho HTML mẫu. — `.tmp/worker-proto/src/index.js` chạy 2026-12-06
- `tough-cookie` CookieJar set/get chạy được, 3 ms.
- `fetch-cookie` bọc global fetch chạy được, giữ cookie qua redirect 302.
- `Readable.fromWeb` chạy được — quan trọng vì `src/hls-proxy.js:119` dùng đúng API này.
- `Buffer.toString('base64url')` khứ hồi đúng — `src/hls-proxy.js:14-24`.
- `fetch` tới `phimapi.com` từ runtime Workers trả 200, 3.202 byte.
- Tổng 7 test, 6 pass, 1 fail (`tophim.top`) vì domain NXDOMAIN chứ không phải runtime.
- Trong lúc đo phát hiện `tophim.top` và `sc.k-20.xyz` **không có bản ghi A** ở cả 1.1.1.1 và 8.8.8.8 → hai nguồn trong repo đang chết ở tầng DNS, không liên quan host.

**Chạy trên edge Cloudflare (`wrangler dev --remote`, colo HKG, 2026-12-06)**

- Bundle: **1.168 KiB upload / 291,86 KiB gzip** (cheerio + tough-cookie + fetch-cookie + Express-free entry) — dưới trần Worker size 64 MiB rất xa.
- Từ edge, gọi thẳng các host mà addon dùng: `phimapi.com` 200 (3.267 byte, 11 ms), `vsmov.com` 200 (1.532 byte), `v3-cinemeta.strem.io` 200 (2.623 byte), `phim.nguonc.com` 200 (8.578 byte) — **trùng byte-for-byte với kết quả gọi từ máy nhà**.
- `www.ophim.live/v1/api/tim-kiem` trả 404 **cả từ edge lẫn từ máy** → sai đường dẫn API, không phải chặn.
- `sc.k-20.xyz` và `tophim.top` trả 530 từ edge (Cloudflare origin error) — khớp với việc hai domain đã NXDOMAIN.
- **Express nguyên khối chạy được** sau 3 bản vá, bằng `cloudflare:node` + `httpServerHandler`: bundle 3,0 MB; `GET /manifest.json` → 200, 22 catalog; `GET /stream/movie/tt0133093.json` → 200, 2 stream, 13,4 giây (Node cùng máy: 2,5 giây). — `.tmp/worker-proto`, chạy local 2026-12-06
- Ba chỗ phải vá, đều quan sát được chứ không phải suy đoán: **(1)** `iconv-lite` (do `body-parser` kéo vào) ném `require_streams is not a function` ngay lúc nạp → phải stub; **(2)** `depd` gọi `require("path")` động → phải inject `createRequire`; **(3)** `src/routes.js:28` dùng `require(\`./providers/\${id}\`)` động và `src/routes.js:124-139` đọc `nuvio-plugin/manifest.json` bằng `fs` + `__dirname` → phải đổi sang bảng static và JSON import.
- Bản chạy được là bản **copy đã vá trong `.tmp`**, không phải code sản phẩm; chưa thử bản vá này trên edge, chỉ chạy local.
- Một lần duy nhất `phim.nguonc.com` trả **429** (162 byte) từ edge trong khi máy nhà cùng lúc trả 200; gọi lại hai vòng ngay sau đó thì edge trả **200, đúng 8.578 byte**. Ghi lại cả hai chiều: có rate limiting nhưng **không có bằng chứng chặn IP Cloudflare**.

## Suy ra từ nguồn (không phải nguồn nói thẳng)

- **Render free không làm nổi origin HLS 24/7.** Bước 1: trần băng thông của workspace Hobby là 5 GB/tháng (outbound-bandwidth ✔). Bước 2: 5 GB = 40 Gbit; ở 3 Mbps thì 40 Gbit ÷ 3 Mbps ≈ 13.333 giây ≈ 3,7 giờ xem, ở 1,5 Mbps ≈ 7,4 giờ. Bước 3: `/hls/seg` đẩy toàn bộ segment qua server (`src/hls-proxy.js:119`), nên mỗi giờ xem đều tính vào 5 GB đó.
- **750 giờ/tháng gần như bị một service always-on ăn hết.** Một tháng 30–31 ngày là 720–744 giờ; để không cold start thì service phải chạy liên tục, tức đã dùng 96–99% quota (free#free-instance-hours ✔). Service ngủ thì không tiêu giờ, nhưng đó chính là trạng thái gây trải nghiệm kém.
- **Cron keep-alive hiện tại không cứu được gì ngoài việc chống ngủ.** Nó chỉ tạo inbound request 15 phút/lần (`.github/workflows/keep-alive.yml:11`); không làm tăng 5 GB và không làm tăng 750 giờ — ngược lại, giữ service luôn thức còn đẩy mức tiêu thụ giờ lên sát 744 giờ.
- **Nếu host chỉ chở JSON thì chính sách video không bị chạm tới.** Video chảy trực tiếp từ CDN nguồn về player khi nguồn không nằm trong `PROXY_PROVIDERS` (`src/routes.js:82`); Cloudflare chỉ bị ràng buộc ở phần băng thông nó mang, nên tắt proxy là điều kiện đủ để Workers không vi phạm chính sách.
- **Trần 50 subrequest của Workers còn dư địa ~3,3 lần sau khi gỡ nguồn** (15/50 đo lại), **và ~2,3 lần trước khi gỡ** (22/50). Ca nặng nhất trước khi gỡ là 22; bật Xem20 thêm vài lần gọi login/parse nên vẫn dưới 50, nhưng đó là suy luận từ số đo hiện tại, chưa đo được khi có credential.
- **Cache RAM mất tác dụng trên Workers, nên 22 là con số lạnh — tức con số thật của mỗi lần gọi.** Nếu giữ cache thì phải chuyển sang KV; nếu không, mỗi request `/stream` đều tốn ~21 fetch và ~2,5 giây.
- **Workers bị loại bởi chính sách, không phải bởi kỹ thuật — khi proxy còn bật.** Express chạy được (tutorial agent) và HTTP-triggered Worker không có wall-time limit (✔), nhưng chính sách nói rõ đã cấm phục vụ video qua băng thông Cloudflare (✔), và route public hostname trên gói Free cũng dính (agent). Thêm nữa trần 100.000 request/ngày (✔) với mỗi segment là một request: phim 2 giờ, segment 6 giây ≈ 1.200 segment/lần xem.
- **Rủi ro CPU của Workers nằm ở phần parse, không ở phần stream.** 10 ms CPU/invocation (✔) chỉ tính CPU, không tính thời gian chờ mạng (agent); proxy segment gần như chỉ I/O, nên nút thắt thật là chính sách video và bundle (64 MiB Worker size — agent).
- **Tunnel không phải là host.** Nó chỉ là đường nối outbound-only (agent), vẫn cần một máy chạy cloudflared 24/7; ghép với máy Always Free thì nên để DNS-only thay vì proxy để tránh chính sách video, vì chính sách chỉ áp cho traffic đi qua mạng Cloudflare.
- **Fly.io Free là credit chứ không phải trần cứng.** 512 MB always-on giá 4,39 USD nằm trong 5 USD credit, còn ~0,61 USD ≈ 15 GB egress ở 0,04 USD/GB APAC; bản 256 MB còn ~2,81 USD ≈ 70 GB. Muốn hết cold start phải sửa `fly.toml:11-12` (`min_machines_running = 1`) — hiện repo đang để 0.
- **Oracle là ứng viên duy nhất đủ băng thông cho video.** 10 TB so với 5 GB của Render là 2.000 lần và so với 20 GiB của Deno là 500 lần; cái giá phải trả là chính sách reclaim instance idle (agent) — rủi ro vận hành chứ không phải rủi ro pháp lý.
- **Cloud Run không giữ được 24/7 trong free tier.** 180.000 vCPU-giây = 50 vCPU-giờ/tháng, trong khi 24/7 là 730 giờ; muốn nằm trong hạn mức thì phải scale-to-zero và chấp nhận cold start, đổi lại timeout 60 phút/request đủ cho một phim dài (agent).
- **Domain Cloudflare hiện có dùng được với mọi phương án trên.** Chỉ cần một bản ghi A/CNAME trỏ tới IP host; nếu để DNS-only thì traffic không đi qua proxy Cloudflare nên không vướng chính sách video — suy từ phạm vi chính sách chỉ áp cho traffic qua mạng Cloudflare (✔ cho câu cấm video).
- **Vercel/Netlify không thay được:** Vercel cắt ở 300 giây kể cả streamed response (agent) trong khi một luồng HLS dài hơn thế; Netlify chỉ có ephemeral runtime (agent).

## Chưa tìm được nguồn

- **Chặn theo IP Cloudflare ở diện rộng thì chưa kết luận được** — đã thử 4 host thật từ colo HKG, mọi host sống đều trả 200 byte-identical với máy nhà, nhưng đó là một colo, một thời điểm, bốn host; một lần 429 thoáng qua cho thấy rate limiting có tồn tại. Cách lấy: chạy probe từ nhiều colo và trong nhiều ngày, hoặc theo dõi tỉ lệ lỗi sau khi deploy thật.
- **Koyeb "Free 5h" nghĩa là gì** (5 giờ/ngày, 5 giờ/tháng, hay 5 giờ runtime?) — trang pricing chỉ hiện nhãn, docs FAQ trả về rỗng. Thiếu: định nghĩa.
- **Hạn mức egress miễn phí của Cloud Run** — bản tiếng Anh render bằng JS, bản `?hl=es` chỉ đọc được phần request/CPU. Thiếu: số GB free/tháng và phạm vi vùng.
- **Con số timeout chính xác của Netlify Functions** — docs overview/configuration không nêu số giây ở phần đọc được.
- **Hugging Face Spaces free có sleep không, sau bao lâu** — docs Spaces render client-side, chỉ trả về ~476 ký tự.
- **Oracle Always Free có phí ẩn hoặc bị hết capacity theo region không** — trang Always Free chỉ nêu quyền lợi và chính sách reclaim.
- **Cloudflare Tunnel có câu "miễn phí" tường minh không** — trang overview, account limits, FAQ đều không nói giá; chỉ suy ra từ việc FAQ nói "On Free, Pro, and Business plans".
- **Railway Free có bền lâu hay chỉ là trial** — trang pricing chỉ nêu 5 USD credit; điều khoản dài hạn chưa đọc.
- **Số subrequest khi bật Xem20** — chưa đo vì repo không có credential; muốn đo thì cần một tài khoản Xem20 test.
- **Render compute 0.1 CPU / 512 MB và giá 7 USD** — do agent đọc; tôi chưa tự mở lại hai trang `compute-plans` và `pricing`. Cách lấy: mở đúng hai URL đó và đọc bảng.
