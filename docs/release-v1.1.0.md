# Release V1.1.0 — Integration & Security Regression

Ngày kiểm tra: 2026-12-01. TASK 11.6 hoàn tất kiểm thử cục bộ, chuẩn bị phiên bản
`1.1.0` sau TASK 11.1–11.5. Các kết quả dưới đây ghi nhận đợt kiểm thử trước
phát hành. Kết quả triển khai chính thức được ghi riêng tại
[GitHub Release v1.1.0](https://github.com/ToolNetWorks/toolnet-vault/releases/tag/v1.1.0).
Không tạo dữ liệu demo trên production.

## Phạm vi và thay đổi

- Project Architecture V3, Project Manager/Workspace, memberships nhiều-nhiều,
  typed relationships, service groups và shared original credentials.
- Projects-first Navigation, Dashboard, Authenticator, Storage, Settings,
  Unified Forms và Item Detail cho tám loại item.
- Migration V1/V2→V3, tìm kiếm/điều hướng, import/export, backup/restore, session,
  crypto, Access/JWT, revision CAS và PWA.
- Thêm fixture và integration tests `tests/fixtures/release-v1.1.ts`,
  `tests/release-integration.test.ts`; regression `tests/vault-lock-bus.test.ts`.
  Fixture chỉ nằm trong tests, không được import vào ứng dụng.
- Đồng bộ package/lockfile `1.1.0`, cập nhật README/roadmap và sửa hướng dẫn
  activation cũ từ protocol 3 thành protocol 4. Đợt triển khai bổ sung nút
  **Nâng cấp Vault lên V3** tại Projects để gọi luồng migration hiện có;
  HTTPS browser smoke kiểm tra một revision CAS và giữ nguyên items/KDF.

## Kịch bản chấp nhận

Fixture gồm **ToolNet Service Bot**, **ToolNet API**, **Project A**, **Project B**;
15 item giả trên đủ tám loại: GitHub, Neon account + production/staging database
credentials, Cloudflare account/token/2FA/recovery, Render, Vercel, Telegram,
VPS/SSH, ENV, Secure Note và Custom Item. Không kết nối các provider thật.

| Trường hợp | Bằng chứng / kết quả |
| --- | --- |
| GitHub dùng chung ba Project | Một item ID, ba memberships; cập nhật password gốc được đọc giống nhau từ cả ba Project, một encrypted revision |
| Neon có nhiều database credentials | Hai credential ID riêng, liên kết `credential_for` tới Neon account; không gộp theo provider |
| Cloudflare token/2FA/recovery | Typed relationships tới account; service group chia sẻ item gốc giữa hai Project |
| Unlink/move/delete | Unlink chỉ gỡ membership; move không sửa credential; xóa Project giữ item; xóa account chỉ dọn graph references và giữ các item lân cận |
| Global Search / Dashboard | Mỗi item trả về đúng ID, đủ tám loại được đếm; search index không chứa password; browser smoke kiểm tra mở đúng module/detail |
| Backup/restore | Giải mã full backup bằng password, so sánh toàn bộ graph, merge vào Vault trống và restore lặp an toàn; project subset được validate |
| Storage/network | Serializer sync thật ghi vào endpoint CAS giả trong bộ nhớ; sync payload, backup và offline snapshot không chứa credentials, tên/ID Project hay graph plaintext |
| Lock/conflict | Locked controller không ghi; stale revision bị từ chối và không đổi envelope; browser smoke kiểm tra background/auto-lock và CAS |

Các integration tests gọi controller, migration, crypto, sync serializer,
backup và search engine thật. Bộ HTTPS smoke bổ sung tương tác giao diện,
unified form/detail, liên kết hai chiều, service group, navigation và layout.

## Kiểm tra chức năng và bảo mật

| Khu vực | Kết quả và nguồn bằng chứng |
| --- | --- |
| Project Architecture / Membership / Relationships | Validation chống duplicate/dangling/self-link; CRUD và cleanup nguyên tử. `projects-relationships`, `project-workspace`, `smart-linking`, `release-integration` tests |
| Project Manager / Service Groups / Shared Credentials | Tách identity khỏi provider/name; share/move/unlink/delete giữ original item; encrypted group metadata. Unit/integration tests và project/smart-linking HTTPS smoke |
| Navigation / Dashboard / Storage / Settings | Một Vault session dùng chung; search mở item đúng ngữ cảnh; Settings và backup vẫn hoạt động. Dashboard/search tests và HTTPS smoke |
| Authenticator / Unified Forms / Item Detail | Tám loại item; stable IDs; form lưu item + Project/link trong một candidate; secret che mặc định; linked detail quay về item nguồn. Form tests và unified-item HTTPS smoke |
| AES-256-GCM / Argon2id | Non-extractable 256-bit key, IV mới mỗi seal, authentication tag, reject tampering/wrong password; KDF parameters/salt và rotation regression. Crypto/vault-compat tests |
| Cloudflare Access / JWT | Chữ ký RSA, audience/issuer/email/time/algorithm và canonical host được kiểm tra fail-closed. Security tests + isolated HTTPS server/JWKS; không xác minh policy Access production trong đợt này |
| CSP / CSRF / revision CAS | Nonce CSP, hạn chế external connection, same-origin write, Fetch Metadata, reject forged host, stale revision và old write protocol. Security tests + HTTPS smoke |
| Quick Unlock | PRF wrap/unwrap gắn credential ID và KDF salt; record tạo trước migration vẫn giải mã toàn bộ V3 graph; sai PRF hoặc credential bị từ chối. Crypto regression; chưa thử biometric/PRF trên thiết bị thật |
| Auto-lock / cross-tab lock | Browser smoke kiểm tra background/expired session; regression chạy module trong các runtime riêng với BroadcastChannel thật của Node và storage event giả, chặn echo và kiểm tra unsubscribe. Payload channel chỉ là `lock` |
| Backup / import / export | Full encrypted backup bảo toàn graph; strict boundary reject plaintext sidecars. Parser/import/export tests và smoke giữ kiểm tra session/reauthentication, capacity, conflict và encrypted commit |
| PWA | Production build tạo offline bundle/cache version; worker regression không cache API/auth/private response; encrypted snapshot được validate; offline UI chỉ TOTP |
| Privacy | Source review không thấy analytics/telemetry. Sync chỉ gửi envelope; local preferences/lock signal không chứa graph; icon và search cục bộ. HTTPS smoke kiểm tra storage/network leakage |

Không phát hiện regression chức năng hoặc crypto qua phạm vi trên. Kết quả này
là source review và automated regression nội bộ, không thay thế kiểm toán độc lập.

## Tương thích và migration

- V1/V2 vẫn đọc/giải mã được; không tự migrate dữ liệu production.
- Fixture V2 chứa đồng thời đủ tám loại được migrate xác định, không sửa input,
  chạy lại cho cùng kết quả; V3 hợp lệ được trả về nguyên trạng.
- Giữ item IDs, timestamp, tags/category/favorite, secret bytes, ENV raw content,
  recovery usage và custom field metadata. Legacy project strings được chuyển
  thành Project theo đúng UTF-8, không gộp biến thể hoa/thường/khoảng trắng.
- Password/TOTP/Recovery linked IDs được chuyển thành canonical relationships;
  dangling legacy links làm migration thất bại trước khi ghi.
- OTP tại các timestamp cố định giữ nguyên algorithm/digits/period/secret/output.
- Envelope vẫn version 1; migration không đổi key/KDF salt/Master Password nên
  Quick Unlock cũ còn dùng được. V1/V2 storage target từ chối V3 thay vì downgrade.

## Kết quả thực tế đã chạy

| Lệnh | Kết quả |
| --- | --- |
| `npm test` trước khi thêm test release | 344/344 PASS |
| `node --import tsx --test tests/release-integration.test.ts tests/vault-lock-bus.test.ts` | 5/5 PASS |
| `npm test` với toàn bộ regression mới | 349/349 PASS, 0 fail/skip (261,6 giây) |
| `npx tsc --noEmit` | PASS trên toàn bộ thay đổi |
| `npx eslint src tests scripts` | PASS, 0 warning/error |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm run build` | PASS — Next.js 16.4.6/Turbopack + PWA assets |
| `npm run security:smoke` | PASS — isolated production HTTPS, UI/module/project/smart-linking/unified forms, auth/CSP/CSRF/CAS, backup, storage/network, import/export và PWA |

HTTPS smoke dùng database Hrana-compatible trong bộ nhớ, JWKS/TLS và credentials
giả. Responsive smoke dùng viewport 375, 390, 430, 768, 1024, 1440 px, Light/Dark;
đây không phải kiểm thử Safari/iPhone/iPad hoặc biometric trên thiết bị thật.

## Rollout production V3 / protocol 4

Chủ dự án đã cho phép triển khai production, bật protocol 4 trước rồi bật V3 và
Smart Linking. Dữ liệu hiện tại là dữ liệu thử nghiệm; không yêu cầu quy trình
backup production phức tạp trong đợt này. Không reset database, đổi Master
Password, Cloudflare Access, DNS, SSL hoặc cơ chế mã hóa.

1. Ghi nhận deployment và revision/envelope digest hiện tại bằng truy vấn chỉ
   đọc, giữ bản build đang hoạt động. Không giải mã hay xuất nội dung Vault.
2. Deploy client/server tương thích protocol 4, giữ các cờ V3 tắt. Xác minh
   Access/JWT, HTTPS và endpoint production bằng phiên được phép; không dùng
   kết quả mock để kết luận cấu hình hạ tầng thật đã đúng.
3. Đặt server `VAULT_MIN_WRITE_PROTOCOL=4` trước khi cho phép ghi V3. Kiểm tra
   client protocol 1–3 nhận HTTP 426. Client V1/V2 hiện tại còn gửi protocol 2
   sẽ tạm không ghi được trong khoảng chuyển đổi.
4. Rebuild client với `NEXT_PUBLIC_VAULT_SCHEMA_V3_WRITE=true` và
   `NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE=true`; public flags được compile vào
   bundle. Giữ cấu hình V2 hiện hành cần cho Vault chưa migrate. Server minimum
   dưới 4 cũng chặn V3 write, nên bật cờ client đơn lẻ không đủ.
5. Sau unlock, mở **Projects → Nâng cấp Vault lên V3**, commit một lần
   bằng encrypted envelope + expected revision. Nếu conflict, tải lại trạng thái
   mới; không ghi đè. Kiểm tra số item, TOTP, Project/link/backup bằng dữ liệu của
   chủ Vault, không seed demo vào production.
6. Xác nhận các thiết bị đã nhận bundle mới, Quick Unlock/master password, khóa
   nền/đa tab, offline TOTP và restore trước khi kết thúc đợt rollout.

### Rollback

Trước khi có V3 write, có thể quay lại build/cờ trước đó vì dữ liệu vẫn V1/V2;
chỉ cân nhắc minimum protocol cũ sau khi xác minh chắc chắn chưa có V3 commit.

Sau V3 write đầu tiên, giữ minimum protocol 4. Khôi phục một build tương thích
V3/protocol 4 nếu UI có lỗi; không hạ về client V1/V2 hoặc giảm minimum để mở
ghi cho client cũ. Tắt cờ V3 có thể chặn ghi nhưng không downgrade ciphertext.
Không có migration V3→V2 tự động. Restore trong ứng dụng là merge bảo toàn item,
không phải thao tác thay toàn bộ Vault hoặc rollback schema. Phục hồi từ backup
trước migration cần quy trình phục hồi riêng, kiểm tra trên bản sao và bảo toàn
envelope/revision hiện tại trước mọi thay thế.

## Giới hạn và trạng thái phát hành

- Đợt kiểm thử ban đầu chưa chạy trên thiết bị thật hoặc live Access login/IdP.
  Kết quả CI, deployment, protocol và kiểm tra database trong đợt triển khai
  chính thức được ghi tại GitHub Release liên kết ở đầu tài liệu.
- Backup merge giữ item hiện tại khi credentials xung đột; metadata-only thay
  đổi có thể bị bỏ qua theo hành vi đã có. Đây không phải đồng bộ overwrite.
- Import wizard chuyển đổi item không nhập graph V3 và có cảnh báo; dùng
  **Khôi phục Backup mã hóa** để bảo toàn Projects/relationships/service groups.
  Plaintext JSON không bảo toàn mọi Recovery/Custom metadata; không dùng làm
  backup đầy đủ.
- Quick Unlock revoke vẫn local-only; offline snapshot có thể cũ hơn Vault.
- Đợt kiểm thử ban đầu không thay đổi cờ ghi/schema production. Bật cờ V3 khi
  triển khai không tự migrate Vault; người dùng nâng cấp tường minh sau unlock.
  Báo cáo trong [V1.0.0](release-v1.0.0.md) là bằng chứng lịch sử.

Tham chiếu: [Project architecture](project-architecture.md),
[migration](project-migration.md), [smart linking](smart-linking.md),
[threat model](threat-model.md), [deployment](deployment.md).
