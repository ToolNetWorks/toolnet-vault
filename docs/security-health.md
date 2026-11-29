# Security Health

Security Health là các gợi ý cục bộ, không phải chứng nhận hay kiểm toán bảo mật.
Phân tích chạy trong trình duyệt trên dữ liệu phiên đã mở; không gửi credential
đến dịch vụ kiểm tra rò rỉ, không dùng API provider và không ghi plaintext vào
log. Kết quả cảnh báo chỉ giữ ID, tiêu đề và lý do/trạng thái cần thiết để mở
item.

## Kiểm tra

- Password: heuristic về độ dài, mẫu ký tự lặp/tuần tự và so sánh với tên tài
  khoản/dịch vụ; phát hiện trùng lặp bằng so sánh chính xác trong bộ nhớ. Không
  chuẩn hóa secret để kết luận trùng và không kiểm tra password breach.
- API Keys và máy chủ: ngày hết hạn/gia hạn dựa trên ngày do người dùng lưu và
  ngưỡng cục bộ của module.
- Recovery Codes: số mã chưa dùng, nhóm gần hết/hết và liên kết Password/TOTP
  không còn đích.
- VPS: tổng chi phí tháng/năm chỉ cộng các giá trị hợp lệ cùng tiền tệ; không
  quy đổi ngoại tệ hoặc gọi dịch vụ tỷ giá.

Không có plaintext nào được render trong cảnh báo. Chọn một cảnh báo sẽ mở item
liên quan; nội dung nhạy cảm tiếp tục tuân theo màn hình chi tiết và xác nhận
hiện có của module. Heuristic có thể bỏ sót rủi ro hoặc gắn cờ nhầm, vì vậy hãy
xem lại thông tin gốc trước khi hành động.
