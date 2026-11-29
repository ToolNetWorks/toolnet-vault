# Password Manager

Password Manager là nhóm đầu tiên được kích hoạt trong tab **Kho lưu trữ**.
Nó dùng chung Schema V2, Vault Controller, crypto session,revision conflict,
backup/restore, Quick Unlock và auto-lock hiện có. Không có database, backend
hay luồng mã hóa riêng.

## Kiến trúc

```
src/modules/passwords/
  components/
    password-list.tsx      # điều phối danh sách, bộ lọc, upgrade
    password-row.tsx       # dòng danh sách, không chứa plaintext
    password-form.tsx      # thêm/chỉnh sửa trong sheet
    password-detail.tsx    # chi tiết, copy, OTP liên kết
    password-filters.tsx   # tìm kiếm, lọc, sắp xếp
  utils/
    password-display.ts    # icon cục bộ, URL an toàn, monogram, date
    password-search.ts     # lọc và sắp xếp thuần túy
  index.ts
```

Mọi thao tác ghi đều gọi controller chung (`createItem`, `updateItem`,
`deleteItem`, `toggleFavorite`) rồi `commit` mã hóa và kiểm tra revision. Không
đọc/ghi Turso trực tiếp từ module.

## Schema

Dùng type `password` đã có trong `VaultDataV2`:

- `title`, `serviceName`, `websiteUrl`, `username`, `email`, `password`.
- `category`, `project`, `tags`, `notes`, `totpId?`.
- `favorite`, `createdAt`, `updatedAt`, `id`, `type`.

Chỉ `title`, `password` và các metadata bắt buộc của Schema V2 cần có. Các
trường khác có thể để trống. Mật khẩu giữ nguyên giá trị người dùng nhập, kể cả
khoảng trắng đầu/cuối, Unicode và ký tự đặc biệt; ứng dụng không trim hay cắt
ngắn. Validation từ chối giá trị vượt 4 KiB thay vì cắt bớt.

## Cách sử dụng

1. Mở **Kho lưu trữ → Mật khẩu → Mở mật khẩu**.
2. Nếu Vault đang lưu ở Schema V1, chọn **Nâng cấp Vault lên V2**. Đây là bước
   ghi rõ ràng do người dùng thực hiện; dữ liệu Authenticator và OTP không đổi.
3. Chọn **Thêm mật khẩu**, điền các trường cần thiết rồi **Lưu mật khẩu**.
4. Mở một dòng để xem chi tiết, chỉnh sửa, nhân bản (ID mới), yêu thích hoặc
   xóa có xác nhận.
5. Dùng tìm kiếm theo dịch vụ/username/email/website/category/project/tags và
   lọc theo danh mục, project, yêu thích, có/chưa có liên kết 2FA. Sắp xếp theo
   tên, ngày tạo hoặc ngày cập nhật.

Danh mục gợi ý: Cá nhân, Công việc, Development, Hosting & Cloud, Social Media,
Email, AI Services, Khác. Người dùng có thể nhập danh mục/project tùy chỉnh.
Không tạo tài khoản mẫu trong production.

## Liên kết Authenticator

Form cho phép chọn một tài khoản TOTP hiện có theo `id`. Password item chỉ lưu
`totpId`, không sao chép Secret Key. Trang chi tiết dùng TOTP Engine hiện có để
hiện mã, thời gian còn lại và nút sao chép. Nút **Mở Authenticator** chuyển về
tab Authenticator với tài khoản tương ứng. Nếu tài khoản TOTP bị xóa, chi tiết
hiện thông báo liên kết không còn tồn tại và giữ nguyên password item.

## Bảo vệ mật khẩu

- Danh sách không hiển thị password; chỉ monogram/icon tạo cục bộ. Không gọi
  Google Favicon, Clearbit hay dịch vụ icon bên ngoài.
- Chi tiết mặc định che password bằng `••••••••`; chỉ hiện sau khi nhấn. Ẩn lại
  khi rời trang chi tiết, chuyển tab, ứng dụng vào nền hoặc Vault khóa.
- Sao chép yêu cầu session còn hoạt động (`canUse`). Thông báo chỉ ghi tên
  trường, không ghi giá trị. Ứng dụng **không** tự dọn clipboard và không tuyên
  bố clipboard an toàn; không đọc clipboard ngầm.
- Không lưu plaintext vào URL, query, history, localStorage/sessionStorage,
  logs, analytics hay network payload. Server chỉ nhận envelope mã hóa.
- Website chỉ mở khi người dùng nhấn, dùng `http/https`, không có userinfo,
  `target=_blank` với `noopener,noreferrer`. Không request tới URL đã lưu.

## Backup & Restore

File backup giữ định dạng `toolnet-vault-backup` version 1; phần bên trong là
V1 hoặc V2. Backup V2 chứa cả Authenticator lẫn Password items. Restore vào
Vault trống nhận toàn bộ; merge bỏ qua duplicate và báo conflict, không ghi đè
mật khẩu đã có. Đổi Master Password và Quick Unlock tiếp tục giải mã dữ liệu
hợp lệ vì envelope và khóa không đổi. Không export password plaintext.

## Giới hạn hiện tại

- Chưa import từ Chrome/Apple Passwords/Bitwarden/1Password (10.9).
- Chưa generator mật khẩu (10.7), dashboard/search toàn cục (10.8).
- Chưa lưu file đính kèm hoặc dữ liệu nhị phân.
- Offline Mode vẫn chỉ hiển thị TOTP; bản sao mã hóa có thể chứa password nhưng
  giao diện ngoại tuyến không render chúng.

## Kết quả kiểm thử

- `npm test`: 132 bài (15 bài Password Manager mới).
- `npx tsc --noEmit`, `npx eslint src tests scripts`: đạt.
- `npm audit --omit=dev`: 0 vulnerability.
- `npm run build`: đạt.
- `npm run security:smoke`: PASS, gồm luồng tạo/chi tiết/che-hiện/copy/xóa
  mật khẩu bằng dữ liệu giả, kiểm tra không có plaintext trong storage và
  network payload, backup/restore có password, PWA và revision conflict.

## Kích hoạt Schema V2 và rollback

Mặc định production **không** ghi V2. Hai lớp kiểm soát độc lập:

1. Client: `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=true` (phải đặt lúc build) mới
   cho phép `migrateToV2()`. Người dùng vẫn phải bấm nút nâng cấp.
2. Server: mọi PUT từ client mới gửi header không nhạy cảm
   `X-ToolNet-Vault-Write-Protocol: 2`. Khi đặt
   `VAULT_MIN_WRITE_PROTOCOL=2`, server từ chối 426 các client cũ không gửi
   header, trước khi chúng có thể ghi đè Vault V2. Không thay đổi schema
   database hay thêm bảng.

Quy trình rollout an toàn: xác nhận backup mã hóa mới → cập nhật toàn bộ client
và Service Worker → bật `VAULT_MIN_WRITE_PROTOCOL=2` → theo dõi lỗi 426 → chỉ
sau đó bật `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=true` và hướng dẫn người dùng
nâng cấp. Không tự downgrade Vault V2 có password về V1.

Rollback: giữ nguyên dữ liệu đã lưu, deploy lại bundle trước đó với cờ V2 tắt
và `VAULT_MIN_WRITE_PROTOCOL` về 0. Không ghi đè database bằng backup cũ. Sau
khi đã ghi V2, chỉ rollback khi đã xuất backup V2 mã hóa và thử khôi phục trong
môi trường cách ly.
