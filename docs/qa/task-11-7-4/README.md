# TASK 11.7.4 — Vault Storage redesign

Đổi mới Storage Home, bảy danh mục, Tất cả, Yêu thích, Chưa thuộc Project và
Gần đây; giữ nguyên các form/detail hiện có và Vault Controller. TOTP tiếp tục ở
tab Authenticator riêng, nhưng vẫn có trong sheet Thêm mục mới. Storage V3 không
tạo nguồn quan hệ hoặc bản sao credential khác.

## Giao diện trước / sau

Ảnh dùng fixture tổng hợp và viewport Chromium 390px, theme tối. Ảnh trước lấy từ
baseline `ab576f5df73f4050adecf85967a35f9ebab15a61`; ảnh sau dùng AppShell và
Controller thật với dữ liệu giả.

| Màn hình | Trước | Sau |
| --- | --- | --- |
| Storage Home | ![Trước](before-home-390-dark.png) | ![Sau](after-home-390-dark.png) |
| Danh sách mật khẩu | ![Trước](before-passwords-390-dark.png) | ![Sau](after-passwords-390-dark.png) |

Ảnh bổ sung: [bộ lọc](filters-390-dark.png),
[menu thao tác](action-menu-390-dark.png),
[VPS & SSH](category-ssh-390-dark.png), [Gần đây](recent-390-dark.png).
PNG đầy đủ (162 ảnh) và `result.json` ở
`/tmp/opencode/task-11-7-4/after`; baseline ở
`/tmp/opencode/task-11-7-4/before`.

Đã kiểm tra 162 ảnh/state trên **375, 390, 430, 768, 1440px**, theme tối/sáng;
kiểm tra tràn ngang, kích thước hàng/nút, focus trap, các danh sách, sheet,
empty state và hành động. Đã xem lại ảnh Home, danh mục SSH, bộ lọc và action
sheet. Mô phỏng thêm viewport thấp 560px để kiểm tra form trên màn hình bàn phím.

## Hành vi và hiệu năng

- Một credential dùng chung xuất hiện một lần; số Project/group lấy từ
  membership hiện có. Gỡ membership không xóa credential; xóa vĩnh viễn có xác
  nhận và nêu rõ phạm vi.
- Tìm kiếm chỉ dùng metadata cho phép; không index mật khẩu, nội dung note, ENV
  key/value, custom secret hoặc TOTP seed. Recent IDs ở React state trong phiên;
  khóa/nền sẽ xóa query, filter, sheet, feedback và lịch sử gần đây.
- Copy kiểm tra khả năng dùng Vault và session generation; không render secret
  trong hàng hoặc feedback. Thêm/sửa/chi tiết vẫn đi qua các form hiện có.
- Dữ liệu giả ở 10/50/100/500/1.000 mục; thời gian ms đo trên Chromium headless
  cho render danh sách All, tìm một kết quả, lọc yêu thích và sắp xếp tên:

| Mục | Sẵn sàng | Tìm kiếm | Lọc | Sắp xếp |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 730 | 33 | 200 | 124 |
| 50 | 642 | 46 | 199 | 136 |
| 100 | 708 | 42 | 224 | 130 |
| 500 | 875 | 59 | 461 | 440 |
| 1.000 | 1.041 | 101 | 657 | 707 |

Đây là thời gian đo fixture/automation, không phải benchmark thiết bị thật.

## Kiểm chứng

- `npm test`: **374/374 PASS**, 0 fail/skip/cancel.
- `npx tsc --noEmit`: PASS.
- `npx eslint src tests scripts`: PASS.
- `npm audit --omit=dev --audit-level=high`: **0 vulnerabilities**.
- `npm run build`: PASS (Next.js 16.4.6, PWA assets được tạo).
- `node --import tsx --test tests/storage-workspace.test.ts`: **8/8 PASS**.
- `PLAYWRIGHT_MODULE=/tmp/opencode/pw/node_modules/playwright/index.mjs node scripts/storage-visual.mjs after`:
  **162 ảnh PASS**, 0 lỗi runtime và không tràn ngang; các kiểm tra chức năng
  bao gồm tạo bảy loại item, chuyển Authenticator, favorite/Recent, sửa membership,
  liên kết, duplicate/delete, Project prefill, copy masking và cleanup khi nền.
- `npm run security:smoke`: **PASS** (HTTPS cô lập; Storage entry-point regression,
  forms/navigation, Smart Linking, Authenticator, project/V3 workflow, khóa nền,
  CSRF, CAS, backup/import-export, không plaintext trong storage/network và
  browser console sạch).

## Giới hạn

Chưa kiểm tra iPhone/Safari, Android, screen reader hoặc clipboard trên thiết bị
thật. Visual QA là Chromium headless với kích thước viewport mô phỏng; không thay
đổi dữ liệu production. Security smoke dùng HTTPS cục bộ và dữ liệu tổng hợp.

## File thay đổi

- `src/components/storage/storage-workspace.tsx`,
  `legacy-storage-workspace.tsx`, `storage-workspace-v3.tsx`: tách đường V3 mới
  khỏi Storage V1/V2 và điều phối state/navigation.
- `storage-data.ts`, `storage-views.tsx`, `storage-sheets.tsx`, `storage.css`:
  model/search/filter/sort, Home/list/rows, action/add/membership sheets và UI
  responsive scoped.
- `src/components/vault/vault-workspace.tsx`: mount Storage V3, project routing,
  Authenticator routing và giữ return toolbar cho đường legacy.
- `scripts/storage-fixture-vault.ts`, `storage-ui-fixture.tsx`,
  `storage-visual.mjs`, `scripts/unified-item-smoke.mjs`,
  `tests/storage-workspace.test.ts`: synthetic fixtures và QA hồi quy.
- `docs/qa/task-11-7-4/`: báo cáo và ảnh đối chiếu trước/sau.
