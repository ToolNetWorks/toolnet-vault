# Release V1.2.0 — Final UI/UX Audit

Ngày: 2026-12-01. Phiên bản package/lockfile và app info: **1.2.0**.
Đây là bản kết thúc UI/UX Redesign sau TASK 11.7.1–11.7.6.
Chi tiết kết quả, điều kiện đo và ảnh tại
[TASK 11.7.7](qa/task-11-7-7/README.md).

## Thay đổi

- Giữ phong cách monochrome và design tokens hiện hành; rà soát AppShell,
  Projects/nhóm dịch vụ, tám loại credential, Smart Linking/shared items,
  search, Settings/unlock, backup/import/export và PWA/offline/Security Health.
- Mở Global Search bằng nút trên các trang chính; giữ Ctrl/Cmd+K. Sửa kích
  thước bộ lọc mobile, vùng chạm, visual viewport, cuộn kết quả đang chọn và
  thông tin combobox cho công nghệ hỗ trợ.
- Copy credential từ nhóm dịch vụ dùng guard session generation chung.
  Guard ngăn phản hồi thành công của phiên cũ; không thể thu hồi dữ liệu đã
  giao cho clipboard hệ điều hành.
- Sửa overflow phần nhập nhiều Recovery Codes và font input Authenticator/ENV
  trên mobile theo lỗi tìm thấy trong ma trận browser.
- Memo hóa danh sách Storage và ổn định callbacks/dependencies để mở chi
  tiết/menu không render lại mọi hàng. Không virtualize hoặc giới hạn số mục.

## Tương thích và dữ liệu

- Giữ **Schema V3**, **Write Protocol 4**, envelope/crypto engine và Argon2id
  parameters; giới hạn **1.000 items / 2 MiB** không đổi.
- Không đổi backend/database/service, Access, DNS/SSL, Turso hoặc production
  ENV. Không đọc/giải mã/ghi Vault production hoặc seed dữ liệu demo.
- Item ID, secret bytes/khoảng trắng, timestamps, memberships và relationships
  giữ nguyên; unlink/xóa nhóm/xóa Project không tự xóa credential.
- Offline vẫn chỉ Authenticator. PWA assets dùng content hash; nội dung offline
  không đổi nên cache version không cần tăng chỉ vì package version tăng.
- Migration V1/V2→V3 vẫn tường minh. Không có downgrade V3→V2; các giới hạn
  merge/import/export của [V1.1.0](release-v1.1.0.md) tiếp tục áp dụng.

## Điều kiện phát hành

Các gates bắt buộc: `npm test`, `npx tsc --noEmit`,
`npx eslint src tests scripts`, `npm audit --omit=dev`, `npm run build`,
`npm run security:smoke`, cùng visual/browser audit. Không phát hành khi còn
Critical/High thực tế chưa sửa hoặc gate thất bại.

Sau push `main` không force, phải xác minh cả ba GitHub Actions jobs trên
đúng commit và Vercel production **READY** trên cùng SHA; domain
`vault.toolnet.tech` phải alias tới deployment đó. Chỉ sau đó tạo tag mới và
[GitHub Release v1.2.0](https://github.com/ToolNetWorks/toolnet-vault/releases/tag/v1.2.0),
không ghi đè tag có sẵn. Release ghi SHA, CI run ID và deployment ID thực tế;
báo cáo local không thay cho bước xác minh này.

Gates cục bộ cuối đã PASS: **379/379 tests** (0 skip), TypeScript, ESLint,
audit production dependencies (0 vulnerabilities), production build, HTTPS
security smoke và ma trận 116 screenshot. Ở fixture 1.000 mục, mở detail
Storage median **470,9→84,4 ms**, React **84,6→11,2 ms**. Bundle raw tăng
**1.643 byte (+0,11%)**; không tuyên bố mọi đường đều nhanh hơn. Điều kiện
đo, số tăng/dao động và raw evidence nằm trong báo cáo QA.

## Rollback tương thích V3 / protocol 4

Ứng viên rollback đã xác minh trước thay đổi:
`968f22b0503b075fcecd9291d2ed0992b4cba37b`, Vercel
`dpl_9zvYDfarMmaWdU3DTqb4p9ScxeQ4` (production Ready, domain
`vault.toolnet.tech`). Source UI của mốc đó là
`7c8728e653709458bc059259186b62ca4d3eaec3`.

Nếu có regression, dùng quy trình promote/rollback deployment Vercel hiện có
để chọn bản tương thích trên; xác minh SHA, Ready và alias sau thao tác. Đây
là hướng dẫn, không phải thao tác rollback đã được thực hiện trong audit.
Giữ minimum write protocol **4** và các thiết lập hiện hành. Không hạ schema,
không giảm protocol, không reset/replace database và không khôi phục ciphertext
cũ đè lên revision mới. Không dùng client V1/V2 để ghi Vault V3.

Backup restore là merge qua ứng dụng với reauthentication/CAS, không phải
cách rollback schema hay thay toàn bộ Vault. Nếu thực sự cần phục hồi dữ liệu,
dừng ghi và xử lý bằng quy trình phục hồi riêng có bản sao độc lập.

## Giới hạn chấp nhận

Chromium/WebKit headless không thay iPhone/Safari thật, Face ID/Touch ID,
WebAuthn PRF, camera, bàn phím/safe-area và lifecycle hệ điều hành. Checklist
iPhone thật nằm trong báo cáo QA và vẫn cần chủ Vault thực hiện. Không tuyên
bố physical-device acceptance đã đạt từ browser automation.
