# Threat Model — ToolNet Vault (release V1.0.0)

Tài liệu mô tả ranh giới tin cậy, kẻ tấn công thực tế, khả năng phòng vệ của webapp
và những rủi ro **nằm ngoài phạm vi kiểm soát** của ứng dụng. Đây không phải chứng nhận
an toàn tuyệt đối.

## 1. Tài sản cần bảo vệ

| Tài sản | Vị trí | Ghi chú |
| --- | --- | --- |
| Master Password | Chỉ trong bộ nhớ trong lúc derive key; **không** lưu/gửi | Không thể khôi phục nếu mất |
| Vault encryption key | `CryptoKey` không extractable trong session JS | Mất khi khóa/reload |
| VaultData (8 loại item) | Chỉ tồn tại dạng plaintext trong bộ nhớ session | Mã hóa trước khi rời client |
| Encrypted envelope | Turso `encrypted_vaults`, backup `.vault`, offline snapshot | Server chỉ thấy ciphertext |
| Cloudflare Access JWT | Cookie do Cloudflare cấp | App xác minh lại chữ ký |
| Wrapped key Quick Unlock | Browser storage thiết bị | Local-only |
| TOTP secret | Nằm trong encrypted envelope | Không đổi khi migration V1→V2 |

## 2. Ranh giới tin cậy

```
[User device / browser]
  JS session (plaintext)  |  WebCrypto  |  IndexedDB (encrypted snapshot)
        |                                        ^
        | HTTPS + Cloudflare Access JWT            | service worker (encrypted assets)
        v                                        |
[Cloudflare edge] -- Access policy / MFA / TLS termination
        |
        v
[Vercel origin] -- proxy.ts: host allowlist + JWT verify + nonce CSP
        |
        v
[Turso] -- encrypted_vaults(envelope, revision, updated_at)
```

- **Không tin tưởng**: client-supplied email header, origin/host bất kỳ, nội dung file import,
  dữ liệu backup, JWT hết hạn/sai audience, client cũ, service worker cũ.
- **Tin tưởng có điều kiện**: Cloudflare Access JWKS (qua HTTPS), khóa phiên đã mở khóa
  trong cùng generation, revision trả về từ compare-and-swap.

## 3. Phân tích kẻ tấn công / kịch bản

| # | Kịch bản | Phòng vệ hiện có | Rủi ro còn lại |
| --- | --- | --- | --- |
| 1 | Lấy được database Turso | Chỉ ciphertext AES-256-GCM; không có master password hay key; revision là metadata vận hành | Brute-force offline trên backup nếu master password yếu; metadata `revision`/`updated_at` cho biết hoạt động |
| 2 | Lấy được encrypted backup `.vault` | Cùng envelope; KDF Argon2id; AAD `toolnet-vault:v1` | Như trên; người dùng phải giữ backup an toàn |
| 3 | Có cookie Cloudflare Access | App vẫn verify JWT (signature, alg, iss, aud, exp); proxy chặn host lạ; API kiểm tra auth | Cookie hợp lệ của đúng admin là danh tính hợp lệ — không phải lỗi app |
| 4 | Chiếm Google admin account | Access policy theo email + IdP Google; MFA do IdP | Nằm ngoài webapp; cần bảo vệ bằng MFA/Recovery của Google |
| 5 | Truy cập trực tiếp Vercel origin | `proxy.ts` chặn host không khớp `APP_URL` và thiếu JWT; thực tế `toolnet-vault.vercel.app` trả 403 | Deployment protection/Vercel cấu hình là lớp ngoài; không được coi là thay thế JWT |
| 6 | Thiết bị bị mất/trộm | Auto-lock, lock-on-hide, master password; Quick Unlock cần WebAuthn PRF + user verification | Kẻ có thiết bị đang mở khóa có thể đọc secret; chỉ giảm thiểu bằng auto-lock ngắn |
| 7 | XSS | CSP nonce trên `/`, no inline script unknown, Markdown sanitizer, không render HTML thô, secret masked | XSS trong cùng origin vẫn là rủi ro nghiêm trọng; cần review dependency và code mới |
| 8 | CSRF | Origin/host/fetch-metadata + content-type + JWT; write protocol **không** thay auth; revision CAS | Missing Origin được xử lý theo policy từng endpoint; không dùng CORS làm phòng vệ duy nhất |
| 9 | Clickjacking | `X-Frame-Options: DENY`, CSP `frame-ancestors` | — |
| 10 | File import độc hại | Parse client-only, giới hạn kích thước/số bản ghi/độ sâu; chặn DOCTYPE/entity/prototype pollution; không script/network | Parser tùy build là bề mặt tấn công; phải giữ test regression |
| 11 | Dependency bị compromise | `npm audit`, lockfile pinned, ít dependency; CI chạy audit | Supply-chain vẫn là rủi ro hệ thống; cần theo dõi advisory |
| 12 | Service worker cũ/độc hại | Cache version theo hash build; SW chỉ cache shell; proxy đặt CSP riêng cho `/vault-sw.js` | SW độc hại đã được cài trước đó nằm ngoài khả năng sửa từ app |
| 13 | Client V1 ghi đè Vault V2 | Write protocol header `X-ToolNet-Vault-Write-Protocol`; server `VAULT_MIN_WRITE_PROTOCOL` fail-closed; stored V1 giữ V1 | Cần rollout protocol trước khi bật ghi V2; không bật production vội |
| 14 | Revision conflict đa thiết bị | `UPDATE ... WHERE revision = ?` + IndexedDB CAS; conflict → lock, không silent overwrite | Kết quả ghi không xác định do network vẫn cần người dùng mở lại để kiểm tra |
| 15 | Clipboard leakage | Copy có `canUse()`, xác nhận với secret; cảnh báo plaintext export | Clipboard nằm ngoài tầm kiểm soát của webapp |
| 16 | Browser extension độc hại | Không lưu plaintext trong DOM lâu; secret mask; auto-lock | Extension có quyền đọc DOM/trang là rủi ro ngoài phạm vi |
| 17 | Mất Master Password | Không có backdoor/khôi phục; chỉ có backup mã hóa cũ | **Mất dữ liệu vĩnh viễn** — rủi ro chấp nhận có chủ đích |
| 18 | Mất toàn bộ thiết bị Quick Unlock | Fallback Master Password; revoke local; không có remote revocation | Wrapped key cũ có thể còn trong backup thiết bị cũ |
| 19 | Hosting/deployment bị xâm phạm | Origin deny, JWT verify, CSP, HSTS; không secret trong env client | Nhà cung cấp hạ tầng là rủi ro nằm ngoài webapp |

## 4. Điểm mạnh đã xác minh

- Server lưu duy nhất ciphertext; không endpoint nào nhận master password hay plaintext export.
- AES-GCM: IV 12 byte ngẫu nhiên mỗi lần seal, tag 128 bit, AAD cố định; envelope strict key set.
- Argon2id: `m=65536, t=3, p=1, dkLen=32`, salt 16 byte ngẫu nhiên, giới hạn password 1024 byte.
- Migration V1→V2 không đổi TOTP id/secret/issuer/account/algorithm/digits/period/category/favorite/timestamps.
- Atomic commit: validate → normalize → resolve stored schema → seal → CAS revision; generation check hai đầu async.
- Offline snapshot là encrypted envelope; offline UI chỉ TOTP; không cache import/export plaintext.

## 5. Rủi ro nằm ngoài phạm vi webapp (không thể "sửa" bằng code)

- Master password yếu, tái sử dụng, hoặc bị lộ qua thiết bị/keyboard/người khác.
- Thiết bị đã mở khóa bị chiếm quyền vật lý trong cửa sổ auto-lock.
- Cloudflare/Google account bị chiếm; cấu hình Access sai do quản trị viên.
- Vercel/Turso/Cloudflare bị xâm phạm ở mức hạ tầng.
- Browser extension độc hại, OS bị nhiễm, clipboard/backup hệ thống.
- Service worker độc hại đã được cài từ trước.
- Không có independent security audit bên thứ ba — không tuyên bố "an toàn tuyệt đối".

## 6. Khuyến nghị vận hành

1. Giữ `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=false` đến khi hoàn tất rollout protocol.
2. Duy trì `VAULT_MIN_WRITE_PROTOCOL` theo kế hoạch đã tài liệu hóa; theo dõi 426 trước khi nâng.
3. Dùng backup mã hóa độc lập, lưu ngoài thiết bị; kiểm tra khôi phục định kỳ bằng dữ liệu giả.
4. Auto-lock ngắn trên thiết bị di động; tắt Quick Unlock khi dùng thiết bị công cộng.
5. Review CSP và dependency sau mỗi lần nâng cấp Next.js/React.
6. Không coi HTTP 302 qua Cloudflare Access là bằng chứng origin hoặc dữ liệu an toàn.

Chi tiết kiểm thử và kết quả: [`security-audit.md`](./security-audit.md),
[`security.md`](./security.md), [`deployment.md`](./deployment.md).
