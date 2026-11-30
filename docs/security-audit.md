# Security Audit & Production Verification — V1.0.0

- Ngày: 2026-11-30
- Commit tham chiếu: `78bf8630d7a7e8b2017c1401ee8f62b2e13158d0`
- Phạm vi: `src/`, `public/`, `scripts/`, `tests/`, `docs/`, `.github/workflows/`,
  `next.config.ts`, `package.json`, `package-lock.json`, `.env.example`.
- Phương pháp: rà soát source tĩnh bởi 4 luồng độc lập (crypto/session, auth/hạ tầng,
  schema/data integrity, module/PWA), kiểm thử bổ sung bằng dữ liệu giả lập, kiểm tra
  production **read-only**. Không dùng credential thật, không ghi production.

> Đây là audit nội bộ, không phải chứng nhận bảo mật độc lập. Không tuyên bố hệ thống an toàn tuyệt đối.

## 1. Kết luận

Không phát hiện lỗ hổng critical/high cho phép đọc hoặc ghi Vault trái phép.
JWT, CSP, revision CAS, crypto và migration V1/V2 được triển khai đúng nguyên tắc
fail-closed. Có 8 điểm cần xử lý (ban đầu 1 high về validation, sau khi đối chiếu test
tương thích legacy được xếp lại medium và chuyển kiểm soát sang ranh giới restore;
5 medium và 2 low) — đã sửa hoặc ghi rõ giới hạn. Không có critical/high còn mở.

## 2. Phát hiện đã sửa

| # | Mức | Vấn đề | Fix | Kiểm chứng |
| --- | --- | --- | --- | --- |
| A1 | Medium (giảm từ High) | `validateMetadata()` không kiểm tra `id` cho 5/8 loại → item restore từ backup có thể không thể update/delete. **Không siết validate chung** vì legacy item không có id vẫn phải đọc được (test `ssh-manager` hiện hữu) | Thêm `assertRestorableItems()` tại ranh giới restore (`backup/merge.ts`), chặn item thiếu/id vượt 100 byte trước khi ghi; import normalization luôn sinh ID 16 byte | `tests/security-audit.test.ts` — legacy vẫn validate được, restore bị chặn, import sinh ID hợp lệ và ánh xạ link |
| A2 | Medium | Master Password còn trong state khi đăng ký Quick Unlock thất bại (huỷ Face ID, thiết bị không hỗ trợ PRF) | Clear `setQuickPassword("")` trong `catch` | Static regression test |
| A3 | Medium | Password reauth cho plaintext export không bị xoá khi xác thực thất bại | Clear `setPassword("")` trong `catch` | Static regression test |
| A4 | Medium | `canUse()` (có tác dụng phụ `lock()`/`setState`) bị gọi trong render của Import Workspace và Wizard | Đổi sang đọc `vault.mode !== "open"` | Static + build |
| A5 | Medium | Khoá ở một tab không lan sang tab khác cùng origin | Thêm `src/core/security/vault-lock-bus.ts` (BroadcastChannel + storage sentinel, không chứa dữ liệu), `broadcastVaultLock()` trong `lock()`, subscribe trong hook | Static regression test |
| A6 | Medium | Đổi Master Password xoá offline snapshot **trước khi** ghi envelope mới → mất bản offline nếu network/409 | Đổi thứ tự: `storage.save()` thành công rồi mới `deleteOfflineSnapshot()` | Static regression test |
| A7 | Medium | Chế độ CSV `spreadsheetSafe` chỉ tồn tại trong util/test, không dùng được từ UI | Thêm checkbox có giải thích rõ "dữ liệu không còn giống bản gốc" trong `ExportConfirmation` | Static regression test |
| A8 | Low | `CopyButton` ENV filename có unhandled promise rejection; copy OTP/secret không kiểm tra session sau `await clipboard.writeText` | Try/catch + `canUse()` sau await | Source review |

## 3. Đã xác minh đúng (không thay đổi)

- **AES-256-GCM**: key 256-bit không extractable, IV 12 byte ngẫu nhiên mỗi lần seal,
  tag 128-bit, AAD `toolnet-vault:v1`, envelope strict (`version: 1`), base64 strict,
  từ chối payload vượt 4 MiB. Test mới: sửa IV, ciphertext, salt, KDF params, sai key,
  sai password, thiếu/thêm field, version lạ — tất cả fail-closed.
- **Argon2id**: `m=65536, t=3, p=1, dkLen=32`, salt 16 byte CSPRNG, password ≥12 code
  point/≤1024 byte UTF-8, Unicode OK, zeroing buffer khả thi. Không git payload KDF do
  attacker điều khiển. Không hạ độ mạnh KDF.
- **Master Password**: không có path tới fetch body/URL/console/localStorage/IndexedDB;
  unlock sai trả lỗi chung, không reset Vault.
- **Quick Unlock / WebAuthn PRF**: secure context, RP ID từ hostname, challenge 32 byte
  ngẫu nhiên, `userVerification: "required"`, platform authenticator, PRF output → HKDF-SHA256
  → AES-GCM wrap 256-bit, AAD gắn `credentialId` + `kdfSalt`, salt binding, zeroing output.
  Không dùng biometric hay assertion thường làm encryption key. Không fallback yếu hơn.
- **Cloudflare Access / JWT**: RS256-only qua JWKS, verify issuer/audience/exp/nbf/sub/email,
  email lấy từ JWT (không tin header client), JWKS lỗi → fail-closed 401/403.
- **Proxy / origin**: host allowlist theo `APP_URL`, denial mặc định cho `vercel.app` và
  preview, CSP nonce 128-bit mỗi request, xoá nonce/CSP do client gửi.
- **CSRF**: Origin + Host + `sec-fetch-site` + content-type + body size + schema strict +
  revision CAS trên PUT. Protocol header **không** thay authentication.
- **Schema/limits/migration**: 8 loại validate, duplicate ID/unknown type/unsupported version
  bị từ chối; 1.000 item / 2 MiB / 256 KiB enforced mọi path; V1↔V2 downgrade fail-closed;
  không ghi V2-only item vào Vault lưu V1.
- **Backup/merge**: envelope exact keys, never overwrite, conflict skipped, liên kết được
  xử lý trong subset export; restore không tự động ghi đè.
- **Authenticator**: RFC 6238 vectors SHA-1, hỗ trợ SHA-256/512, 6/8 digits, Base32,
  otpauth/migration URI, HOTP bị từ chối, duplicate detection, QR cleanup. Migration V1→V2
  giữ nguyên id/secret/issuer/account/algorithm/digits/period/category/favorite/timestamps,
  OTP tại cùng timestamp bằng nhau.
- **PWA/offline**: SW version theo hash, 4 asset được phép, offline UI chỉ TOTP, không cache
  import/export/plaintext, snapshot là encrypted envelope, CSP offline `connect-src 'none'`.

## 4. Kiểm tra production (read-only)

| Hạng mục | Kết quả quan sát được |
| --- | --- |
| DNS | `vault.toolnet.tech` → Cloudflare (A: 172.67.218.46, 104.21.24.102; AAAA tương ứng); NS = `tessa/randy.ns.cloudflare.com` |
| TLS edge | Subject `CN=toolnet.tech`, SAN `toolnet.tech` + `*.toolnet.tech`, issuer Google Trust Services WE1, hạn đến **2027-02-11** (~73 ngày) |
| HTTP → HTTPS | `301` tới `https://vault.toolnet.tech/` |
| Cloudflare Access | `302` tới team domain `divine-wood-07a1.cloudflareaccess.com`; `www-authenticate` resource metadata; `cache-control: no-store`; cookie `CF_AppSession` Secure/HttpOnly |
| Vercel origin | `toolnet-vault.vercel.app/` và `/api/vault` → **403 Access denied**, kèm `strict-transport-security`, `x-frame-options: DENY`, `referrer-policy: no-referrer`, `x-robots-tag`, `cache-control: no-store` |
| Header app | `nosniff`, `DENY`, `no-referrer`, `Permissions-Policy: camera=(self)`, `X-Robots-Tag`, HSTS 1 năm; SW có CSP riêng |
| Schema V2 Write | `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=false`; production giữ nguyên |

**Không xác minh được (thiếu quyền/token, không truy cập production dữ liệu):**
- Cấu hình chi tiết Access Application/AUD/Allow Policy/MFA/session duration trên Cloudflare dashboard
  (không có Cloudflare API token; chỉ quan sát được hành vi redirect công khai).
- Nội dung Turso production (không có read token riêng). Không dump ciphertext, không đọc record.
- Origin TLS phía Vercel bên trong Cloudflare (chỉ thấy edge cert). Không đổi SSL mode, DNS hay Access.

Không coi HTTP 302 qua Cloudflare Access là bằng chứng dữ liệu hoặc origin an toàn.

## 5. Rủi ro còn lại / ngoài phạm vi

- **Quick Unlock "revoke" chỉ xoá bản ghi local** trong browser profile hiện tại; không phải
  remote revocation. WebAuthn credential vẫn tồn tại trên authenticator (có thể iCloud-sync).
  Đổi Master Password làm stale wrapped key vô hiệu qua salt check. Không tuyên bố thu hồi từ xa.
- **Offline snapshot có thể cũ** sau commit/restore/migration (UI đã cảnh báo theo revision).
  Không tự xoá snapshot vì sẽ làm mất khả năng tạo OTP ngoài tuyến.
- **Backup merge bỏ qua thay đổi metadata-only** (note/favorite/category...) khi cùng identity
  và cùng secret — hành vi có chủ đích, đã test; cần dùng export/import hoặc xác nhận riêng
  nếu muốn cập nhật metadata.
- Không có independent third-party audit; master password yếu, thiết bị đang mở khoá bị chiếm,
  extension độc hại, host/IdP bị xâm phạm nằm ngoài khả năng phòng vệ của webapp.
- `style-src 'unsafe-inline'` vẫn cần cho inline style của React; không có `unsafe-eval` hay script inline không nonce.

## 6. Kết quả kiểm thử

Xem bảng tổng hợp trong [release-v1.0.0.md](./release-v1.0.0.md). Mọi lỗi phát hiện trong
audit đều có regression test hoặc static assertion; không test nào bị bỏ qua/tắt.
