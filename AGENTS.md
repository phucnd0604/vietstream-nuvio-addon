## Agent skills

### SDD pipeline

Repo này chạy quy trình SDD qua bộ `pnd-sdd`. Đọc `docs/agents/config.md`
trước khi làm bất cứ việc gì, rồi dùng router `pnd-sdd` để biết pha hiện
tại. Skill pha chỉ chạy khi người dùng gõ lệnh.

## Deploy production

Production của addon là Cloudflare Worker `vietstream-addon` tại
`https://nuvio-vietstream.chanxop.uk`.

- Chỉ deploy production từ nhánh `main`. Đang ở `feat/*`, `fix/*` hay bất kỳ
  nhánh nào khác thì không deploy — chỉ build và chạy `wrangler dev` ở máy.
- Chỉ deploy khi người dùng xác nhận rõ ràng cho đúng lần deploy đó.
  "Chạy tiếp quy trình", "ok" cho một việc khác, hay một lần deploy trước đó
  không phải xác nhận.
- Trước khi deploy: `npm test` xanh trên đúng commit sẽ deploy, và `git status`
  sạch. Deploy xong phải gọi lại domain thật và ghi mã HTTP vào bằng chứng.
