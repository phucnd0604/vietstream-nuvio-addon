# SDD config — vietstream-nuvio-addon

## Biến

| Key | Value |
|---|---|
| `tracker` | `github` |
| `tracker_ref` | `phucnd0604/vietstream-nuvio-addon` |
| `default_branch` | `main` |
| `branch_pattern` | `feat/<slug>`, `fix/<slug>` |
| `labels` | `pnd-sdd:spec`, `pnd-sdd:ticket`, `pnd-sdd:approved`, `pnd-sdd:blocked`, `pnd-sdd:ready` |
| `test_commands` | `npm test` |
| `artifact_language` | `vi` |
| `spec_dir` |  |
| `ticket_dir` |  |
| `plan_dir` | `.pnd-sdd/plans` |

## Nơi lưu artifact

- Spec: một GitHub Issue mang label pnd-sdd:spec. Không bao giờ chép vào docs/features/.
- Duyệt: thêm label pnd-sdd:approved và comment 'approved by <user>'.
- Ticket: Issue mang label pnd-sdd:ticket; body mang 'spec: #<n>' và 'blocked_by: #<n>, #<n>'.
- Blocker còn mở khi issue của nó chưa closed.
- Tạo: gh issue create --repo phucnd0604/vietstream-nuvio-addon --label pnd-sdd:ticket --title '<id>: <title>' --body-file -
- Đóng: gh issue close <n> --comment '<evidence>'
