# TASK 11.7.3 — Authenticator & mobile OTP experience

Thiết kế lại toàn bộ workspace Authenticator: danh sách, tìm kiếm/lọc, menu
thao tác, chi tiết, thêm/sửa, quét QR và nhập tài khoản. Phạm vi chỉ gồm
Authenticator và các primitive dùng trực tiếp; không thay đổi module khác,
schema V3, Write Protocol 4, mã hóa, Vault Controller, Smart Linking hay hạ tầng.

## Thay đổi chính

- Một tiêu đề gọn, một ô tìm kiếm `Tìm tài khoản...`, một nút mở bộ lọc và các
  chip nhanh `Tất cả`, `Yêu thích`, `Dự án`. Bộ lọc dự án/nhà cung cấp/nhóm dịch
  vụ/danh mục nằm trong bottom sheet; lọc theo project hoặc service group dùng
  membership hiện có nên một tài khoản chia sẻ chỉ xuất hiện một lần.
- Hàng tài khoản mobile dùng icon provider 40–44px, tên dịch vụ/tài khoản rút
  gọn, OTP 28–32px, vòng đếm ngược và menu 44px. OTP 6/8 chữ số được nhóm đúng,
  sao chép chỉ ghi các chữ số thô; không đưa OTP/secret vào log, toast hay storage.
- Một external clock dùng chung, căn theo giây thực. Mọi hiển thị cùng cập nhật
  theo period thực (15/30/45/60 giây), tôn trọng `prefers-reduced-motion`, không
  tạo thêm HMAC khi bước thời gian không đổi, xử lý ranh giới chu kỳ và phục hồi
  sau khi tab quay lại foreground hoặc đồng hồ hệ thống bị chỉnh.
- `copyCurrentOtp()` kiểm tra `canUse()` và session generation trước/sau mỗi thao
  tác bất đồng bộ, chỉ báo thành công sau khi clipboard thực sự nhận mã, và không
  báo thành công nếu Vault khóa hoặc generation đổi giữa chừng.
- Menu hành động có chi tiết, sao chép, sửa, yêu thích, thêm vào dự án, liên kết
  tài khoản/dữ liệu và xóa. Liên kết lấy trực tiếp từ relationship engine và Vault
  Controller; không tạo nguồn quan hệ thứ hai. Xóa tài khoản V3 cũng dọn
  service membership của chính tài khoản đó, không để liên kết nhóm treo và không
  đụng tới thành viên khác.
- Nút thêm mở sheet chọn phương thức: quét QR, nhập khóa thủ công, nhập từ ứng
  dụng khác hoặc backup mã hóa. Form thủ công có `Hủy`/tiêu đề/`Lưu`, secret mặc
  định che, chọn nhiều dự án, giữ ngữ cảnh project/group, trường nâng cao thu gọn
  và giữ nguyên thuật toán/số chữ số/chu kỳ khi sửa.
- QR/import luôn xem trước trước khi ghi. Preview phân biệt `Mới`, `Đã tồn tại`
  và `Xung đột khóa hoặc thông số`, cho chọn từng tài khoản mới, không ghi đè
  credential cũ. Import nhiều phần QR migration chỉ cho lưu khi đã nhận đủ các
  phần. Camera dừng track khi đóng sheet, chuyển nền hoặc rời trang; lỗi quyền
  camera/ảnh/backup được báo rõ.
- Trang chi tiết hiển thị OTP lớn, dự án và dữ liệu liên kết hiện có, metadata
  thu gọn và SecretField bảo vệ sẵn có. Không thay đổi secret, ID, timestamps,
  membership, relationship, favorite, backup/offline hay khóa Vault.

## Ảnh trước / sau

Dữ liệu hoàn toàn giả. Fixture bundle dùng `AppShell` thật và Vault Controller
thật với dữ liệu tổng hợp; không có route fixture trong ứng dụng production.

| Màn hình | Trước | Sau |
| --- | --- | --- |
| Danh sách 390px, tối | [Ảnh](before-list-390-dark.webp) | [Ảnh](after-list-390-dark.webp) |
| Nhập khóa thủ công 390px, tối | [Ảnh](before-manual-390-dark.webp) | [Ảnh](after-manual-390-dark.webp) |

Ảnh bổ sung: [danh sách 375px](after-list-375-dark.webp),
[chi tiết](after-detail-390-dark.webp), [thêm tài khoản](after-add-390-dark.webp),
[sửa](after-edit-390-dark.webp), [bộ lọc](after-filters-390-dark.webp),
[lọc dự án](after-project-filter-390-dark.webp),
[menu thao tác](after-actions-390-dark.webp),
[bàn phím mô phỏng](after-keyboard-390-dark.webp),
[quét QR](after-scanner-390-dark.webp),
[xem trước import](after-import-preview-390-dark.webp),
[trạng thái trống](after-empty-390-dark.webp),
[nhãn dài](after-long-labels-390-dark.webp),
[desktop 1440px sáng](after-list-1440-light.webp).

Đã chụp và kiểm tra **142 ảnh**: 14 trạng thái × 5 chiều rộng × 2 theme, cộng
hai ảnh đo hiệu năng. Chiều rộng: **375, 390, 430, 768, 1440px**. Trạng thái:
danh sách, tìm kiếm, bộ lọc, lọc dự án, menu, chi tiết, sửa, chọn phương thức
thêm, form thủ công, bàn phím mô phỏng, quét QR, xem trước import, trống và nhãn
dài. Mỗi lần chụp đều kiểm tra `scrollWidth <= innerWidth`.

| Theme | Danh sách / xem / sửa / form / trống | Thao tác / lọc / bàn phím / QR / import |
| --- | --- | --- |
| Tối | [Ma trận ảnh](matrix-dark-screens.webp) | [Ma trận ảnh](matrix-dark-controls.webp) |
| Sáng | [Ma trận ảnh](matrix-light-screens.webp) | [Ma trận ảnh](matrix-light-controls.webp) |

Playwright chạy Chromium headless. Bàn phím được mô phỏng bằng viewport cao
500px; không phải kiểm tra Safari hoặc thiết bị iPhone thật. Camera dùng môi
trường không có phần cứng camera nên ảnh scanner thể hiện trạng thái mở camera;
việc dừng track được kiểm tra bằng lifecycle/unmount và background lock, không
phải bằng camera vật lý. Ảnh PNG đầy đủ ở `/tmp/opencode/task-11-7-3/{before,after}`.

## Hiệu năng

Đo trên Chromium headless với đồng hồ giả cố định, dữ liệu tổng hợp:

| Số tài khoản | Thời gian sẵn sàng | HMAC khởi tạo | HMAC sau 3 lần focus cùng bước | HMAC sau đổi bước + lùi đồng hồ | Clock scheduling | setInterval |
| --- | --- | --- | --- | --- | --- | --- |
| 50 | 528ms | 50 | 50 (không tăng) | 150 | 7 | 0 |
| 500 | 991ms | 500 | 500 (không tăng) | 1500 | 7 | 0 |

Một timer dùng chung cho mọi tài khoản; số lần lên lịch không phụ thuộc số tài
khoản. Khi document bị ẩn, đồng hồ và mã hiển thị được xóa; khi quay lại, mã được
tạo theo bước thời gian hiện tại.

## Kiểm chứng

- Unit tests: **366/366 PASS**, 0 fail/skip/cancel.
- TypeScript `npx tsc --noEmit`: PASS.
- ESLint `src tests scripts`: PASS.
- `npm audit --omit=dev --audit-level=high`: **0 vulnerabilities**.
- Production build Next.js 16.4.6 + PWA: PASS.
- Security smoke HTTPS cô lập: **PASS**. Bao gồm import QR ảnh, clipboard bị từ
  chối, mã hóa/CAS, sửa giữ nguyên secret/ID/metadata/membership/relationship,
  SHA-256 + 8 chữ số + chu kỳ 60 giây, copy chỉ chữ số thô, ngữ cảnh project và
  service group, import chọn lọc, chống trùng/xung đột, backup/offline, khóa khi
  chuyển nền và revision conflict.
- Authenticator HTTPS smoke: PASS (masked edit, exact credential/metadata/
  membership/link preservation, SHA-256/8 digits/60s, raw copy and denial,
  project/group context, selected import, duplicate/conflict protection,
  encrypted CAS and cleanup).
- Visual QA: **142 ảnh PASS**, không tràn ngang; security smoke xác nhận console
  sạch. OTP mobile 28–32px, OTP chi tiết 36–40px, icon provider 40–44px, không
  lồng card.
- Không thay dependency, schema, protocol, khóa mã hóa hay dữ liệu production.
  Fixture security smoke chỉ dùng RSA/JWT, mật khẩu và TOTP tổng hợp.

Chạy lại visual QA với Playwright cài ngoài dependency production:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/authenticator-visual.mjs after
```

## Giới hạn kiểm thử

- Chưa kiểm tra trên iPhone/Safari, Android/Chrome thật, Firefox hay screen
  reader. Đây là kiểm tra Chromium headless và viewport mô phỏng.
- Chưa kiểm tra camera vật lý, quyền camera thật, đèn flash hay QR in thực tế.
- Clipboard thành công/thất bại được kiểm tra bằng Chromium và mock từ chối;
  không kiểm tra mọi chính sách clipboard của từng hệ điều hành.
- Không có số liệu đo trên thiết bị yếu; thời gian 50/500 tài khoản chỉ mang tính
  tham chiếu trong môi trường headless.
- Không thay đổi hoặc xác minh dữ liệu production; mọi ảnh và smoke dùng fixture
  tổng hợp.

## File thay đổi

- `src/modules/authenticator/components/authenticator-workspace.tsx`: workspace,
  search, chip, filter sheet, add/import/editor orchestration.
- `src/modules/authenticator/components/authenticator.css`: giao diện scoped,
  token sáng/tối, sheet, form, QR, import và responsive.
- `src/modules/authenticator/components/otp-display.tsx`,
  `account-row.tsx`, `account-detail.tsx`, `account-actions.tsx`,
  `authenticator-links.tsx`, `account-form.tsx`: OTP, hàng, chi tiết, menu,
  liên kết và form.
- `src/modules/authenticator/components/import-panel.tsx`,
  `qr-camera.tsx`, `import/deduplicate.ts`: preview, chọn tài khoản, batch QR,
  lifecycle camera và chống trùng/xung đột.
- `src/modules/authenticator/utils/`: clock dùng chung, copy guard, format/filter/
  provider presentation.
- `src/components/vault/vault-workspace.tsx`, `private-item-ui.tsx`,
  `src/core/vault/use-vault.ts`: mount workspace, focus trap cho sheet lồng nhau
  và accessor session generation chỉ đọc.
- `src/core/vault/data.ts`: xóa tài khoản V3 dọn luôn service membership để
  không để lại liên kết nhóm treo; đây là lỗi thực tế được phát hiện khi kiểm
  thử xóa tài khoản đang thuộc nhóm dịch vụ.
- `tests/authenticator-ui.test.ts`, `tests/smart-linking.test.ts`,
  `scripts/authenticator-*.mjs`,
  `scripts/authenticator-fixture-vault.ts`, `scripts/authenticator-ui-fixture.tsx`:
  regression, HTTPS smoke và visual fixture.
- `scripts/security-smoke.mjs`, `scripts/unified-item-smoke.mjs`,
  `scripts/project-workspace-smoke.mjs`, `scripts/project-workspace-fixture.ts`:
  cập nhật selector và kiểm tra tích hợp, không nới lỏng assertion bảo mật.
