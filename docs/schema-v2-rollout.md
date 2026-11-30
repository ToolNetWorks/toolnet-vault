# Schema V2 Rollout — Production (Giai đoạn 10.11)

Ngày: 2026-11-30 · Commit mã nguồn: `cddd63435b3f7ed7d901ff2634d03e1bbd55a10c`
Release: `v1.0.0` (`f4b0853a0d60fdcf76783a14b2f1a14a5a608cf4`)

> Chủ dự án xác nhận dữ liệu production hiện tại chỉ là dữ liệu thử nghiệm
> (1 bản ghi, revision 1) và cho phép bỏ qua điều kiện backup production cho đợt này.
> Không có dữ liệu thật nào bị xoá, reset hoặc ghi đè.

## 1. Preflight

| Hạng mục | Kết quả |
| --- | --- |
| GitHub HEAD / branch / working tree | `cddd634`, `main`, sạch trước khi triển khai |
| Tag / Release | `v1.0.0` tồn tại, release public |
| Actions | `success` cho `f4b0853` và `cddd634` |
| Vercel project | `toolnet/toolnet-vault`, alias `vault.toolnet.tech`, auto-deploy từ GitHub |
| Deployment trước rollout | `dpl_nZZqSr113xwcfoTa5yWmioyvYc3p` (khớp commit status của `f4b0853`) |
| Environment variables | 11 biến, **Production-only**; `APP_NAME`, `APP_URL`, Cloudflare x3 + account, Turso URL/token, `ADMIN_EMAIL`, `VAULT_AUTO_LOCK_SECONDS`, `VAULT_UI_PREVIEW` |
| Preview / Development | Không có production secret được cấu hình cho Preview/Development |
| Cloudflare Access policy | **Chưa xác minh** (không có Cloudflare API token); chỉ quan sát được redirect công khai và hành vi từ chối origin |
| DNS/TLS | Cloudflare proxy; SAN `toolnet.tech`/`*.toolnet.tech`, hạn 2027-02-11; HTTP 301 → HTTPS |
| Origin | `vault.toolnet.tech` và `/api/vault` → 302 qua Access; `toolnet-vault.vercel.app/api/vault` → 403 |
| Turso read-only | 1 bản ghi `primary`, revision 1, `envelope_bytes=246`, `updated_at` không đổi; schema có `CHECK` revision và length envelope; CAS dùng `UPDATE ... WHERE revision = ?` |

Không giải mã production data, không in token/ciphertext, không dump database.

## 2. Stage A — Server write protection

- Thêm `VAULT_MIN_WRITE_PROTOCOL=2` (**Production**, Secret).
- Redeploy: `toolnet-vault-f23fb6t3b-toolnet.vercel.app` → Ready.
- Kiểm tra trong isolated HTTPS harness (`npm run security:smoke`):
  - client gửi header `2` → `200`, revision tăng đúng;
  - stale revision → `409`;
  - client protocol `1`, protocol `garbage`, và **thiếu header** → `426`;
  - JWT vẫn được yêu cầu trước khi xét protocol; CSRF cross-origin vẫn `403`.
- Kiểm tra production (read-only): custom domain 302 qua Access, API 302, direct Vercel origin 403.
- `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE` vẫn giữ `false` trong suốt Stage A; không migration tự động.

## 3. Stage B — Build-time V2 write flag

- Thêm `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=true` (**Production**, Config — biến build-time).
- Redeploy: `toolnet-vault-20x9n764u-toolnet.vercel.app` → Ready.
- Xác minh qua bản build isolated dùng cùng cờ: browser smoke tạo/sửa/xoá đủ 8 loại item
  (`totp`, `password`, `api_key`, `ssh`, `environment`, `secure_note`, `recovery_codes`, `custom`),
  backup/restore V1/V2, migration và Quick Unlock — tất cả PASS.
- Sau rollout, kiểm tra DB read-only lại: vẫn 1 bản ghi, revision 1, kích thước envelope và
  `updated_at` không đổi → **không có ghi dữ liệu nào từ phía server**.

## 4. Kiểm thử

| Lệnh | Kết quả |
| --- | --- |
| `npm test` | **301/301 PASS** (296 + 5 test rollout: V1→V2 đa algorithm/digits/period/Unicode, OTP trước/sau bằng nhau, idempotent/downgrade, chặn ghi V1, protocol fail-closed) |
| `npx tsc --noEmit` | PASS |
| `npx eslint src tests scripts` | PASS |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm run build` | PASS |
| `npm run security:smoke` | PASS (có thêm kiểm tra 426 cho Stage A) |

## 5. Trạng thái migration & dữ liệu

- Migration V2 **không tự động chạy** trên production. Người dùng phải mở Vault và chủ động
  dùng tính năng nâng cấp Schema V2 trong ứng dụng.
- Không đổi Master Password, salt, AES key, TOTP secret, Quick Unlock hay Cloudflare Access.
- Không xoá/reset Vault hay database; revision production vẫn là 1.
- Với Vault lưu V1, ghi V1 vẫn tiếp tục cho đến khi người dùng migration; với Vault đã V2,
  `downgradeToV1` fail-closed và client cũ bị chặn bởi protocol minimum.

## 6. Rollback

1. Gỡ biến: `vercel env rm VAULT_MIN_WRITE_PROTOCOL production` và/hoặc
   `vercel env rm NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE production`, rồi redeploy Production.
2. Có thể deploy lại commit trước đó **mà không đụng vào database**.
3. Không khôi phục database production bằng backup cũ trực tiếp. Sau khi đã có dữ liệu V2,
   chỉ rollback sau khi xuất backup V2 mã hóa và kiểm tra khôi phục trong môi trường cách ly.

## 7. Hạn chế

- Không xác minh được chi tiết Access Application/AUD/policy/MFA/session duration do thiếu
  Cloudflare API token; không suy diễn từ HTTP 302.
- Không đọc được giá trị các biến Secret qua Vercel CLI (`Hidden`); chỉ xác minh tên/phạm vi
  và hành vi host/redirect của production.
- Không có bằng chứng production đã chạy migration V2; điều kiện đó nằm ở thao tác của người dùng.
- Không tuyên bố hệ thống an toàn tuyệt đối.
