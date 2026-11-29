# Custom Items & Password Generator

Giai đoạn 10.7 mở rộng `custom` hiện có trong Schema V2 và dùng lại Vault
Controller, revision check, encrypted commit và mixed-type backup. Không có API,
database hay service mới. `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE` tiếp tục ở trạng
thái hiện hành; rollout production phải được thực hiện riêng.

## Custom Items

- CRUD, nhân bản, favorite, local search/filter/sort và templates dựng sẵn cho
  tài khoản, API credential và máy chủ.
- Dynamic field types: `text`, `secret`, `password`, `URL`, `email`, `number`,
  `multiline`, `date`, `boolean` và `code`.
- Field ID ổn định sinh từ Web Crypto; nhãn hiển thị, key, sensitivity và order
  được lưu trong payload đã mã hóa. Legacy fields không có các thuộc tính mới
  vẫn đọc được: ID/label/order được materialize khi mở form sửa, không thay đổi
  dữ liệu lưu cho tới khi người dùng lưu.
- Mô tả mục và mã template được lưu tùy chọn để giữ metadata khi chỉnh sửa.
- Secret/password được che trong detail; người dùng phải xác nhận trước khi copy
  trường nhạy cảm. URL chỉ tạo liên kết với `http:`/`https:` và không có username
  hoặc password. Validator kiểm tra email, number, date và boolean.
- Search chỉ xét metadata, label/key và giá trị field không nhạy cảm. Secret không
  được đưa vào chuỗi tìm kiếm hoặc dòng danh sách.

## Password Generator

Generator chạy hoàn toàn trên client, chỉ dùng `crypto.getRandomValues` qua
`src/core/crypto/random.ts`. Chọn ký tự/vị trí dùng rejection sampling không
thiên lệch; không có `Math.random()`, network request hoặc secret analytics.
Các loại hỗ trợ: password, passphrase với wordlist offline, PIN, token/API secret
và UUID v4. Generator có thể điền password field hoặc Custom Item secret field.

Wordlist được phân phối theo giấy phép MIT; xem
`src/modules/password-generator/WORDLIST-LICENSE`.

Giá trị sinh tồn tại tạm trong state phía client và có thể được xóa khi trang bị
ẩn/chuyển nền. Clipboard chỉ được ghi khi người dùng nhấn nút sao chép.

## Kiểm tra

Regression tests dùng byte source giả định để kiểm thử tính lặp lại, ràng buộc
định dạng, validator, CRUD, tìm kiếm secret-safe và backup merge. Nguồn đó chỉ
dùng trong tests; runtime mặc định luôn là Web Crypto.
