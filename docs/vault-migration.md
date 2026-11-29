# Migration Vault V1 sang V2

Migration là bước chuyển dữ liệu đã giải mã từ `{version: 1, items:
AuthenticatorAccount[]}` sang `{version: 2, items: VaultItem[]}`. Đây là thao
tác phía client, chỉ chạy sau khi mở khóa thành công bằng Master Password hoặc
Quick Unlock hợp lệ. Server không bao giờ thấy plaintext.

## Nguyên tắc bất biến

Migration bảo toàn nguyên vẹn các tài khoản TOTP: `id`, `secret`, `issuer`,
`account`, `algorithm`, `digits`, `period`, `category`, `favorite`, `createdAt`
và `updatedAt`. Không tạo lại tài khoản, không đổi mã OTP, không đổi salt,
Master Password, khóa AES hay wrapped key của Quick Unlock. Envelope vẫn là
version 1.

`migrateVaultData` là hàm thuần túy, deterministic và idempotent: chạy lại trên
V2 trả về chính dữ liệu đó. Dữ liệu chỉ được thay thế trong bộ nhớ; không có
reset Vault, không xóa database và không ghi khi validation thất bại.

## Quy trình

1. `unlockVault` giải mã envelope bằng khóa phiên duy nhất.
2. `validateVaultData` chấp nhận V1 hoặc V2; mọi phiên bản khác bị từ chối.
3. `schemaVersionOf` ghi nhận phiên bản đang lưu.
4. `normalizeVaultData` chuyển sang V2 trong bộ nhớ.
5. Mọi thao tác đọc/ghi đi qua một Vault Controller và `commit`.
6. `resolveStoredData` chọn phiên bản ghi dựa trên phiên bản đang lưu.

`commit` luôn kiểm tra `canUse`, validation, revision dự kiến và generation
của phiên trước khi gọi `storage.save`. Revision lệch sẽ bị từ chối; thao tác
ghi ở trạng thái không xác định sẽ khóa Vault để đọc lại từ server.

## Version negotiation và client cũ

V2 chỉ khác phần plaintext. Một bundle cũ vẫn giải mã được envelope nhưng
validator V1 của nó từ chối `version: 2` và dừng trước khi ghi: fail-closed.
Đây là lý do không bật ghi V2 sản xuất trong Giai đoạn 10.1. Trước khi bật:

1. Mọi module đọc, ghi, backup, restore và offline phải hỗ trợ V2.
2. Mọi client đã cài đặt phải được cập nhật; Service Worker cache version được
   băm lại từ nội dung shell trong `npm run pwa:build`, nên bundle cũ sẽ bị thay
   khi tải lại thành công.
3. Chỉ sau đó đặt `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=true` và cho người dùng
   gọi `migrateToV2()` từ một thao tác lưu có chủ đích.
4. Kiểm tra backup V1/V2, khôi phục vào Vault trống và merge mixed-type.

Nếu client cũ vẫn còn hoạt động, giữ ghi V1. Khi Vault chứa mục ngoài `totp`,
`downgradeToV1` trả về `null` và mọi ghi V1 bị từ chối thay vì làm mất dữ liệu.

## Khôi phục và rollback

- Không rollback bằng cách ghi đè database bằng backup cũ.
- File backup giữ định dạng bên ngoài `toolnet-vault-backup` version 1; phần
  bên trong có thể là V1 hoặc V2 và được chuẩn hóa sau khi giải mã.
- Restore vào Vault trống nhận toàn bộ mục hợp lệ. Merge không ghi đè mục đã
  có; trùng nội dung được đếm là duplicate, khác nội dung là conflict.
- Nếu cần quay lại bản trước, deploy lại bundle trước đó mà **không** thay đổi
  dữ liệu đã lưu. Trước khi V2 được bật, dữ liệu production vẫn là V1 nên
  bundle cũ đọc được bình thường.
- Sau khi V2 đã được ghi, rollback chỉ nên thực hiện sau khi đã xuất backup V2
  mã hóa và xác nhận khôi phục được trong môi trường cách ly.

## Kiểm thử

Bộ regression kiểm tra: giải mã V1, migration lặp nhiều lần, OTP trước/sau,
metadata Authenticator, validation từng loại, ID trùng, schema không hỗ trợ,
loại mục lạ, ciphertext không chứa plaintext, backup V1/V2, merge mixed-type,
revision conflict, đổi Master Password, Quick Unlock, offline snapshot, client
và Service Worker cũ, migration lỗi không ghi đè, chuyển tab và tự khóa. Tất
cả dùng dữ liệu giả hoặc database kiểm thử cách ly.
