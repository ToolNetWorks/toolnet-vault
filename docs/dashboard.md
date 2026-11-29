# Dashboard

Dashboard là màn hình `Tổng quan` của Vault đã mở khóa. Mọi số liệu được tính
trong trình duyệt từ dữ liệu mà Vault Controller đang giữ; không thêm backend,
bảng đếm hay dịch vụ theo dõi mới.

## Nội dung

- Tổng số mục, số lượng theo tám loại, mục yêu thích và danh sách cập nhật theo
  `updatedAt` (không phải lịch sử truy cập).
- Dung lượng JSON plaintext trong bộ nhớ và số mục được đối chiếu với giới hạn
  schema hiện tại. Đây không phải dung lượng ciphertext trên Turso.
- Trạng thái đồng bộ, revision và lần đồng bộ thành công gần nhất mà controller
  biết; trạng thái ngoại tuyến phản ánh kết nối trình duyệt.
- Snapshot ngoại tuyến chỉ được mô tả là snapshot mã hóa trên thiết bị. Chỉ
  Authenticator được cung cấp khi ngoại tuyến.
- Không tuyên bố backup đã thành công nếu ứng dụng không có metadata xác nhận;
  người dùng có thể mở Cài đặt để quản lý backup hiện có.

## Thao tác và tương thích

Các nút mở module, biểu mẫu và luồng import hiện có. Thao tác tạo item Schema V2
chỉ khả dụng khi Vault đang ở Schema V2 và cờ ghi hiện hành cho phép. Với Vault
V1, cần dùng luồng nâng cấp tường minh; Dashboard không tự migrate hoặc bật cờ
Schema V2 Write. Mọi thay đổi vẫn đi qua controller, kiểm tra revision và mã hóa
trước khi lưu.

Lựa chọn tab mặc định (Tổng quan, Authenticator, Kho lưu trữ hoặc tab gần nhất)
được lưu riêng trên thiết bị. Nó không thay đổi dữ liệu Vault hay thiết lập đồng
bộ.

## Giới hạn

Thống kê chỉ phản ánh dữ liệu trong phiên Vault hiện tại. Mục “gần đây” dựa trên
thời gian cập nhật do item cung cấp; không có telemetry hoặc lịch sử sử dụng.
Dashboard không phải bản kiểm toán bảo mật độc lập.
