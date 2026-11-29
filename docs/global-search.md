# Tìm kiếm toàn cục

Global Search tìm kiếm cục bộ trong metadata của các mục trong Vault đang mở.
Mở bằng nút tìm kiếm hoặc `Ctrl+K` / `⌘K`; có thể lọc theo loại, project,
category, tag và mục yêu thích. Kết quả được xếp hạng theo tiêu đề và trường
metadata, giới hạn hiển thị 50 mục và điều hướng tới module tương ứng.

## Trường được tìm

- Authenticator: issuer, account, category, project, tags.
- Password: title/service, username, email, website, category, project, tags.
- API Key: title/provider/key name, environment, category, project, tags.
- VPS & SSH: tên máy chủ, host/địa chỉ, username, provider, region, OS và
  metadata phân loại.
- Environment: tên project/service, environment, tên file/đường dẫn và tên biến.
  Parser chỉ đọc tên biến; không lập chỉ mục giá trị.
- Secure Notes: title, category, project, tags; không tìm thân ghi chú.
- Recovery Codes: title, provider/service, account, username/email và metadata.
  Mã recovery không được tìm.
- Custom Items: title, category, project, tags và nhãn/key của trường. Giá trị
  trường không được tìm.

Trường bí mật như mật khẩu, API token, SSH private key/passphrase, nội dung ENV,
nội dung ghi chú và recovery code không được đưa vào index, kết quả, log hay
request tìm kiếm. Index chỉ sống trong bộ nhớ trình duyệt và được tạo từ dữ liệu
của phiên hiện tại; không gửi query hay dữ liệu tìm kiếm tới dịch vụ bên ngoài.

Kết quả chỉ hiển thị tiêu đề và metadata phù hợp. Chọn kết quả sẽ mở danh sách
hoặc mục trong module gốc; nếu item đã bị xóa, màn hình báo mục không còn tồn tại.
