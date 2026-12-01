# Changelog

## 1.2.0 — 2026-12-01

- Hoàn tất audit UI/UX sau các TASK 11.7.1–11.7.6, bổ sung ma trận 320–1440px,
  Light/Dark/System, viewport thấp, điều hướng bàn phím và WebKit.
- Thêm nút mở Global Search trên các trang chính Projects, Authenticator,
  Vault Storage và Settings; giữ Ctrl/Cmd+K và tìm kiếm metadata cục bộ.
- Bộ lọc tìm kiếm mobile dùng input 16px, vùng chạm 44px; dialog theo visual
  viewport, cuộn kết quả đang chọn và công bố lựa chọn qua combobox accessible.
- Copy từ nhóm dịch vụ kiểm tra cùng session generation sau khi clipboard trả
  về; không báo thành công cho phiên đã đổi.
- Sửa tràn ngang phần nhập nhiều Recovery Codes, cỡ chữ input Authenticator
  bị global CSS ghi đè và input thêm biến ENV trong màn hình chi tiết.
- Tránh render lại toàn bộ danh sách Storage khi mở chi tiết/menu; cập nhật
  dữ liệu vẫn render danh sách mới. Benchmark trước/sau nằm trong báo cáo QA.
- Giữ Schema V3, write protocol 4, crypto/KDF, giới hạn 1.000 mục/2 MiB,
  original IDs/relationships và offline chỉ Authenticator.

## 1.1.0

Project workspace, Smart Linking/service groups, Projects-first navigation,
unified forms/details, migration và integration/security regression.
Xem [release V1.1.0](docs/release-v1.1.0.md) để biết lịch sử rollout.
