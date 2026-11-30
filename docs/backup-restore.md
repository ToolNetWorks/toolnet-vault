# Backup, Restore và Master Password

Mục **Sao lưu và bảo mật** xuất hiện dưới danh sách Authenticator sau khi mở
khóa Vault. Ba thao tác chạy trên trình duyệt và dùng cơ chế revision hiện có.
File backup và mật khẩu của file không được gửi lên server để giải mã.

## Xuất backup

1. Mở **Xuất bản sao mã hóa** và chọn **Chuẩn bị backup mới**.
2. Chờ ứng dụng kiểm tra revision và đọc envelope đã lưu mới nhất.
3. Chọn **Tải file .vault**, rồi kiểm tra file trong thư mục tải về.

File có định dạng `toolnet-vault-backup`, version 1, thời gian xuất và envelope
AES-256-GCM/Argon2id. Không chứa Master Password, khóa AES, tên tài khoản hay
Secret Key dạng plaintext. File dùng Master Password tại thời điểm sao lưu.
Giữ file ngoài thư mục project và thử khôi phục trước khi phụ thuộc vào nó.

Với Vault V3, backup mã hóa giữ Projects, quan hệ và nhóm dịch vụ. Xuất theo
mục/Project giới hạn tham chiếu theo tập được chọn; restore remap ID xung đột và
giữ nhóm cùng nhà cung cấp tách biệt. Ghi payload có nhóm dịch vụ yêu cầu cờ
smart linking và server protocol 4; xem [smart-linking.md](smart-linking.md).

## Khôi phục

Nếu database trống, tạo Vault mới bằng Master Password mới trước. Sau đó mở
**Khôi phục bản sao**, chọn file `.vault` và nhập mật khẩu của file backup.
Mật khẩu backup có thể khác Master Password của Vault đang mở.

Dữ liệu giải mã được kiểm tra trước khi hợp nhất. Vault trống nhận toàn bộ tài
khoản hợp lệ. Khi đã có dữ liệu, ứng dụng đối chiếu ID hoặc cặp nhà cung cấp và
tài khoản (bỏ khoảng trắng ở đầu/cuối và không phân biệt hoa/thường). Tài khoản có
cùng secret và cấu hình TOTP được tính là trùng; cùng danh tính nhưng khác
secret, thuật toán, số chữ số hoặc chu kỳ được báo xung đột và giữ nguyên mục
đang có. Kết quả hiển thị số mục thêm, trùng và xung đột.

Chỉ khi có mục mới, dữ liệu hợp nhất mới được mã hóa bằng khóa của Vault hiện
tại rồi ghi với revision dự kiến. Vượt giới hạn 1.000 tài khoản sẽ hủy toàn bộ
thao tác. Nếu ghi bị từ chối hoặc kết quả ghi không xác định, Vault khóa để lần
mở tiếp theo đọc lại trạng thái thực tế từ server.

## Đổi Master Password

Nhập mật khẩu hiện tại, mật khẩu mới và xác nhận. Mật khẩu mới phải khác mật
khẩu hiện tại, có ít nhất 12 ký tự và không quá 1.024 byte UTF-8. Ứng dụng kiểm
tra revision, giải mã bằng mật khẩu hiện tại, tạo salt và khóa AES mới, rồi mã
hóa lại toàn bộ dữ liệu. Bản sao offline của thiết bị hiện tại được xóa trước
khi ghi envelope mới. Nếu không xóa được snapshot thì không ghi khóa mới.

Thành công sẽ khóa Vault và yêu cầu mở lại bằng mật khẩu mới. Nếu bước ghi
thất bại sau khi đã xóa snapshot, cần mở khóa để đọc trạng thái server rồi tải
lại bản sao offline. Sau khi đổi thành công, xuất backup mới và cập nhật
snapshot trên từng thiết bị.

File backup cũ và snapshot trên thiết bị khác vẫn giải mã được bằng mật khẩu
cũ. Đổi Master Password không thu hồi những bản sao đó. Restore cũng không tự
cập nhật snapshot; chọn **Cập nhật bản sao** sau khi khôi phục thành công.

## Kiểm tra

```bash
npm test
npx tsc --noEmit
npx eslint src tests
npm run build
```

Bộ test bao gồm backup mã hóa, từ chối mật khẩu sai, kiểm tra định dạng/kích
thước file, hợp nhất không ghi đè, giới hạn tài khoản và đổi khóa. Kiểm tra
trình duyệt dùng dữ liệu giả cùng API mô phỏng có kiểm tra revision; không xác
nhận triển khai Turso/Cloudflare production hay việc lưu file trên iOS thật.
