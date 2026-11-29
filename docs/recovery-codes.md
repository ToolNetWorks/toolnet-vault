# Recovery Codes Manager

## Kiến trúc và schema

Module `src/modules/recovery-codes/` lưu type `recovery_codes` trong VaultData
V2 và dùng controller dùng chung, encrypted commit, revision conflict check và
session guard. Không thêm service/database. Metadata gồm title, service,
provider, account, username, email, category, project, tags, favorite, dates,
notes, liên kết Password/TOTP bằng ID và ngày Generated At do người dùng khai
báo. Mỗi entry mới có UUID ổn định, code, used, createdAt, usedAt tùy chọn.

Schema cũ `{ code, used }` tiếp tục đọc được. Khi mở dữ liệu legacy, ID ổn định
được suy ra từ item ID + code (không dùng index) và persist khi có lần edit có
chủ đích. Giới hạn vẫn giữ schema hiện tại: tối đa 100 mã/item, item tối đa 256
KiB và Vault 2 MiB; mã mới tối đa 512 bytes UTF-8. Legacy codes dài hơn giữ khả
năng đọc nếu item nằm trong giới hạn hiện hành. Không truncate.

## Import

Manual Entry thêm từng mã; Bulk Paste và `.txt` đọc hoàn toàn phía client. File
được giới hạn 64 KiB, UTF-8 decode ở chế độ fatal. Parser tạo preview từng dòng,
gợi ý dòng có dạng mã, chỉ chọn gợi ý không trùng mặc định; heading/hướng dẫn
được giữ để người dùng chọn thủ công hoặc bỏ chọn. Người dùng xác nhận trước
khi lưu. Dòng được chọn giữ nguyên chữ hoa/thường, khoảng trắng ngoài, dấu gạch
ngang và ký tự khác. Trùng lặp exact được báo; validation từ chối nếu cùng mã
được chọn nhiều lần. Hủy hoặc khóa Vault trong lúc đọc file sẽ bỏ kết quả đọc.
File không upload và không tự ghi đè item hiện tại.

## Usage tracking và remaining

Mã mặc định che. Từng mã có nút reveal/copy và Mark Used/Unused; copy không đánh
dấu Used. Trạng thái và thời gian sử dụng là dữ liệu người dùng tự quản lý,
không xác minh với provider. Có lọc Used/Unused, copy mã chưa dùng tiếp theo và
copy toàn bộ chưa dùng. Remaining được tính client-side: 0 là hết; 1–3 là ít;
trên 3 là đủ. Khi ít/hết, UI nhắc người dùng tạo bộ mới tại provider.

## Provider, liên kết và replacement

Google, Gmail, GitHub, Cloudflare, Microsoft, Apple, Facebook, Instagram,
TikTok, Telegram, Discord, Vercel, Render, OpenAI, GitLab, Dropbox, Amazon và
Custom Provider chỉ là preset client; không tải logo/favicon và không gọi API.
Item liên kết Password/TOTP chỉ giữ ID, không nhân bản secret. Item liên kết bị
xóa thì Recovery Codes vẫn còn và UI báo dangling link; có thể sửa link.
Password detail có shortcut tới nhóm mã liên kết. Không dùng mã tự động với
website, API hay login flow.

Thay bộ mã yêu cầu xác nhận người dùng đã tạo bộ mới tại provider, hiển thị số
lượng cũ/mới và cảnh báo bộ cũ có thể đã bị provider vô hiệu hóa (không khẳng
định trạng thái). Lưu thay thế là một encrypted update nguyên tử; nếu revision
conflict/write thất bại, list cũ và liên kết được giữ nguyên. Thay bộ mã không
đổi Password/TOTP items liên kết.

## Export, bảo mật và khôi phục độc lập

Copy từng mã, copy các mã chưa dùng và download `.txt` đều là thao tác chủ động,
có cảnh báo plaintext và `canUse()` check. Secret không vào URL, logs/toast,
storage trình duyệt hoặc danh sách. Recovery Code không xuất hiện trong search.
Backup Vault vẫn dùng định dạng mã hóa.

Không nên lưu bộ mã khôi phục dùng để truy cập chính Cloudflare Access, tài
khoản Google quản trị hoặc ToolNet Vault chỉ trong Vault. Cần giữ ít nhất một
bản khôi phục độc lập bên ngoài Vault để tránh bị khóa ngoài hệ thống.

Offline snapshot có thể chứa toàn bộ Vault ở dạng encrypted envelope; offline UI
chỉ cung cấp OTP, không render Recovery Codes. Quick Unlock dùng PRF/key
wrapping hiện có và mở cùng encrypted envelope; không đổi credential/key.

## Kiểm thử và giới hạn

Synthetic tests cover manual/bulk/file import, invalid UTF-8, duplicates, exact
code formatting, stable IDs, Used/Unused, remaining, replacement atomicity,
links/dangling links, search, masked detail, export gating, encrypted backup,
mixed-type merge/conflicts, master rotation, Quick Unlock key unwrap, V1
compatibility và offline snapshot. Browser security smoke test không dùng mã
Recovery thật. Giới hạn code set là 100 entry theo schema hiện tại (chưa tăng
giới hạn hệ thống).
