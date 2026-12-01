# TASK 11.7.5 — Biểu mẫu và chi tiết Credential

## Phạm vi

Thống nhất Create/Edit/Detail cho Passwords, API Keys, VPS & SSH, Environment
Variables, Secure Notes, Recovery Codes và Custom Items. Authenticator giữ nguyên
thiết kế. Các module tiếp tục dùng controller, registry, parser, generator và quan
hệ hiện có; lưu qua một candidate mã hóa với revision/CAS hiện có.

## Bằng chứng giao diện

Chromium dùng AppShell và controller fixture với dữ liệu tổng hợp. Ma trận đầy đủ
gồm 210 ảnh trước và 210 ảnh sau: bảy module × Create/Edit/Detail × năm viewport
(375, 390, 430, 768, 1440) × hai theme. Có thêm 170 ảnh trạng thái tương tác.
Repository lưu đủ 590 ảnh gốc ở mọi viewport/theme và 15 contact sheet. Baseline từ
`c2ecbabb5f86780142e8684cb15009e5199def98`, dùng bundle giữ lại trước chỉnh sửa.

| Module | Create trước / sau | Edit trước / sau | Detail trước / sau |
| --- | --- | --- | --- |
| Passwords | [Trước](screenshots/before/password-create-390-dark.png) / [Sau](screenshots/after/password-create-390-dark.png) | [Trước](screenshots/before/password-edit-390-dark.png) / [Sau](screenshots/after/password-edit-390-dark.png) | [Trước](screenshots/before/password-detail-390-dark.png) / [Sau](screenshots/after/password-detail-390-dark.png) |
| API Keys | [Trước](screenshots/before/api-key-create-390-dark.png) / [Sau](screenshots/after/api-key-create-390-dark.png) | [Trước](screenshots/before/api-key-edit-390-dark.png) / [Sau](screenshots/after/api-key-edit-390-dark.png) | [Trước](screenshots/before/api-key-detail-390-dark.png) / [Sau](screenshots/after/api-key-detail-390-dark.png) |
| VPS & SSH | [Trước](screenshots/before/ssh-create-390-dark.png) / [Sau](screenshots/after/ssh-create-390-dark.png) | [Trước](screenshots/before/ssh-edit-390-dark.png) / [Sau](screenshots/after/ssh-edit-390-dark.png) | [Trước](screenshots/before/ssh-detail-390-dark.png) / [Sau](screenshots/after/ssh-detail-390-dark.png) |
| ENV | [Trước](screenshots/before/environment-create-390-dark.png) / [Sau](screenshots/after/environment-create-390-dark.png) | [Trước](screenshots/before/environment-edit-390-dark.png) / [Sau](screenshots/after/environment-edit-390-dark.png) | [Trước](screenshots/before/environment-detail-390-dark.png) / [Sau](screenshots/after/environment-detail-390-dark.png) |
| Secure Notes | [Trước](screenshots/before/note-create-390-dark.png) / [Sau](screenshots/after/note-create-390-dark.png) | [Trước](screenshots/before/note-edit-390-dark.png) / [Sau](screenshots/after/note-edit-390-dark.png) | [Trước](screenshots/before/note-detail-390-dark.png) / [Sau](screenshots/after/note-detail-390-dark.png) |
| Recovery Codes | [Trước](screenshots/before/recovery-create-390-dark.png) / [Sau](screenshots/after/recovery-create-390-dark.png) | [Trước](screenshots/before/recovery-edit-390-dark.png) / [Sau](screenshots/after/recovery-edit-390-dark.png) | [Trước](screenshots/before/recovery-detail-390-dark.png) / [Sau](screenshots/after/recovery-detail-390-dark.png) |
| Custom Items | [Trước](screenshots/before/custom-create-390-dark.png) / [Sau](screenshots/after/custom-create-390-dark.png) | [Trước](screenshots/before/custom-edit-390-dark.png) / [Sau](screenshots/after/custom-edit-390-dark.png) | [Trước](screenshots/before/custom-detail-390-dark.png) / [Sau](screenshots/after/custom-detail-390-dark.png) |

Các liên kết trên mở mẫu tối 390px. Ảnh gốc có tên
`{module}-{create|edit|detail}-{375|390|430|768|1440}-{dark|light}.png`
trong thư mục [trước](screenshots/before) / [sau](screenshots/after).
Module lần lượt là `password`, `api-key`, `ssh`, `environment`, `note`, `recovery`,
`custom`. Thư mục [trạng thái](screenshots/states) lưu đủ hai theme/năm viewport.

Ảnh trạng thái: [lỗi bắt buộc](screenshots/states/required-error-390-dark.png),
[provider tùy chỉnh](screenshots/states/custom-provider-390-dark.png),
[chọn nhiều Project](screenshots/states/project-multiselect-390-dark.png),
[nhóm dịch vụ](screenshots/states/service-group-390-dark.png),
[chọn liên kết](screenshots/states/linked-picker-390-dark.png),
[nội dung dài](screenshots/states/advanced-long-390-dark.png),
[giữ bản nháp khi hủy](screenshots/states/dirty-retained-390-dark.png),
[viewport thấp](screenshots/states/keyboard-viewport-390-dark.png),
[chi tiết dùng chung](screenshots/states/shared-detail-390-dark.png),
[sheet thao tác](screenshots/states/action-sheet-390-dark.png),
[ENV Raw](screenshots/states/env-raw-390-dark.png),
[ENV Variables](screenshots/states/env-variables-390-dark.png) và
[lưu lỗi giữ dữ liệu](screenshots/states/failed-save-retained-390-dark.png).

Kết quả ma trận: [trước](screenshots/before/result.json),
[sau](screenshots/after/result.json), [trạng thái](screenshots/states/result.json).
Đã xem contact sheet của toàn bộ ma trận ở hai theme:

| Viewport | Trước | Sau | Trạng thái bổ sung |
| --- | --- | --- | --- |
| 375 | [Ảnh](contact-sheets/before-375.jpg) | [Ảnh](contact-sheets/after-375.jpg) | [Ảnh](contact-sheets/states-375.jpg) |
| 390 | [Ảnh](contact-sheets/before-390.jpg) | [Ảnh](contact-sheets/after-390.jpg) | [Ảnh](contact-sheets/states-390.jpg) |
| 430 | [Ảnh](contact-sheets/before-430.jpg) | [Ảnh](contact-sheets/after-430.jpg) | [Ảnh](contact-sheets/states-430.jpg) |
| 768 | [Ảnh](contact-sheets/before-768.jpg) | [Ảnh](contact-sheets/after-768.jpg) | [Ảnh](contact-sheets/states-768.jpg) |
| 1440 | [Ảnh](contact-sheets/before-1440.jpg) | [Ảnh](contact-sheets/after-1440.jpg) | [Ảnh](contact-sheets/states-1440.jpg) |

Trong contact sheet before/after: mỗi hàng là một module, ba cột đầu là
Create/Edit/Detail tối, ba cột sau là Create/Edit/Detail sáng. Với 768/1440px,
vùng xám bổ sung chỉ để giữ cùng kích thước ô contact sheet, không thuộc ứng dụng.
Bundle fixture tạm nằm tại `/tmp/opencode/task-11-7-5/{before,after,states}` trong
môi trường QA; toàn bộ ảnh và kết quả JSON đã lưu bền vững trong repository.

Để chạy lại ma trận sau/trạng thái, dùng `node scripts/credential-visual.mjs after`
và `node scripts/credential-visual.mjs states`. Runner cần Chromium tại
`/usr/bin/google-chrome` và Playwright: đặt `PLAYWRIGHT_MODULE` tới entry module đã
cài (mặc định của máy QA là `/tmp/opencode/pw/node_modules/playwright/index.mjs`).
Không ghi đè baseline bằng source mới. Bộ before hiện tại được chụp từ bundle cũ
với `REUSE_BASELINE=1 FULL_MATRIX=1 node scripts/credential-visual.mjs before`.

## Thay đổi chính

- Header Hủy/Tiêu đề/Lưu, nhóm trường, phần nâng cao thu gọn; picker tìm kiếm
  provider/Project/nhóm/liên kết; lỗi có focus/scroll. Khóa submit lặp và giữ bản
  nháp khi lưu thất bại.
- Chi tiết thống nhất nhận diện, trạng thái, hàng có copy, quan hệ và sheet thao
  tác. Secret mặc định che; phản hồi copy được kiểm tra lại theo phiên.
- Project/nhóm/liên kết nằm trong cùng candidate; giữ ID và quan hệ đã có. Tách
  bộ đếm phiên khỏi bộ đếm thao tác để commit không bị hiểu nhầm là đổi phiên.
- ENV giữ Raw/Variables lossless, chặn lưu khi chưa áp dụng Raw/biến đang sửa.
  Custom field giữ giá trị khi đổi loại không tương thích, xác nhận thao tác xóa.
- Không thay Schema V3, Protocol 4, backend, hạ tầng hay production ENV. Không gọi
  provider để xác minh, không tải favicon từ xa, không lưu bản nháp plaintext.

## Kiểm tra

- Ma trận Chromium: 210 ảnh trước, 210 ảnh sau; 170 ảnh trạng thái. Assertions
  kiểm tra lỗi JavaScript, tràn trang/dialog, picker, dirty dismiss, ENV Raw /
  Variables, và giữ nguyên dữ liệu khi save thất bại.
- `npm test`: PASS, 377/377; 0 fail, 0 cancel, 0 skip.
- `npx tsc --noEmit`, `npx eslint src tests scripts`: PASS.
- `npm audit --omit=dev`: PASS, 0 vulnerabilities.
- `npm run build`: PASS, gồm TypeScript và tạo bản production sau sửa session/reset ENV.
- `npm run security:smoke`: PASS toàn bộ trên source cuối, gồm tải/khôi phục backup
  `.vault` và assertion đóng toàn bộ dialog sau lưu.
- HTTPS smoke dùng RSA/JWT và database HTTPS Hrana in-memory cô lập: kiểm tra
  một encrypted revision/CAS, giữ credential bytes, shared Project, liên kết hai
  chiều, clipboard denial/retry, duplicate/delete, lock nền, backup/restore,
  CSP/CSRF và không có plaintext secret trong storage/network.
- Assertions bổ sung kiểm tra pending ENV không bị mất khi chuyển Raw; “Hủy thay
  đổi” xóa cả ô biến nháp; mở Raw không sửa không tạo dirty prompt.
- Test vòng đời chạy mã hook thật với hook slots và browser/storage IO giả lập:
  hai commit liên tiếp giữ session identity; lock, mở lại và unmount thay identity.
  Crypto được giả lập trong test này; HTTPS smoke kiểm tra mã hóa/CAS thật.

## Lỗi đã chẩn đoán trong QA

1. Unit renderer Node không nhận import CSS trực tiếp từ component. Chuyển CSS
   dùng chung sang root layout và fixture entry; không bỏ kiểm thử render.
2. Thông báo save lỗi nằm dưới vùng nhìn: tự cuộn/focus tới lỗi và giữ nguyên
   credential nhập có khoảng trắng.
3. Guard mới dùng bộ đếm operation như session khiến save thành công bị báo lỗi
   và form không đóng. Tách session counter, giữ operation counter/CAS hiện có;
   HTTPS smoke sau sửa đã qua lưu shared item và toàn bộ luồng còn lại.
4. Sửa selector smoke theo header/sheet mới và số dòng preview Recovery. Giữ các
   assertion nghiệp vụ, encrypted revision, dữ liệu/quan hệ; không skip gate.
5. ENV discard cần reset cả state của VariablesEditor; đã bổ sung assertion ở
   năm viewport, cả hai theme. SSH detail bỏ hàng thông tin trùng lặp.
6. Một lượt HTTPS timeout khi chờ file backup. Bổ sung xác nhận yêu cầu download
   ở UI và thu sự kiện download của browser, không thay logic backup hoặc nới
   điều kiện file hoàn tất. Lượt chạy lại PASS cả download và restore; nguyên
   nhân timeout gián đoạn chưa tái hiện được, không khẳng định đã sửa lỗi sản phẩm.

## Commit và deployment

- Commit triển khai: `6d09a77e15ba461ddaff3944a61844441f0e3cef`.
- Thông điệp: `refactor(ui): unify credential forms and premium item detail experience`.
- Đã push `main` không force; remote xác nhận nhận commit.
- GitHub Actions: [ToolNet Vault CI #46595780439](https://github.com/ToolNetWorks/toolnet-vault/actions/runs/46595780439)
  **SUCCESS** trên đúng SHA; hoàn tất ngày 01/12/2026 lúc 07:09:24 UTC.
  Cả ba job đều success: Test/lint/typecheck/build, Dependency security audit,
  Production HTTPS security smoke.
- Vercel: [deployment CcqQKoDwDbGJajLj7KhuhQRewTMa](https://vercel.com/toolnet/toolnet-vault/CcqQKoDwDbGJajLj7KhuhQRewTMa)
  **SUCCESS**, GitHub status `Vercel` xác nhận “Deployment has completed” trên
  đúng SHA lúc 07:08:09 UTC ngày 01/12/2026.
- Xác minh deployment dựa trên status tích hợp Vercel của commit; không đăng nhập
  hay thực hiện CRUD với dữ liệu Vault production. HTTPS smoke dùng môi trường
  production build cô lập, không phải kiểm thử dữ liệu thật trên deployment.
- Kết quả CI/deployment ở trên áp dụng cho commit triển khai. Commit tiếp theo
  chỉ cập nhật báo cáo này, không đổi source, test hay cấu hình triển khai.
- Không tạo tag/release; không đổi backend, hạ tầng hoặc production ENV.

## Giới hạn

Viewport Chromium và fixture không thay thế thiết bị vật lý. Chưa kiểm tra iOS
Safari/Android thật, bàn phím hệ điều hành, safe-area vật lý hoặc clipboard trên
thiết bị thật. Không tuyên bố QA real-device. Clipboard đã giao cho hệ điều hành
không thể thu hồi chỉ bằng guard JavaScript khi phiên thay đổi.
