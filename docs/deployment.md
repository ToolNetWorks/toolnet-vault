# Triển khai Production — ToolNet Vault

Tài liệu này mô tả quy trình đưa ToolNet Vault lên production tại
`https://vault.toolnet.tech` bằng Vercel, Turso và Cloudflare Zero Trust Access.
Không ghi token, AUD, mật khẩu hoặc dữ liệu thật vào tài liệu hay repository.

## 1. Kiến trúc production

- Vercel chạy Next.js 16 (Node.js 22.x), build bằng `npm run build`.
- Turso lưu envelope đã mã hóa; region hiện tại là `aws-ap-southeast-1`.
- Cloudflare quản lý DNS, proxy, TLS và Access cho toàn bộ hostname.
- Cloudflare Access là lớp xác thực duy nhất; ứng dụng vẫn kiểm tra JWT, host,
  audience, issuer và email quản trị.
- PWA và offline shell được tạo trong bước `prebuild`.

Không dùng chung AUD với ứng dụng khác. Không tạo Bypass Policy hoặc Service
Token để bỏ qua đăng nhập người dùng.

## 2. Điều kiện và quyền cần có

- Quyền tạo/chỉnh Vercel Project, Environment Variables, Domain và Deployment.
- Cloudflare API token tối thiểu:
  - Account: Cloudflare Access — Apps and Policies: Edit.
  - Account: Cloudflare Access — Organizations: Read.
  - Zone `toolnet.tech`: DNS: Edit, Zone Settings: Read/Edit, SSL/TLS: Edit,
    Cache Rules: Edit, Zone: Read.
- Turso: URL và auth token của database hiện tại.
- Quyền đăng nhập Cloudflare Zero Trust để kiểm tra Google Identity Provider.
- Quyền truy cập hộp thư quản trị để hoàn tất đăng nhập Google/MFA khi kiểm thử.

Không đưa các token trên vào `.env.local` nếu không cần cho phát triển. Token
triển khai chỉ nên truyền qua biến môi trường tạm thời của shell/CI.

## 3. Cấu hình Vercel Project

Tạo hoặc liên kết project riêng tên `toolnet-vault`, không sửa project khác.

| Thiết lập | Giá trị |
| --- | --- |
| Framework Preset | Next.js |
| Root Directory | `.` (thư mục gốc repository) |
| Production Branch | `main` |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | mặc định `.next` |
| Node.js Version | 22.x |
| Region | `sin1` (Singapore) nếu gói Vercel hỗ trợ; gần Turso `aws-ap-southeast-1` |

Vercel tự chạy `prebuild` để tạo icon, manifest và `vault-sw.js`. Kiểm tra
deployment có các tệp `/manifest.webmanifest`, `/vault-sw.js`,
`/vault-icon-192.png`, `/vault-offline.html`.

Nếu dùng CLI:

```bash
export VERCEL_TOKEN="<token>"
npx vercel link --yes --project toolnet-vault --token "$VERCEL_TOKEN"
npx vercel --prod --token "$VERCEL_TOKEN"
```

Không dùng `vercel --prod` khi project chưa được liên kết đúng repository.

## 4. Environment Variables

Chỉ đặt các biến dưới đây cho **Production**. Không đặt production secrets cho
Preview nếu không cần; không tạo biến `NEXT_PUBLIC_*` chứa thông tin nhạy cảm.

| Biến | Ghi chú |
| --- | --- |
| `APP_NAME` | `ToolNet Vault` |
| `APP_URL` | `https://vault.toolnet.tech` |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID của Cloudflare |
| `CLOUDFLARE_ACCESS_TEAM_DOMAIN` | Team domain Zero Trust |
| `CLOUDFLARE_ACCESS_APPLICATION_ID` | ID của Access Application dành riêng cho Vault |
| `CLOUDFLARE_ACCESS_AUD` | AUD của chính Application đó |
| `ADMIN_EMAIL` | Email quản trị được phép |
| `TURSO_DATABASE_URL` | URL `libsql://` của database hiện tại |
| `TURSO_AUTH_TOKEN` | Token Turso; chỉ dùng server-side |
| `VAULT_AUTO_LOCK_SECONDS` | `300` |
| `VAULT_UI_PREVIEW` | `false` |

Không dùng `ADMIN_PRODUCTION_DATA_ENABLED` cho ToolNet Vault.

Có thể nhập qua dashboard (khuyến nghị cho giá trị nhạy cảm) hoặc CLI. Khi dùng
CLI, đọc giá trị từ biến môi trường và pipe vào `vercel env add`, không gõ trực
tiếp token vào lịch sử shell:

```bash
printf '%s' "$VALUE" | npx vercel env add NAME production --token "$VERCEL_TOKEN"
```

Sau khi đổi biến, redeploy Production để server nhận giá trị mới.

## 5. Cloudflare Zero Trust Access

Dùng lại Application hiện có; không tạo Application mới nếu không cần.

1. Vào **Zero Trust → Access → Applications**, mở Application theo
   `CLOUDFLARE_ACCESS_APPLICATION_ID`.
2. Đổi tên thành **ToolNet Vault**.
3. Đặt domain là `vault.toolnet.tech`, bảo vệ toàn bộ đường dẫn (`/*`).
4. Session Duration: **24 giờ**.
5. Trong **Policies**, chỉ giữ một policy **Allow** với điều kiện email là
   `ADMIN_EMAIL`. Xóa policy cho tài khoản khác; không thêm Bypass.
6. Trong **Authentication**, chọn Google Identity Provider nếu đã cấu hình.
   Nếu chưa có, cấu hình Google OAuth trong Zero Trust trước khi bật.
7. Lưu Application, sau đó kiểm tra lại **Application Audience (AUD)**. Nếu AUD
   thay đổi, cập nhật `CLOUDFLARE_ACCESS_AUD` trong Vercel và `.env.local`, rồi
   redeploy.
8. Kiểm tra bằng cửa sổ ẩn danh: truy cập phải chuyển tới trang đăng nhập
   Cloudflare Access; tài khoản Gmail khác phải bị từ chối.

Không chỉnh sửa Application đang bảo vệ dịch vụ khác. Nếu dùng API, đọc object
hiện tại trước khi cập nhật để không vô tình xóa policy/IdP:

```bash
curl -sS \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID/access/apps/$CLOUDFLARE_ACCESS_APPLICATION_ID"
```

Chỉ cập nhật các trường `name`, `domain`, `session_duration`, `allowed_idps` và
policy email sau khi đã xác nhận dữ liệu hiện tại.

## 6. DNS, TLS và cache

Trước khi đổi DNS, ghi lại record hiện tại của `vault.toolnet.tech` để có thể
rollback. Chỉ sửa record của riêng `vault`; không sửa apex hoặc hostname khác.

1. Thêm domain `vault.toolnet.tech` vào Vercel Project.
2. Lấy đúng target Vercel cung cấp (thường là CNAME `cname.vercel-dns.com`,
   nhưng luôn dùng giá trị hiển thị trong dashboard).
3. Tạo/cập nhật CNAME `vault` trỏ tới target đó. Nếu Vercel yêu cầu xác minh,
   thêm bản ghi TXT `_vercel` theo hướng dẫn và tạm để DNS-only trong lúc xác
   minh.
4. Sau khi Vercel xác minh, bật Cloudflare Proxy (orange cloud) cho `vault` để
   Access có thể bảo vệ hostname.
5. SSL/TLS: **Full (strict)**. Bật **Always Use HTTPS**, TLS tối thiểu 1.2.
   Không dùng **Flexible**.
6. Tạo Cache Rule bypass cache cho `vault.toolnet.tech/*` (hoặc tối thiểu `/`,
   `/api/*`, `/vault-sw.js`, `/vault-offline*`). Không để Cloudflare cache trang
   Vault hoặc API riêng tư.
7. Kiểm tra HTTP chuyển hướng sang HTTPS và chứng chỉ hợp lệ.

Không bật cache “Cache Everything” cho hostname này.

## 7. Deploy và cutover

1. Xác nhận đúng Vercel Project, Production Branch `main`, commit đã qua CI.
2. Xác nhận `APP_URL`, Access Application domain và DNS cùng trỏ tới
   `vault.toolnet.tech`.
3. Chạy deploy Production.
4. Chờ trạng thái **Ready**, sau đó kiểm tra domain và Access.
5. Chỉ sau khi kiểm thử thành công mới coi cutover hoàn tất.

Không xóa database, không đổi định dạng envelope, không chạy migration phá dữ
liệu. Nếu deployment lỗi, giữ nguyên dữ liệu và rollback deployment/DNS.

## 8. Kiểm thử production

Kiểm tra chưa đăng nhập (không có cookie Access):

```bash
curl -sS -D - -o /dev/null https://vault.toolnet.tech/
curl -sS -D - -o /dev/null https://vault.toolnet.tech/api/session
curl -sS -D - -o /dev/null https://vault.toolnet.tech/api/vault
```

Kỳ vọng: chuyển hướng tới Cloudflare Access hoặc HTTP 401/403; không trả trang
Vault và không trả dữ liệu. Thử `GET /preview` phải bị chặn.

Kiểm tra trực tiếp deployment Vercel (hostname `*.vercel.app`) phải bị từ chối
bởi host allowlist, không được mở Vault.

Sau khi đăng nhập bằng Gmail quản trị:

- CSP của `/` có nonce mới; inline script dùng đúng nonce; không có
  `unsafe-inline`/`unsafe-eval` trong `script-src`.
- Không có lỗi hydration hoặc lỗi console nghiêm trọng.
- HSTS, `nosniff`, `DENY`, `no-referrer`, Permissions Policy và
  `Cache-Control: private, no-store` hiện diện.
- `/api/session` trả đúng người dùng; `/api/vault` đọc được envelope.
- Ghi từ origin khác bị từ chối; revision cũ trả HTTP 409.
- Tạo Vault, mở khóa/khóa, thêm/sửa/xóa tài khoản giả lập, tạo OTP, QR import,
  Google Authenticator import, đồng bộ hai phiên, backup/restore, đổi Master
  Password và tự khóa khi chuyển tab.
- PWA manifest, Apple Touch Icon, Service Worker, offline snapshot và tạo OTP
  ngoại tuyến hoạt động trên HTTPS.

Các thao tác ghi phải dùng dữ liệu giả lập trong database kiểm thử cách ly.
Không dùng dữ liệu 2FA thật và không ghi đè Vault production đang có dữ liệu.

## 9. Rollback

1. Vercel → Deployments → chọn deployment Production trước đó → **Promote to
   Production** (hoặc dùng `vercel rollback` nếu đã đăng nhập).
2. Nếu cần, khôi phục DNS `vault` về target đã ghi lại trước cutover. Không xóa
   zone record của dịch vụ khác.
3. Khôi phục Environment Variables cũ nếu thay đổi cấu hình.
4. Khôi phục Application domain/policy Access nếu đã đổi.
5. Không rollback database bằng cách xóa bảng hoặc dữ liệu. Dữ liệu Turso và
   envelope phải được giữ nguyên; xác định nguyên nhân trước khi sửa.

## 10. Backup và khôi phục

- Xuất backup mã hóa `.vault` từ mục **Sao lưu và bảo mật** sau khi Vault hoạt
  động ổn định; lưu ngoài repository và thử khôi phục định kỳ.
- Không lưu Master Password, khóa AES hoặc token trong repository.
- Với Turso, dùng tính năng backup/export của Turso hoặc CLI theo tài khoản hiện
  có; không xóa database production. Kiểm tra bản backup trước khi cần khôi
  phục.
- Backup cũ vẫn dùng mật khẩu tại thời điểm tạo; đổi Master Password không thu
  hồi backup cũ.

## 11. Cài PWA trên iPhone/iPad

1. Mở Safari, truy cập `https://vault.toolnet.tech` và đăng nhập Access.
2. Chọn **Chia sẻ → Thêm vào màn hình chính → Thêm**.
3. Mở ứng dụng từ màn hình chính, mở khóa bằng Master Password.
4. Trong **Truy cập ngoại tuyến**, chọn **Tải bản sao** và chờ thành công.
5. Kiểm tra tạo OTP khi ngắt mạng và xóa bản sao offline khi cần.

Luôn tải offline snapshot từ chính ứng dụng sẽ dùng khi mất mạng.

## 12. Troubleshooting

- **403 trên mọi request:** kiểm tra `APP_URL` khớp hostname thực tế, gồm cả
  port nếu có; kiểm tra Access JWT và AUD.
- **Redirect loop Access:** kiểm tra Cloudflare SSL là Full (strict), cookie
  Access, đúng team domain và Application domain.
- **401/403 API:** JWT hết hạn hoặc sai audience/issuer; đăng nhập lại Access.
- **409 khi ghi:** revision đã thay đổi ở phiên khác; tải lại Vault trước khi
  ghi tiếp.
- **Build thiếu PWA asset:** kiểm tra log `prebuild`/`pwa:build`, đảm bảo
  `public/vault-sw.js` và icon được tạo.
- **Domain chưa xác minh:** dùng đúng TXT/CNAME Vercel hiển thị; tạm DNS-only
  nếu cần, sau đó bật proxy cho Access.
- **Cloudflare cache trang riêng tư:** kiểm tra `cf-cache-status` và Cache Rule;
  bypass hostname hoặc đường dẫn nhạy cảm.
- **Turso lỗi kết nối:** kiểm tra URL/token, quyền database và region; không in
  token ra log.

## 13. Checklist cutover

- [ ] Commit `main` đã qua CI và GitHub Actions.
- [ ] Vercel Project đúng tên, đúng repository, Node 22.x.
- [ ] Environment Variables chỉ ở Production, không có `NEXT_PUBLIC_*` nhạy cảm.
- [ ] Access Application đúng tên/domain/AUD, chỉ Allow email quản trị.
- [ ] DNS `vault` trỏ đúng Vercel, proxy bật, SSL Full (strict).
- [ ] Cache bypass cho trang/API riêng tư.
- [ ] Kiểm thử chưa đăng nhập, đăng nhập hợp lệ, Gmail bị từ chối.
- [ ] Kiểm thử JWT sai/hết hạn, host Vercel trực tiếp, CSRF và revision 409.
- [ ] Kiểm thử chức năng Vault, backup/restore, PWA/offline.
- [ ] Ghi lại deployment URL và DNS cũ để rollback.

## Cập nhật rollout Schema V2 (10.11)

Production hiện có `VAULT_MIN_WRITE_PROTOCOL=2` (server) và
`NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=true` (build-time). Khi thay đổi biến build-time
phải redeploy Production. Để rollback, gỡ hai biến này rồi redeploy; không ghi đè
database production bằng backup cũ. Xem [schema-v2-rollout.md](schema-v2-rollout.md).
