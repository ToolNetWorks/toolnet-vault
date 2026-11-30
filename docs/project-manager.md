# Project Manager & Project Workspace — TASK 11.2

Projects nằm trong **Kho lưu trữ → Projects**, dùng cùng Vault session và App
Shell hiện có. Chuyển tab nội bộ không yêu cầu mở khóa lại. Chỉ Vault đã được
migrate sang V3 mới có thể quản lý Projects; TASK 11.2 không bật cờ ghi hoặc
chạy migration production. Quy trình kích hoạt riêng ở
[project-migration.md](project-migration.md).

## Danh sách và thông tin Project

Danh sách có biểu tượng cục bộ, tên, số mục và các dịch vụ. Ghim, yêu thích và
lưu trữ có trong menu chi tiết; bộ lọc nằm trong sheet. Có tìm kiếm theo tên/mô tả/URL; sắp xếp theo tên, cập nhật
hoặc số mục, ưu tiên Project đã ghim. Các nhóm gồm tất cả, đã ghim, đang hoạt
động, đã lưu trữ và mục chưa thuộc Project; có lọc yêu thích riêng.

Tạo Project chỉ cần tên. Mô tả tùy chọn, biểu tượng chọn bằng lưới icon cục bộ,
màu nhận diện chọn trực tiếp; repository và website nằm trong phần thu gọn.
Form có thanh Hủy / tiêu đề / Lưu và switch ghim. Xem ảnh và kiểm chứng
[TASK 11.7.1](qa/task-11-7-1/README.md). URL chỉ cho phép HTTP(S) không chứa credentials.
Đổi tên không đổi ID hoặc membership. Lưu trữ có thể khôi phục; xóa yêu cầu
xác nhận và chỉ xóa Project/membership, giữ nguyên mọi mục trong Vault.

## Workspace và tám loại dữ liệu

Chi tiết hiển thị các mục theo loại dữ liệu hoặc nhóm dịch vụ có ID ổn định. Nhóm có
thể thu gọn; nhóm trống mặc định ẩn, có tùy chọn hiện khi xem theo loại. Hỗ trợ
Password, Authenticator, API Key, SSH, Environment, Secure Note, Recovery Codes
và Custom Item. Không hiển thị schema/revision trong chi tiết Project.

TASK 11.3 bổ sung [quản lý nhóm và liên kết thông minh](smart-linking.md), gồm
nhóm dùng chung nhiều Projects và tách riêng các tài khoản cùng nhà cung cấp.

**Thêm mục** mở Bottom Sheet chọn loại, sau đó tái sử dụng form của module
tương ứng. Project hiện tại được chọn sẵn, không nhập lại chuỗi tên Project
legacy. ENV điền sẵn projectName nhưng vẫn giữ trường metadata của file ENV.
Item và membership theo ID được lưu bằng một encrypted commit. Lưu, đóng và
xóa item đều trở lại workspace hiện tại. Mở mục liên quan từ chi tiết Password
hoặc Recovery Codes cũng giữ ngữ cảnh Project.

## Liên kết và mục dùng chung

**Liên kết mục có sẵn** tìm trong toàn Vault theo metadata, lọc theo loại và
chọn nhiều mục. Các lựa chọn được giữ khi thay đổi từ khóa hoặc bộ lọc. Mục
đã liên kết được đánh dấu; bỏ chọn để gỡ liên kết. Lưu cả tập thay đổi bằng
một encrypted commit, không sao chép hay chỉnh sửa credentials.

Mục dùng trong nhiều Projects có badge số lượng và sheet liệt kê các Project
đó, bao gồm Project đã lưu trữ. Chỉnh sửa luôn cập nhật item gốc theo ID nên
mọi Project dùng chung thấy thay đổi. Gỡ liên kết chỉ xóa membership hiện tại;
xóa item bằng form chi tiết xóa item gốc khỏi toàn Vault, có xác nhận.

## Session, bảo mật và phạm vi

- Tất cả ghi qua Vault Controller và commit mã hóa hiện có, kiểm tra session,
  busy, generation và revision CAS. Xung đột revision khóa Vault để tải lại.
- Secret mặc định bị che; Authenticator detail dùng SecretField để che secret.
  Tìm kiếm không tìm giá trị secret, nội dung note, ENV value hoặc recovery code.
- Draft, reveal và sheet bị xóa khi khóa/chuyển ứng dụng. Project location chỉ
  giữ trong bộ nhớ của session đang mở, không lưu metadata plaintext.
- UI hỗ trợ Light/Dark/System, màn hình iPhone, icon/monogram cục bộ; không tải
  favicon/logo ngoài hoặc gọi API dịch vụ.
- Import wizard V2 bị chặn trên Vault V3 để tránh thay payload chứa Projects
  bằng payload item-only. Backup mã hóa vẫn bảo toàn Projects/relationships;
  xem [project architecture](project-architecture.md).
- Không có sample data trong ứng dụng, backend/table mới, tự bật production
  V3 hoặc phạm vi TASK 11.3 trở đi. Dữ liệu giả chỉ nằm trong test/smoke.

## Kiểm chứng

`tests/project-manager.test.ts` kiểm tra tám loại, nhóm loại/dịch vụ, ID ổn định
khi trùng tên, bulk link/unlink nguyên tử, shared edit, archive/delete giữ item,
unassigned/search/filter/sort, session/busy/write failure và encrypted round trip.

`npm run security:smoke` chạy production build cách ly và HTTPS browser với DB
giả. Sau các kiểm tra V1/V2/protocol hiện có, harness bật protocol 4 **chỉ trong
fixture**, migrate dữ liệu giả rồi chạy Project CRUD, nhóm tám loại, search,
shared list/edit, bulk link/unlink, tạo item + membership, iPhone layout, chuyển
tab, background lock, hết hạn session và revision conflict. Harness kiểm tra payload gửi ra
không chứa metadata Project hoặc credentials plaintext.

Các lệnh kiểm tra toàn bộ: `npm test`, `npx tsc --noEmit`,
`npx eslint src tests scripts`, `npm audit --audit-level=high`, `npm run build`
và `npm run security:smoke`.
