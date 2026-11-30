# TASK 11.7.1 — Premium Project UI

Thiết kế lại danh sách, tạo và sửa dự án theo bố cục Apple Passwords/Linear.
Chỉ thay UI Projects và các primitive phục vụ trực tiếp. Giữ nguyên Schema V3,
Write Protocol 4, Vault Controller, mã hóa, Smart Linking, revision CAS và hạ tầng.

## CSS và bố cục đã sửa

- `.vault-form input` trước đây áp dụng `width: 100%`, `min-height: 43px` và
  `padding: 10px 12px` cho checkbox/radio, làm ô chọn lớn và đẩy nhãn sang phải.
  Selector mới loại checkbox/radio/range/file khỏi text field. Checkbox/radio
  có kích thước riêng 18px, không padding; switch dùng nút có trạng thái ARIA.
- Selector `input:not([type="checkbox"])` cuối globals.css cũng đã loại radio,
  range và file. Password/text input, textarea, select và choice control không
  còn dùng chung quy tắc chiều cao sai. Input của form dự án dùng 16px/48px.
- Bỏ thanh tìm toàn Vault bị lặp trên Projects; giữ một thanh tìm dự án.
  Ẩn topbar trùng tiêu đề trong Projects; nút cộng 44px ở bên phải.
- Bộ lọc và sắp xếp chuyển vào sheet. Danh sách chia nhóm đã ghim, tất cả và
  chưa phân loại; cả hàng mở dự án, tên dài rút gọn, icon 44px và provider monogram.
  Ghim/yêu thích/lưu trữ/xóa vẫn có trong menu chi tiết hiện tại.
- Form có Hủy / Dự án mới hoặc Sửa dự án / Lưu. Chỉ tên bắt buộc; mô tả tùy chọn,
  lưới 12 icon cục bộ, 6 chấm màu, nhóm URL thu gọn và switch ghim.
  Giá trị icon/màu cũ được giữ nếu người dùng không thay lựa chọn.
- Token sáng/tối chỉ áp dụng khi mở Projects. Dark dùng chính xác nền #101010,
  surface #1C1C1E, elevated #252527, chữ #F5F5F5/#A1A1AA và border #2C2C2E.
  Không dùng gradient, glow, glassmorphism hay `!important`.
- Sửa tràn ngang phát hiện qua ảnh 375px: cột grid dùng `minmax(0, 1fr)` và
  section dùng `min-width: 0`. Form cuộn phần nội dung, giữ thanh Lưu phía trên;
  có padding safe area và không hiển thị phím tắt desktop trên mobile Projects.

## Ảnh trước / sau

Dữ liệu hoàn toàn giả. Fixture dùng component Project thật và mô phỏng khung
App Shell; không truy cập credentials, Access hoặc database production.

| Màn hình | Trước | Sau |
| --- | --- | --- |
| Danh sách 390px, tối | [Ảnh](before-list-390-dark.webp) | [Ảnh](after-list-390-dark.webp) |
| Tạo dự án 390px, tối | [Ảnh](before-create-390-dark.webp) | [Ảnh](after-create-390-dark.webp) |
| Các trường tùy chọn / checkbox | [Ảnh lỗi cũ](before-advanced-390-dark.webp) | [Form mới](after-edit-390-dark.webp) |

Ảnh bổ sung: [icon picker](after-icons-390-dark.webp),
[color picker](after-colors-390-dark.webp), [bộ lọc](after-filters-390-dark.webp),
[trạng thái trống](after-empty-390-dark.webp),
[desktop sáng](after-list-1440-light.webp).

Đã chụp và xem lại **80 ảnh sau thay đổi**: 8 trạng thái × 5 chiều rộng × 2 theme.
Chiều rộng: **375, 390, 430, 768, 1440px**. Trạng thái: danh sách trống, danh sách
có dữ liệu, tạo, sửa, icon picker, color picker, sheet bộ lọc và viewport bàn phím.

| Theme | Danh sách / form / icon | Màu / bàn phím / sửa / bộ lọc |
| --- | --- | --- |
| Tối | [Ma trận ảnh](matrix-dark-screens.webp) | [Ma trận ảnh](matrix-dark-controls.webp) |
| Sáng | [Ma trận ảnh](matrix-light-screens.webp) | [Ma trận ảnh](matrix-light-controls.webp) |

Playwright chạy Chromium; bàn phím được mô phỏng bằng viewport cao 500px.
Đây là kiểm tra trình duyệt tự động, không phải kiểm tra Safari trên thiết bị thật.
Ảnh PNG đầy đủ ở `/tmp/opencode/task-11-7-1/{before,after}`.

## Kiểm chứng

- Visual QA: PASS cho toàn bộ ma trận, không tràn ngang, input 16px, chỉ một
  trường bắt buộc, không select icon/màu native; checkbox/radio 18×18px.
- Tạo bằng tên, chọn icon/màu, ghim, lưu và mở sửa giữ giá trị: PASS.
- Tìm kiếm, lọc yêu thích, sắp xếp và nút Lưu khi viewport thu nhỏ: PASS.
- TypeScript và ESLint (`src tests scripts`): PASS.
- Production build: PASS.
- Security smoke HTTPS cô lập: PASS; bao gồm CRUD Projects, 8 loại dữ liệu,
  liên kết/chia sẻ, chuyển tab giữ session, background lock, revision conflict,
  dữ liệu mã hóa trên network và browser console sạch.
- Toàn bộ unit tests: **349/349 PASS**, không fail, skip hoặc cancel.

Chạy lại visual QA với Playwright được cài ngoài dependency production:

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/project-ui-visual.mjs
```

`scripts/project-ui-fixture.tsx` chỉ được bundle bởi script QA; không có route
fixture hay dữ liệu mẫu trong ứng dụng production.

## File thay đổi

- `src/app/globals.css`: sửa selector gốc và style Projects có phạm vi.
- `src/components/vault/private-item-ui.tsx`: thêm tùy chọn navigation/className;
  mặc định sheet của các module hiện tại được giữ nguyên.
- `src/components/vault/vault-workspace.tsx`: bỏ thanh tìm kiếm trùng của Projects.
- `src/modules/projects/components/project-workspace.tsx`: danh sách và filter sheet.
- `src/modules/projects/components/project-form.tsx`: form tạo/sửa mới.
- `src/modules/projects/components/project-icon.tsx`: icon và palette cục bộ.
- `src/modules/projects/components/project-switch.tsx`: switch truy cập bằng bàn phím.
- `src/modules/projects/components/project-filter-group.tsx`: chọn bộ lọc, hỗ trợ phím mũi tên.
- `scripts/project-workspace-smoke.mjs`, `scripts/security-smoke.mjs`: cập nhật selector
  theo UI mới, giữ các assertion bảo mật và business flow hiện có.
- `scripts/project-ui-fixture.tsx`, `scripts/project-ui-visual.mjs`: fixture và visual QA.
- Thư mục này: báo cáo và ảnh minh chứng.
