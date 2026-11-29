# API Key & Token Manager

API Key Manager là nhóm thứ hai trong tab **Kho lưu trữ**. Nó dùng chung
Schema V2, Vault Controller, crypto session, encrypted commit, revision
conflict, backup/restore, Quick Unlock và auto-lock. Không có backend, bảng
Projects hay service mới.

## Kiến trúc

```
src/modules/api-keys/
  components/
    api-key-list.tsx
    api-key-row.tsx
    api-key-form.tsx
    api-key-detail.tsx
    api-key-filters.tsx
  utils/
    providers.ts          # preset cục bộ, monogram, gợi ý
    api-key-search.ts     # lọc/sắp xếp thuần túy
    api-key-display.ts    # metadata, environment, input type
    api-key-expiration.ts # trạng thái hết hạn
    api-key-copy.ts       # Authorization/env var/JSON
  index.ts
```

Các thành phần dùng chung đặt tại `src/components/vault/`: `SecretField`,
`CopyButton`, `ProviderIcon`. Password Manager giữ nguyên giao diện cũ.

## Schema và validation

Type `api_key` trong `VaultDataV2` được mở rộng **tương thích ngược** bằng các
trường tùy chọn: `refreshToken`, `clientId`, `clientSecret`, `organizationId`,
`accountId`, `baseUrl`, `authorizationType`, `scopes`, `issuedAt`,
`manuallyManaged`. Các trường cũ (`provider`, `keyName`, `apiKey`,
`accessToken`, `endpoint`, `environment`, `expirationDate`, `notes`) vẫn giữ
nguyên nghĩa. Dữ liệu V2 cũ vẫn hợp lệ.

`ItemEnvironment` mở rộng thành `development`, `testing`, `staging`,
`production`, `personal`, `custom`. `authorizationType` gồm `bearer`, `basic`,
`header`, `query`, `none`, `custom`.

Giới hạn: secret/token tối đa 64 KiB UTF-8 (hỗ trợ JWT dài, nhiều dòng,
Unicode), scopes 4 KiB, mỗi item 256 KiB, toàn Vault 2 MiB, tối đa 1.000 item.
Validation từ chối giá trị quá lớn thay vì cắt ngắn, không trim credential,
không thay đổi khoảng trắng đầu/cuối. URL chỉ chấp nhận `http/https` và không
có userinfo. Ngày hết hạn phải có dạng `YYYY-MM-DD` hoặc ISO hợp lệ.

## Provider presets

Danh sách gợi ý hoàn toàn cục bộ, không tải logo/favicon hay gọi API provider:

- **AI & LLM**: OpenAI, Anthropic, Google Gemini, OpenRouter, DeepSeek, Groq,
  Mistral AI, Hugging Face, NVIDIA, Bilibili Index Translate, Custom
  OpenAI-compatible API, ToolNet API.
- **Hosting & Infrastructure**: Vercel, Render, Railway, Northflank,
  Cloudflare, DigitalOcean, AWS, Google Cloud, Microsoft Azure.
- **Database**: Turso, Neon, Aiven, Supabase, MongoDB Atlas, Upstash.
- **Development**: GitHub, GitLab, Docker Hub, npm.
- **Social Media & Automation**: Telegram Bot API, Facebook Graph API,
  Instagram API, TikTok API, YouTube Data API, RapidAPI, Custom Provider.

Chọn preset chỉ điền gợi ý `baseUrl`, `authorizationType` và tên biến môi
trường nếu người dùng chưa nhập. Provider tùy chỉnh được phép; monogram được
tạo từ chữ cái đầu trong trình duyệt.

## Project và environment

Project là metadata tự do, không có bảng riêng trong Turso. Có thể lọc toàn bộ
API Key theo provider, project hoặc environment. Nhiều key cùng provider nhưng
khác project/environment là các item hợp lệ, không bị coi là duplicate. Ví dụ
tên project chỉ nằm trong tài liệu và không được tạo tự động.

## Expiration tracking

Trạng thái được tính hoàn toàn phía client từ ngày người dùng nhập: không có
ngày hết hạn, còn hạn, sắp hết hạn trong 30 ngày / 7 ngày / 24 giờ, đã hết
hạn. Không tự xóa key hết hạn, không cron job, không polling database và
không gửi notification. Ngày hết hạn **không** phải kết quả xác minh credential
còn hoạt động.

## Copy Tools

- `Authorization: Bearer <API_KEY>` (hoặc Basic từ Client ID/Secret, header
  `X-API-Key`, query parameter, tùy `authorizationType`).
- Environment variable do người dùng đặt tên; tên được kiểm tra
  `^[A-Za-z_][A-Za-z0-9_]*$`, nếu không hợp lệ dùng `API_KEY`. Giá trị được
  đặt trong dấu ngoặc kép và escape `\`, `"`, xuống dòng, `\r` và `$`.
- JSON kết nối chỉ chứa metadata/connection (provider, base URL, endpoint,
  environment, scopes, project...), **không** chứa credential.
- Copy từng trường qua nút riêng, luôn kiểm tra session còn hợp lệ.

Không thực thi lệnh, không gửi HTTP request, không tự ghi file `.env`.

## Bảo mật credential

Secret luôn nằm trong encrypted envelope; server chỉ thấy ciphertext. Không
lưu plaintext vào Turso, LocalStorage, SessionStorage hay IndexedDB dạng rõ.
Không đưa secret vào URL, toast, console, analytics hay error reporting. Không
tự kiểm tra credential với provider và không tự mở URL đã lưu. Secret trong
chi tiết bị che mặc định, tự ẩn khi rời trang, chuyển tab, ứng dụng vào nền,
Vault khóa hoặc phiên hết hạn. Không tuyên bố xóa tuyệt đối bộ nhớ/clipboard.

## Backup & Restore

File backup giữ định dạng `toolnet-vault-backup` version 1; bên trong có thể là
V1 hoặc V2. Backup V2 chứa Authenticator, Password và API Key. Identity của API
Key gồm `provider + keyName + project + environment`, nên cùng provider nhưng
khác project/environment được giữ lại. Duplicate được bỏ qua, conflict được
báo và không ghi đè credential. Master Password rotation và Quick Unlock tiếp
tục giải mã dữ liệu hợp lệ. Không export credential plaintext trong giai đoạn
này.

## Offline Mode

Offline vẫn chỉ render TOTP. Snapshot mã hóa có thể chứa API Key nhưng engine
offline chỉ gọi `getTotpItems`, không cache plaintext và Service Worker không
cache API. Cache version đổi theo nội dung shell qua `npm run pwa:build`.

## Schema V2 rollout

Giữ `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=false` trên production. Client mới gửi
`X-ToolNet-Vault-Write-Protocol: 2`; server có thể từ chối client cũ với
`VAULT_MIN_WRITE_PROTOCOL=2` (HTTP 426) trước khi chúng ghi đè Vault V2. Header
này chỉ dùng để kiểm soát tương thích, không thay thế JWT hay Cloudflare
Access. Không downgrade Vault V2 có password/API Key về V1, không tự migrate
production và không tự bật flag. Chỉ bật V2 trong test cách ly
(`security-smoke` dùng bản dựng riêng với flag bật).

Rollout chính thức: backup mã hóa mới → cập nhật client/SW → bật protocol tối
thiểu server → xác nhận không còn client cũ → bật flag public → người dùng bấm
nâng cấp. Rollback giữ nguyên dữ liệu, deploy bundle cũ với flag tắt và đưa
`VAULT_MIN_WRITE_PROTOCOL` về 0; không ghi đè database bằng backup cũ.

## Kết quả kiểm thử

- `npm test`: 147 bài (15 bài API Key mới).
- `npx tsc --noEmit`, `npx eslint src tests scripts`: đạt.
- `npm audit --omit=dev`: 0 vulnerability.
- `npm run build`: đạt.
- `npm run security:smoke`: PASS — tạo API Key, che/hiện, copy Authorization
  Header/env var/JSON, expiration, backup/restore có API Key, không plaintext
  credential trong storage/network, PWA và revision conflict.

## Giới hạn hiện tại

- Chưa import từ Chrome/Apple Passwords/Bitwarden/1Password (10.9).
- Chưa generator mật khẩu (10.7), dashboard/search toàn cục (10.8).
- Chưa kiểm tra credential thực tế với provider (cố ý không làm).
- Offline vẫn chỉ hiển thị Authenticator; production V2 vẫn chưa bật ghi.
