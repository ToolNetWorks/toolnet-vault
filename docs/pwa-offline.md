# PWA và chế độ ngoại tuyến

ToolNet Vault dùng manifest ở `/manifest.webmanifest`, icon két sắt trắng trên
nền đen và chế độ `standalone`. Giao diện online và offline đều theo Dark/Light
Mode của hệ điều hành.

## Tạo tài nguyên

`npm run pwa:build` tạo icon PNG (180, 192, 512 và maskable 512), đóng gói engine
offline thành một file JavaScript, rồi tạo `/vault-sw.js`. Version cache được
băm từ nội dung HTML, CSS, JavaScript, icon dùng trong shell và mã Service Worker.
`npm run dev` và `npm run build` tự chạy bước này trước khi khởi động Next.js.
Sau khi sửa engine trong một phiên dev đang chạy, chạy lại `npm run pwa:build`.

## Cài trên iPhone/iPad

1. Triển khai ứng dụng qua HTTPS tại `vault.toolnet.tech`.
2. Mở Safari, truy cập ứng dụng và đăng nhập qua Cloudflare Access.
3. Chọn **Chia sẻ → Thêm vào màn hình chính → Thêm**.
4. Mở Vault từ màn hình chính, đăng nhập và mở khóa bằng Master Password.
5. Trong **Truy cập ngoại tuyến**, chọn **Tải bản sao** và chờ thông báo thành công.
6. Khi mất Internet, mở lại hoặc tải lại ứng dụng, nhập Master Password để xem OTP.

Safari và ứng dụng đã cài có thể có vùng lưu trữ khác nhau. Luôn tải bản sao từ
chính ứng dụng sẽ sử dụng khi mất mạng.

## Lưu trữ và cập nhật

Bản sao nằm riêng trong IndexedDB `toolnet-vault-offline`, object store
`snapshots`, khóa `primary`. Nó chỉ chứa envelope mã hóa AES-256-GCM/Argon2id,
revision, thời gian cập nhật server và thời gian tải xuống. Không lưu Master
Password, khóa giải mã, tài khoản đã giải mã hoặc OTP.

Phiên bản đầu cập nhật thủ công: sau khi thêm, sửa hoặc xóa tài khoản thành công
trên server, chọn **Cập nhật bản sao** để tải Vault mới nhất. Ngoại tuyến chỉ cho
phép tìm kiếm, xem và sao chép TOTP; không có thao tác thay đổi tài khoản hay ghi
revision lên Turso. Đồng hồ thiết bị cần chính xác để OTP được chấp nhận.

Trang offline tự khóa sau 5 phút không hoạt động, khi chuyển ứng dụng/tab hoặc
khi rời trang. Có thể xóa snapshot trong mục **Truy cập ngoại tuyến** khi đang
online, hoặc bằng **Xóa bản sao khỏi thiết bị** trên trang offline. Xóa snapshot
không thay đổi Vault trên Turso.

## Giới hạn cache và xác thực

Service Worker chỉ ghi bốn tài nguyên giao diện vào Cache Storage:
`/vault-offline.html`, `/vault-offline.css`, `/vault-offline.js` và
`/vault-icon-192.png`. Nó không cache API, trang Next.js, trang đăng nhập hoặc
dữ liệu đã giải mã. Engine offline không cần React, CDN, WASM hay request mạng.
CSP của trang offline chặn kết nối mạng.

Điều hướng `/` luôn thử mạng trước. Chỉ khi fetch thất bại mới mở shell offline;
HTTP 401, 403, lỗi server và redirect đăng nhập vẫn được giữ nguyên. Tài nguyên
PWA vẫn tuân theo proxy xác thực hiện có, nên lần tải đầu phải có phiên hợp lệ.

Thu hồi Cloudflare Access không xóa snapshot đã tải xuống thiết bị. iOS có thể
dọn dữ liệu website; bản sao offline không thay thế file backup. Cần kiểm tra
thực tế việc cài đặt, khởi động lạnh, clipboard, tự khóa và cập nhật Service
Worker trên iPhone/iPad qua HTTPS trước khi xác nhận hỗ trợ thiết bị.

## Kiểm tra project

```bash
npm run pwa:build && npm test && npx tsc --noEmit && npx eslint src tests && npm run build
```

Đã xác nhận 52 bài test đạt, TypeScript và ESLint đạt, production build thành
công. Kiểm tra Chromium với dữ liệu giả và viewport 390 × 844 đã xác nhận:
Service Worker thực tế chỉ cache bốn file giao diện, giữ nguyên HTTP 403, mở
shell khi ngắt mạng, từ chối mật khẩu sai, giải mã snapshot, tạo và sao chép OTP,
tìm kiếm, đổi Dark/Light Mode, khóa thủ công, khóa sau 5 phút và xóa snapshot.
Handler chuyển tab được kiểm tra bằng sự kiện visibilitychange giả lập;
kết quả này chưa xác nhận hành vi vòng đời ứng dụng trên iOS thật.
