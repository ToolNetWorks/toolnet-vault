# Release V1.0.0 — ToolNet Vault

Ngày phát hành: 2026-11-30 · Branch `main` · Production `https://vault.toolnet.tech`

## 1. Phạm vi release

Đây là bản phát hành đầu tiên được đánh dấu **V1.0.0**: hoàn tất Giai đoạn 10.10
(Security Audit, Production Testing & Release) sau các giai đoạn 10.1–10.9.

- Kiểm tra toàn bộ source, threat model, crypto/session/Quick Unlock, auth/hạ tầng,
  schema/data integrity, module/PWA.
- Sửa 7 điểm phát hiện (xem [`security-audit.md`](./security-audit.md)).
- Bổ sung 15 unit tests mới và regression assertions; không test nào bị tắt.
- Kiểm tra production **read-only** (DNS/TLS/redirect/origin). Không ghi dữ liệu production.
- `package.json` và `package-lock.json`: `1.0.0`.

## 2. Chức năng có trong bản phát hành

TOTP authenticator (offline), Password, API Key, VPS/SSH, Environment, Secure Notes,
Recovery Codes, Custom Items, Password Generator, Dashboard, Global Search, Security
Health, Universal Import & Export, encrypted backup/restore, Master Password rotation,
Quick Unlock (WebAuthn PRF), PWA offline TOTP, Cloudflare Zero Trust Access.

## 3. Kết quả kiểm thử (thực tế đã chạy)

| Lệnh | Kết quả |
| --- | --- |
| `npm test` | **296/296 PASS** (280 trước 10.10 + 16 mới) |
| `npx tsc --noEmit` | PASS |
| `npx eslint src tests scripts` | PASS, 0 warning/error |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm run build` | PASS (Turbopack + PWA build) |
| `npm run security:smoke` | PASS (isolated HTTPS smoke + import/export synthetic smoke) |
| GitHub Actions | Xem trạng thái thực tế tại phần 5 |
| Vercel deployment | Xem commit status GitHub |

## 4. Kiểm tra production read-only

| Hạng mục | Kết quả |
| --- | --- |
| DNS | Cloudflare A/AAAA, NS Cloudflare |
| TLS edge | SAN `toolnet.tech` + `*.toolnet.tech`, hạn 2027-02-11, issuer Google Trust Services WE1 |
| HTTP | 301 → HTTPS |
| Access | 302 → Cloudflare Access; `www-authenticate`, cache `no-store` |
| Vercel origin | 403 Access denied cho `/` và `/api/vault`; kèm HSTS/nosniff/DENY/no-referrer/noindex |
| Schema V2 Write | production giữ `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=false` |

Không có Cloudflare API token hoặc Turso read token nên **không xác minh** policy Access
chi tiết hay nội dung database. Không coi redirect 302 là bằng chứng origin/dữ liệu an toàn.

## 5. Trạng thái deploy

- Commit và tag: xem phần báo cáo cuối cùng / Git log (`v1.0.0`).
- GitHub Actions: `main` push + tag; các job test/lint/typecheck/build, dependency audit,
  isolated HTTPS smoke.
- Vercel: commit status `success` (đối chiếu qua GitHub status API).
- Không thay đổi Cloudflare Access, DNS, SSL, database hay biến môi trường production.

## 6. Giới hạn đã biết

- Quick Unlock revoke là **local-only**; không có remote device revocation.
- Offline snapshot có thể cũ hơn Vault đang mở (UI cảnh báo theo revision).
- Backup merge bỏ qua thay đổi metadata-only khi identity và secret giữ nguyên.
- Không có independent third-party security audit; không tuyên bố an toàn tuyệt đối.
- Master Password bị mất không thể khôi phục; luôn giữ backup mã hóa độc lập.

Xem chi tiết: [`threat-model.md`](./threat-model.md),
[`security-audit.md`](./security-audit.md), [`import-security.md`](./import-security.md),
[`export-security.md`](./export-security.md).
