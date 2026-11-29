# Bảo mật export

## Mặc định: Encrypted Backup

- `vault.exportBackup()` xuất đúng envelope đã lưu (AES-256-GCM, salt 16 byte, IV 12
  byte ngẫu nhiên mỗi lần mã hóa, AAD `toolnet-vault:v1`, Argon2id).
- `vault.exportBackupSubset(ids)` mã hóa tập con bằng **khóa phiên hiện tại** của Vault,
  không tạo crypto session mới, không đổi Master Password hay Quick Unlock.
- Backup tập con dùng cùng envelope V1 với backup toàn bộ, nên Restore hiện tại đọc được.
  Liên kết tới item ngoài phạm vi bị bỏ để không kèm credential ngoài lựa chọn.
- Không xuất plaintext nếu mã hóa thất bại; không file tạm trên server.

## Plaintext Export Protection

Trước khi tạo file không mã hóa:

1. Hiển thị cảnh báo rõ số lượng và loại dữ liệu.
2. Yêu cầu xác nhận và xác thực lại Master Password (`verifyMasterPassword()` dùng lại
   `unlockVault` trên envelope hiện tại; không đổi session hay master password).
3. Kiểm tra `canUse()` trước và sau mọi thao tác bất đồng bộ.
4. Nếu Vault khóa, hủy hoặc xác thực sai → **không tạo file, không copy dữ liệu**.
5. Blob được tạo ở client, Object URL bị thu hồi; không upload tự động.

Cảnh báo được hiển thị trong UI: file plaintext có thể tồn tại trong Files, Downloads,
backup thiết bị hoặc clipboard ngoài quyền kiểm soát của Vault.

## CSV và công thức bảng tính

`buildPasswordCsv()` escape theo RFC 4180 (nháy kép, dấu phẩy, newline). Các giá trị bắt
đầu bằng `= + - @ tab CR` được đếm và cảnh báo. Mật khẩu **không bị thay đổi** trong chế
độ mặc định. Chế độ `spreadsheetSafe` (tùy chọn) thêm dấu `'`, nhưng ghi rõ rằng dữ liệu
không còn giống bản gốc và không phù hợp để import lại nguyên bản.

## Schema ToolNet JSON

```json
{
  "format": "toolnet-vault-export",
  "version": 1,
  "exportedAt": 0,
  "items": [ /* VaultItem hợp lệ, đủ 8 loại */ ]
}
```

Toàn bộ document được `validateVaultData` trước khi serialize. Không tuyên bố tương thích
Bitwarden/1Password khi chưa kiểm thử import ngược thực tế.

## Export theo module (tái sử dụng)

| Loại | Định dạng | Secret |
| --- | --- | --- |
| Environment | `.env`, `.env.example` (template không giá trị) | Chỉ `.env` có giá trị |
| Secure Note | `.txt` / `.md` | Có |
| Recovery Codes | `.txt` | Có |
| SSH | SSH Config | Không có private key/password |
| API Key | connection JSON | Không có secret |

Không mở rộng thành bulk plaintext export cho mọi credential khi chưa có thiết kế bảo mật
và xác nhận riêng; không endpoint backend phục vụ plaintext.

## PWA / Offline

Offline mode vẫn chỉ hiển thị Authenticator. Không cache file import, plaintext export,
wizard state, API hay search index. Cache version của service worker được làm mới trong
đợt này; encrypted offline snapshot và khả năng tạo OTP ngoại tuyến giữ nguyên.
