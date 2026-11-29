# Environment Variables Manager

Environment Variables Manager là nhóm thứ tư trong tab **Kho lưu trữ**. Nó dùng
chung Schema V2, Vault Controller, crypto session, encrypted commit, revision
conflict, backup/restore, Quick Unlock và auto-lock. Không có database, backend
hay service mới; không thực thi, source, eval hay nội suy nội dung ENV.

## Kiến trúc

```
src/modules/environment/
  components/
    environment-list.tsx       # container, CRUD, favorite, duplicate
    environment-row.tsx        # dòng danh sách, không lộ VALUE
    environment-form.tsx       # metadata + import/paste + raw content
    environment-detail.tsx     # 2 editor, export, so sánh, lưu có xác nhận
    environment-filters.tsx
    environment-import.tsx     # file/paste, preview số biến và cảnh báo
    environment-export.tsx     # copy/download có xác nhận
    variables-editor.tsx       # bảng KEY/VALUE, che mặc định
    raw-editor.tsx             # monospace, mở theo thao tác chủ động
    environment-compare.tsx    # A/B, KEY + trạng thái, không auto merge
  utils/
    env-parser.ts              # parse/serialize/mutate lossless
    env-validation.ts          # error/warning cục bộ
    env-comparison.ts
    env-search.ts
    env-filename.ts
    env-import.ts
    env-export.ts
    env-template.ts            # .env.example an toàn
    env-display.ts
  index.ts
```

Dùng lại `SecretField` (qua kiểu `.secret-hidden`), `CopyButton`, `ProviderIcon`
và các class giao diện chung. Không dependency mới.

## Schema và validation

Type `environment` vốn đã có trong Schema V2. Giai đoạn 10.5 mở rộng **tương
thích ngược**: `variables` trở thành tùy chọn và không còn kiểm tra trùng tên;
thêm `serviceName` và `relativePath` (đều tùy chọn). Item cũ vẫn hợp lệ.

**Nguồn dữ liệu duy nhất là `rawContent`.** Khi tạo/sửa/nhân bản, module không
ghi `variables` vào encrypted payload; parsed representation chỉ tồn tại trong
bộ nhớ. Khi lưu nội dung từ Raw/Variables Editor, `saveRaw` ghi rawContent mới
và xóa `variables` legacy. Không lưu trùng nội dung secret.

Validation: projectName/title/filename/serviceName/relativePath giới hạn UTF-8,
rawContent tối đa 128 KiB, mỗi item 256 KiB, Vault 2 MiB, tối đa 1.000 item.
Filename và relative path bị từ chối nếu có path traversal, ký tự điều khiển,
đường dẫn tuyệt đối hoặc ký tự ổ đĩa. Validator từ chối ENV vượt giới hạn mà
không cắt ngắn. Không trim VALUE.

## ENV Parser và dialect

Parser thuần TypeScript, chạy hoàn toàn phía client, không shell, không
`child_process`, `eval` hay `new Function`. Dialect hỗ trợ (dotenv-like, **không**
tuyên bố tương thích tuyệt đối với shell/Docker Compose):

- `KEY=value`, `KEY=`, `export KEY=value`, khoảng trắng quanh `=`.
- Giá trị single/double quote, dấu `=`, dấu `#` bên trong quote.
- Comment đầu dòng `#`; inline comment chỉ khi có khoảng trắng trước `#` và
  giá trị không được quote.
- Dòng trống, LF/CRLF/CR, UTF-8 BOM, Unicode.
- Quoted multiline value (ví dụ PEM/private key giả).
- Duplicate keys: mỗi occurrence có định danh riêng, không tự gộp.
- Escape double-quote được hỗ trợ: `\\`, `\"`, `\n`, `\r`, `\t`.

`${OTHER}`, `$OTHER`, `$(command)` và backtick được giữ nguyên dạng văn bản,
không thực thi và không nội suy. Cú pháp chưa hỗ trợ được giữ nguyên raw text
và báo cảnh báo; unclosed quote/error name là lỗi chặn lưu.

## Lossless Editing

`serializeEnv(parseEnv(raw)) === raw` với mọi file được hỗ trợ, kể cả BOM, CRLF
và các dòng unsupported. `setVariableValue`/`setVariableKey`/`addVariable`/
`removeVariable`/`duplicateVariable`/`moveVariable`/`addComment` chỉ dựng lại
dòng đích, giữ nguyên comment, thứ tự, quote, escape, khoảng trắng, kiểu xuống
dòng và duplicate occurrence. Variable nhiều dòng không sửa được trong bảng;
phải dùng Raw Editor.

## Variables Editor

Bảng responsive: KEY, VALUE che mặc định bằng `••••••••`, nút hiện/ẩn, Copy KEY,
Copy VALUE, Copy `KEY=VALUE`, sửa, xóa, nhân bản và di chuyển lên/xuống. Có thêm
biến và comment. Mỗi thao tác copy kiểm tra `canUse()`. Giá trị chỉ hiện sau
thao tác chủ động và tự ẩn khi rời chi tiết/chuyển tab. Trên mobile bảng chuyển
thành card.

## Raw Editor

Mở bằng nút riêng, dùng font monospace và line numbers. Không CDN, không dịch vụ
editor/AI bên ngoài, không `dangerouslySetInnerHTML`. Draft chỉ áp dụng vào bảng
nháp khi bấm "Áp dụng vào bản nháp"; Save mới ghi qua Vault Controller. Khi
trang bị ẩn, Raw Editor đóng và draft plaintext bị xóa.

## Import & Export

Ba cách tạo: file từ thiết bị, dán nội dung, file trống. `readEnvFile` đọc
`arrayBuffer`, kiểm tra kích thước và giải mã UTF-8 **fatal** với `ignoreBOM`
để giữ BOM. Không upload plaintext, không ghi file tạm vào IndexedDB.
Import bị hủy nếu Vault khóa trong lúc chọn file.

Export: Copy toàn bộ ENV, tải file gốc (plaintext, có `window.confirm`), tải
`.env.example`. Template mặc định chỉ giữ KEY/structure, bỏ toàn bộ VALUE và
**comment** (comment có thể chứa credential), không đưa secret cũ vào placeholder.
Blob/Object URL được tạo phía client và revoke sau khi tải. Backup mã hóa của
Vault là chức năng riêng.

## ENV Comparison

Chọn hai item ENV, hiển thị KEY giống nhau, chỉ có trong A/B, khác giá trị,
trùng tên và giá trị trống. VALUE không hiển thị cho đến khi bấm riêng từng dòng.
"Copy Missing Keys" chỉ copy `KEY=` với giá trị trống, có xác nhận; không tự
merge, không tự ghi đè.

## Validation và giới hạn

Lỗi: invalid name, unclosed quote, value/file quá lớn, quá nhiều biến. Cảnh báo:
duplicate key, empty value, unsupported syntax, cú pháp shell dạng văn bản,
thiếu biến so với template. Giá trị trống **không** tự động là lỗi. Không gọi API
ngoài để kiểm tra; không tự kết nối database/API key.

## Bảo mật

Metadata, filename, rawContent, comments và KEY/VALUE nằm trong encrypted
envelope. Draft plaintext chỉ nằm trong state component, bị xóa khi Vault
khóa/chuyển tab. Không ghi secret vào log/URL/toast, không lưu LocalStorage/
SessionStorage/IndexedDB plaintext, không đọc clipboard ngầm. Không tuyên bố
xóa tuyệt đối clipboard hay bộ nhớ trình duyệt.

## Backup & Restore, Offline, Quick Unlock

Backup chứa cả Authenticator, Password, API Key, SSH và ENV dưới dạng mã hóa.
Identity ENV gồm `projectName + serviceName + filename + relativePath +
environment`; hai file cùng project nhưng khác service/environment/đường dẫn
không bị coi là trùng. Conflict không ghi đè nội dung. Master Password rotation
và Quick Unlock vẫn giải mã được. Offline vẫn chỉ render TOTP nhưng snapshot V2
chứa ENV được đọc bình thường; Service Worker cache version đổi theo nội dung
shell.

## Kết quả kiểm thử

- `npm test`: 199 bài (26 bài Environment Manager mới).
- `npx tsc --noEmit`, `npx eslint src tests scripts`: đạt.
- `npm audit --omit=dev`: 0 vulnerability.
- `npm run build`: đạt.
- `npm run security:smoke`: PASS — tạo ENV bằng dữ liệu giả, che/hiện VALUE,
  copy toàn bộ, tải template an toàn, backup/restore có ENV, không plaintext
  trong storage/network, PWA và revision conflict.

## Rủi ro và giới hạn hiện tại

- Dialect dotenv thuần túy; không hỗ trợ mọi quy tắc của shell hay Docker Compose.
- Không thực thi, không kiểm tra giá trị với provider, không API tỷ giá hay sync.
- Quoted multiline value chỉnh sửa được ở Raw Editor, không phải bảng.
- Offline vẫn chỉ hiển thị Authenticator; production V2 vẫn chưa bật ghi.
- Chưa import backup ENV từ công cụ bên ngoài (10.9).
