# Nhập & xuất dữ liệu (Giai đoạn 10.9)

Tài liệu này mô tả hệ thống Import & Export thống nhất của ToolNet Vault. Mọi
thao tác chạy hoàn toàn phía client trong phiên Vault đã mở khóa, dùng lại
Vault Controller, encryption engine, Schema V1/V2 và cơ chế backup hiện có.

## 1. Vị trí và điều hướng

- Vào **Cài đặt → Nhập & xuất dữ liệu**. Không thêm tab mới thanh Bottom Navigation (vẫn 4 tab).
- Dashboard có lối tắt **Nhập/Xuất dữ liệu** (đi tới đúng mục này).
- Các module Password, API Key, VPS/SSH và ENV có lối tắt **Nhập dữ liệu** trên thanh công cụ.
- Các luồng import cũ (Authenticator QR, ENV, Recovery Codes, SSH key) vẫn giữ nguyên.

Module code: `src/modules/import-export/` với các thư mục `components/`, `parsers/`,
`adapters/`, `utils/` và `index.ts`.

## 2. Nhập dữ liệu

### 2.1 Nguồn được hỗ trợ

| Nguồn | Định dạng | Adapter |
| --- | --- | --- |
| Apple Passwords | CSV | `apple-passwords.ts` |
| Google Password Manager | CSV | `google-password-manager.ts` |
| Google Chrome | CSV | `chrome.ts` |
| Microsoft Edge | CSV | `edge.ts` |
| Mozilla Firefox | CSV | `firefox.ts` |
| Bitwarden | JSON không mã hóa, CSV | `bitwarden.ts` |
| 1Password | CSV | `onepassword.ts` |
| LastPass | CSV | `lastpass.ts` |
| KeePass | XML, CSV | `keepass.ts` |
| Google Authenticator | `otpauth://`, `otpauth-migration://`, Base32 | `authenticator.ts` |
| ToolNet Vault | Backup mã hóa V1/V2, ToolNet JSON | `toolnet-vault.ts` |
| Custom CSV | Ánh xạ cột do người dùng chọn | `custom.ts` |
| Custom JSON | 8 loại item | `custom.ts` |

Chi tiết cột, phiên bản và nguồn tài liệu chính thức: [`import-formats.md`](./import-formats.md).

### 2.2 Chưa hỗ trợ (hiển thị rõ trong UI, không có nút giả)

- 1Password `.1pux`.
- KeePass `.kdbx`.
- Backup mã hóa của bên thứ ba.
- Truy cập trực tiếp browser profile, cookie database, iCloud Keychain hoặc credential store.
- Passkey, attachment, Wi-Fi password, SSH key và item đặc thù không có mapping an toàn.
- HOTP (không tự chuyển thành TOTP).

### 2.3 Trình hướng dẫn 8 bước

1. **Chọn nguồn.**
2. **Chọn file** — file picker, drag-and-drop trên Desktop, dán nội dung (URI/CSV/JSON), Files trên iOS.
3. **Phân tích** — nhận diện định dạng, kiểm tra UTF-8/kích thước, parse, validate, phân loại.
4. **Xem trước** — tổng số, hợp lệ/không hợp lệ, trùng, xung đột, số item theo loại, trường không chuyển được.
5. **Chọn dữ liệu** — checkbox từng item + lọc theo loại/trạng thái; xung đột mặc định bỏ qua.
6. **Xác nhận** — số lượng sẽ thêm / bỏ qua / thay thế.
7. **Import** — một lần ghi mã hóa duy nhất.
8. **Báo cáo** — Imported / Skipped / Duplicate / Conflict / Failed theo kết quả thực tế.

Không tự động nhập khi chọn file. Không báo thành công khi encrypted commit chưa xong.

### 2.4 Nhận diện định dạng

`detect-format.ts` ưu tiên nội dung: envelope backup, cấu trúc JSON, root XML, header CSV,
URI scheme. Tên file chỉ là gợi ý. Khi nhiều định dạng cùng khớp, UI liệt kê tất cả
và bắt người dùng chọn lại; không tự động lưu.

## 3. Xuất dữ liệu

### 3.1 Backup mã hóa (mặc định, khuyến nghị)

- Toàn bộ Vault: dùng lại `vault.exportBackup()` (envelope đã lưu, không mã hóa lại).
- Theo loại / project / item được chọn: `vault.exportBackupSubset(ids)` — seal bằng
  **khóa phiên hiện tại**, IV mới, cùng envelope V1, tương thích Restore hiện có.
- Liên kết tới item ngoài phạm vi bị loại bỏ để không đưa credential ngoài lựa chọn.
- Không xuất plaintext nếu mã hóa thất bại; không lưu file tạm trên server.

### 3.2 Xuất khác

- Password CSV (cảnh báo công thức bảng tính), Password JSON (schema ToolNet).
- Environment: nội dung `.env` và template `.env.example` không chứa giá trị.
- Secure Notes `.md`, Recovery Codes `.txt`.
- SSH Config (không private key/password), API connection JSON (không secret).
- Định dạng ToolNet Vault (`toolnet-vault-export` v1) — chứa mọi secret đã chọn.

Mọi xuất plaintext đều yêu cầu xác nhận + xác thực lại Master Password, kiểm tra
`canUse()` trước và sau thao tác bất đồng bộ, tạo Blob ở client và thu hồi Object URL.

Chi tiết: [`export-security.md`](./export-security.md).

## 4. Giới hạn

| Giới hạn | Giá trị |
| --- | --- |
| File import | 4 MiB |
| Bản ghi nguồn | 2.000 |
| Item Vault | 1.000 |
| Vault plaintext | 2 MiB |
| Mỗi item | 256 KiB |
| Độ sâu JSON/XML | 24 |
| Số node JSON/XML | 20.000 |

Giới hạn file parser và giới hạn Vault được kiểm tra **riêng nhau**; sau ánh xạ,
candidate mới được validate và đếm kích thứ tự UTF-8. Không tự cắt ngắn secret,
không tự bỏ item mà không báo cáo.

## 5. Kiến trúc và tái sử dụng

- Mọi item đi qua intermediate model `RawImportItem → NormalizedImportItem`.
- ID nguồn được ánh xạ sang ID mới trong cùng batch để bảo toàn liên kết Password ↔ TOTP
  và Recovery Codes.
- Duplicate/conflict dùng chung `vaultItemIdentity` / `vaultItemFingerprint` với backup merge.
- Ghi qua `commitImportItems()` → **một** lời gọi `vault.commit(candidate)`: validate,
  normalize, resolve theo schema đang lưu, seal bằng session key, `storage.save` với revision CAS.
- Schema V2 Write vẫn do `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE` kiểm soát; import item V2
  bị chặn rõ ràng trước khi ghi nếu Vault đang lưu V1 hoặc cờ chưa bật.

## 6. Kiểm thử

Xem kết quả thực tế trong phần báo cáo hoàn thành và [`import-security.md`](./import-security.md).
Bộ test `tests/import-export.test.ts` phủ parser, adapter, duplicate/conflict, commit
và export; `npm test` toàn bộ dự án chạy không bỏ qua test nào.
