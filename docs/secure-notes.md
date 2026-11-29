# Secure Notes

## Kiến trúc và phiên bản lưu

`SecureNoteItem` dùng type `secure_note` trong VaultData V2. UI tại
`src/modules/secure-notes/` đọc qua Vault Controller; tạo, sửa, xóa, favorite,
pin và nhân bản đều gọi controller `createItem`/`updateItem`/`deleteItem` /
`toggleFavorite`. Mỗi commit giữ encrypted envelope AES-256-GCM, revision check,
write protocol và generation/session guard hiện hữu. Không có storage hoặc API
riêng cho ghi chú. Schema V1 không thể ghi Secure Notes; người dùng phải nâng
cấp V2 tường minh ở môi trường có quyền ghi V2. Production flag không được bật
bởi giai đoạn này.

## Schema và validation

Các trường mới là `content`, `format?: "plaintext" | "markdown"` và
`pinned?: boolean`, cùng metadata chung (`title`, `category`, `project`, `tags`,
`favorite`, timestamps). `format` và `pinned` optional để đọc item V2 cũ; thiếu
format được hiểu là Plain Text. Nội dung trống được phép, Unicode và whitespace
được giữ nguyên. Giới hạn hiện tại là **64 KiB UTF-8** (`MAX_CONTENT_BYTES`),
không cắt ngắn. Toàn bộ metadata và nội dung nằm trong encrypted envelope.

Danh mục gợi ý: Cá nhân, Công việc, Hướng dẫn triển khai, Câu lệnh VPS,
Development, Thông tin dự án, Cấu hình hệ thống, Troubleshooting, Thông tin tài
khoản, Tài liệu bảo mật và Khác. Có thể nhập danh mục tùy chỉnh.

## Editor và Markdown security

Editor có Plain Text và Markdown, Edit/Preview, Save/Cancel rõ ràng. Không lưu
draft tự động. Khi Vault khóa hoặc tab/ứng dụng mất focus, editor/detail đóng;
draft bị tháo khỏi UI state. Ghi chú bị che ban đầu.

Renderer chạy cục bộ bằng `react-markdown` + `remark-gfm`, không dùng HTML thô,
`dangerouslySetInnerHTML`, plugin HTML, CDN, syntax-highlighting tải từ xa hoặc
image renderer. React escape text nodes; renderer allowlist chỉ dùng các thẻ văn
bản/list/table/link/code. URL chỉ nhận absolute HTTP(S), không có credentials,
relative/protocol-relative URL hoặc ký tự điều khiển. Link không tự mở; người
dùng click mới điều hướng và dùng `noopener`, `nofollow`, `no-referrer`. Không
render ảnh, iframe, embedded script hay resource tự tải. Code block hiển thị
plain text đã escape, có nút copy cục bộ cho Bash, Python, JavaScript,
TypeScript, JSON, YAML, SQL, Dockerfile, Nginx và plaintext; code không được chạy.

## Tìm kiếm, sắp xếp và export

Tìm kiếm chỉ xét title/category/project/tags, không xét nội dung. Có filter
favorite, category, project; sort pin trước, tên, ngày tạo, ngày cập nhật hoặc
favorite. Không gửi search query/metadata ra server.

Copy hoặc tải `.txt`/`.md` đòi xác nhận plaintext và kiểm tra `canUse()` trước
và sau xác nhận. Tên file không chấp nhận traversal, path, control bytes hoặc
tên device dành riêng; Blob/Object URL được tạo phía client và thu hồi. Nội dung
không đưa vào toast, URL hay log. Backup Vault dùng file encrypted `.vault`,
không dùng plaintext export thay thế.

## Backup, Restore, offline và Quick Unlock

V1 backup và mixed V2 backup vẫn đi qua định dạng encrypted backup hiện có.
Merge nhận diện note cùng title/category/project; cùng identity nhưng khác nội
dung hoặc Markdown format là conflict, không ghi đè. Revision conflict giữ
nguyên nội dung local. Master Password rotation/Quick Unlock dùng envelope và
khóa hiện có; không đổi thuật toán hoặc credential. Offline snapshot vẫn chứa
encrypted envelope toàn Vault, nhưng offline UI chỉ render Authenticator.

## Kiểm thử

`tests/secure-notes-recovery.test.ts` kiểm tra CRUD/metadata/Unicode/whitespace,
validation byte limit, tìm kiếm/pin/favorite, Markdown XSS/raw HTML/unsafe URLs/
external images, fenced code/copy affordance, masked detail, export filename và
confirmation, mixed V1/V2 backup/merge/conflict, rotation, Quick Unlock key
unwrap và snapshot mã hóa. Kiểm thử UI HTTPS end-to-end nằm trong
`npm run security:smoke` và chỉ sử dụng dữ liệu synthetic.
