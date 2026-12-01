# Lộ trình Kho dữ liệu cá nhân

Mục tiêu: mở rộng ToolNet Vault từ Authenticator sang hệ thống quản lý dữ liệu
bảo mật cá nhân, với nguyên tắc ưu tiên bảo toàn dữ liệu và khả năng tương thích
ngược.

## Trạng thái hiện tại

Mốc hiện tại: **V1.2.0 / TASK 11.7.7**. Bảng 10.x ghi các mốc triển khai
ban đầu; các ghi chú “chưa bật” trong phần lịch sử không mô tả cấu hình hiện
tại. V1.1.0 đã có rollout V3/protocol 4; V1.2.0 giữ nguyên cơ chế đó, không
thực hiện migration hoặc sửa ENV production. Bằng chứng phát hành ở
[release V1.2.0](release-v1.2.0.md).

| Giai đoạn | Phạm vi | Trạng thái |
| --- | --- | --- |
| 10.1 | Multi-Type Vault Architecture | Đã triển khai nền tảng; chưa có form CRUD cho loại mới |
| 10.2 | Password Manager | Đã triển khai; ghi Schema V2 vẫn tắt theo mặc định |
| 10.3 | API Key Manager | Đã triển khai; ghi Schema V2 vẫn tắt theo mặc định |
| 10.4 | VPS & SSH Manager | Đã triển khai; ghi Schema V2 vẫn tắt theo mặc định |
| 10.5 | Environment Variables Manager | Đã triển khai; ghi Schema V2 vẫn tắt theo mặc định |
| 10.6 | Secure Notes & Recovery Codes | Đã triển khai; Schema V2 Write vẫn theo flag hiện hành |
| 10.7 | Custom Items & Password Generator | Đã triển khai; ghi Schema V2 production vẫn theo flag hiện hành |
| 10.8 | Dashboard, Global Search & Security Health | Đã triển khai cục bộ; không tự migrate hoặc bật ghi Schema V2 |
| 10.9 | Import & Export | Đã triển khai; không bật ghi V2 production |
| 10.10 | Security Audit, Production Testing & Release V1.0.0 | Đã hoàn tất; production read-only, không đổi hạ tầng |
| 10.11 | Production Activation & Schema V2 Rollout | Đã kích hoạt Stage A + B; không tự migrate dữ liệu production |
| 11.1 | Project Architecture & Relationship Engine | Hoàn tất; V3/protocol 4 đã rollout trong V1.1.0 |
| 11.2 | Project Manager & Project Workspace | Hoàn tất; giữ credential gốc và membership theo ID |
| 11.3 | Smart Item Linking & Service Groups | Hoàn tất; nhóm dịch vụ, chia sẻ và liên kết metadata mã hóa |
| 11.4 | Navigation & Projects-first Workspace | Đã triển khai; dùng chung Vault session, tab mặc định Projects |
| 11.5 | Unified Forms & Item Detail | Đã triển khai; form tám loại, chọn Project/liên kết và lưu nguyên tử |
| 11.6 | Integration Testing, Security Regression & Release V1.1.0 | Hoàn tất; release/rollout được ghi trong GitHub Release V1.1.0 |
| 11.7.1–11.7.6 | UI/UX Redesign | Hoàn tất Projects, nhóm/chi tiết, Authenticator, Storage, forms và Settings |
| 11.7.7 | Final UI/UX Audit, Optimization & Release V1.2.0 | Hoàn tất audit/optimization và gates cục bộ; bằng chứng phát hành cuối tại GitHub Release V1.2.0 |

## 11.7.7 — Final UI/UX Audit & V1.2.0

Đóng giai đoạn UI/UX Redesign bằng audit chức năng hiện hữu, sửa Global Search
mobile/accessibility, guard copy theo phiên và render danh sách Storage theo
bằng chứng đo. Báo cáo gồm benchmark 10/100/500/1.000 mục, bundle, ma trận
viewport/browser, kiểm thử HTTPS cô lập và checklist iPhone thật:
[TASK 11.7.7](qa/task-11-7-7/README.md). Không mở Giai đoạn 12 hoặc roadmap mới.

## 11.6 — Integration Testing & Release V1.1.0

Đã kiểm tra tích hợp các giai đoạn 11.1–11.5 cùng Dashboard, Authenticator,
Storage, Settings, import/export và PWA. Fixture chỉ dùng dữ liệu giả cho
ToolNet Service Bot, ToolNet API, Project A/B và GitHub, Neon, Cloudflare,
Render, Vercel, Telegram, VPS, ENV; kiểm tra chia sẻ item gốc, graph cleanup,
migration V1/V2→V3, backup/restore và metadata luôn ở trong encrypted envelope.
Thêm regression Quick Unlock sau migration và cross-tab lock (channel/fallback).

Phiên bản package là `1.1.0`. Kết quả, giới hạn kiểm thử và quy trình rollout/
rollback protocol 4 tại [release-v1.1.0.md](release-v1.1.0.md). Không chạy
migration hoặc tạo dữ liệu demo trên production.

## 11.2 — Project Manager & Project Workspace

Đã có Projects trong Kho lưu trữ: CRUD, ghim/yêu thích/lưu trữ, tìm kiếm/lọc/
sắp xếp, mục chưa thuộc Project, nhóm theo tám loại dữ liệu hoặc dịch vụ,
Bottom Sheet chọn loại với form module hiện có và Project chọn sẵn. Tạo item
và membership nguyên tử; bulk link/unlink không copy credentials; shared badge
và danh sách Projects; chỉnh sửa item gốc và giữ ngữ cảnh quay lại Project.
Xóa Project giữ toàn bộ item. Dùng cùng Vault session/App Shell; secret che mặc
định, metadata search cục bộ và icon cục bộ, hỗ trợ iPhone/Light/Dark/System.

Không bật ghi/migration V3 production trong giai đoạn này. Chi tiết tại
[project-manager.md](project-manager.md).

## 11.1 — Project Architecture & Relationship Engine

Đã có nền tảng Schema V3 phía client: Project entity mã hóa trong payload,
membership nhiều-nhiều theo ID, relationship item hai chiều khi truy vấn,
validation chống ID trùng/dangling/self-link, CRUD/controller dùng encrypted
commit hiện có, migration V2→V3 xác định và lặp an toàn, backup subset/project
và merge collision-aware. Giữ nguyên tám loại item, envelope và crypto hiện tại.

Ghi Schema V3 vẫn tắt theo mặc định; client V3 hiện tại dùng protocol 4. Không chạy
migration production, không thêm backend/database/table. Giao diện Projects
được bổ sung riêng ở TASK 11.2.
Trước khi kích hoạt cần rollout server-side minimum protocol 4 rồi mới bật cờ
client và đánh giá dữ liệu production/backup trong đợt riêng.

## 10.1 — Multi-Type Vault Architecture

Đã có: schema V2 với discriminated unions, validation và giới hạn UTF-8,
migration V1/V2 trong bộ nhớ, downgrade fail-closed, controller thống nhất,
backup/restore và offline đọc được V2, tab Kho lưu trữ với số lượng thực tế,
tài liệu và bộ regression. Import/export riêng cho từng loại thuộc giai đoạn 10.9.

Tiêu chí hoàn thành: V1 và V2 đều giải mã được; TOTP không đổi sau migration;
không ghi V2 tự động; client cũ fail-closed; production giữ nguyên bản hiện tại
nếu chưa đủ điều kiện deploy.

## 10.2 — Password Manager

Đã có: danh sách, form trong sheet, chi tiết với che/hiện và copy từng trường,
liên kết TOTP theo ID, tìm kiếm/lọc/sắp xếp, favorite, nhân bản, xóa có xác
nhận, icon cục bộ, URL an toàn, migration V1→V2 tường minh và bảo vệ ghi phía
server bằng `X-ToolNet-Vault-Write-Protocol`. Không tự tải favicon bên ngoài,
không lưu plaintext trên server và không hiển thị mật khẩu ngoại tuyến.

Chưa có: import Chrome/Apple Passwords/Bitwarden/1Password. Ghi V2 production
cần rollout riêng.

## 10.3 — API Key Manager

Đã có: provider presets cục bộ, project/environment filters, expiration
tracking, copy tools (Authorization Header/env var/JSON), secret ẩn mặc định,
mixed-type backup/restore và bảo vệ ghi phía server. Không gọi API provider,
không tải logo bên ngoài và không export credential plaintext.

Chưa có: import từ trình duyệt/password manager khác. Ghi V2 production cần
rollout riêng.

## 10.4 — VPS & SSH Manager

Đã có: danh sách theo phong cách Apple Passwords/Linear, thêm/sửa/xóa có xác
nhận, nhân bản ID mới, favorite, tìm kiếm và lọc theo provider/project/region/
OS/auth method/gia hạn, provider và OS preset cục bộ, dữ liệu máy chủ, đăng
nhập, tài nguyên và thanh toán, SSH command/config generator với chặn injection,
nhập key từ file với fingerprint SHA-256 cục bộ, renewal tracking và quản lý
chi phí theo từng tiền tệ. Secret che mặc định, mọi ghi qua encrypted commit,
backup/restore phân biệt hai tài khoản cùng IP và offline vẫn chỉ render TOTP.

Chưa có: Web SSH Terminal, tự kết nối/ping/scan, tạo hoặc giải mã SSH Key, xác
thực ngày gia hạn với provider và API tỷ giá. Ghi V2 production cần rollout
riêng. Chi tiết tại [ssh-manager.md](ssh-manager.md).

## 10.5 — Environment Variables Manager

Đã có: tạo file trống/import file/dán nội dung, CRUD, favorite, tìm kiếm và lọc
theo project/service/environment/duplicate/warning, parser dotenv thuần túy
không thực thi, lossless round-trip kể cả BOM/CRLF/comment/duplicate, Variables
Editor và Raw Editor, copy/tải ENV và template an toàn, so sánh A/B không auto
merge, backup/restore mixed-type theo project+service+filename+path+environment
và offline vẫn chỉ render TOTP. `rawContent` là nguồn dữ liệu duy nhất.

Chưa có: dialect shell/Docker Compose đầy đủ, kiểm tra giá trị với provider,
đồng bộ tới dịch vụ khác và Web SSH (không thuộc giai đoạn này). Ghi V2 production
cần rollout riêng. Chi tiết tại [environment-manager.md](environment-manager.md).

## 10.6 — Secure Notes & Recovery Codes

Đã có: Secure Notes CRUD, favorite/pin, metadata search, local Markdown GFM
preview với HTML/ảnh/unsafe URL bị chặn, code block copy, masked detail,
plaintext export có xác nhận; Recovery Codes CRUD, stable entry IDs, manual/
bulk/file UTF-8 preview, duplicate detection, Used/Unused, remaining warnings,
atomic replace, Password/TOTP links và plaintext export có cảnh báo. Tất cả ghi
qua controller/encrypted revision commit; offline vẫn chỉ render TOTP. Chi tiết
tại [secure-notes.md](secure-notes.md) và [recovery-codes.md](recovery-codes.md).

## 10.7 — Custom Items & Password Generator

Đã có: Custom Items CRUD qua Vault Controller, nhân bản với ID riêng, favorite,
tìm kiếm/lọc/sắp xếp, templates cục bộ, trường động có stable ID/label/order và
sensitivity, HTTP(S) URL an toàn, email/number/date/boolean validation, mã hóa
cùng envelope hiện có và backup merge mixed-type. Chi tiết nhạy cảm mặc định bị
che; thao tác copy yêu cầu xác nhận khi là secret. Password, passphrase (wordlist
cục bộ), PIN, token/API secret và UUID sử dụng Web Crypto với rejection sampling;
không có `Math.random()` hoặc network call. Password generator có thể điền thẳng
vào Password Manager hoặc field secret. Cờ ghi Schema V2 production không đổi.

Không có backend/database/service mới, attachment hoặc plaintext export riêng.

## 10.8 — Dashboard, Global Search & Security Health

Đã có Dashboard với số lượng theo loại, favorites, mục cập nhật gần đây, giới
hạn JSON trong bộ nhớ, revision/sync, snapshot ngoại tuyến và trạng thái backup
thận trọng; có lựa chọn tab mặc định lưu trên thiết bị. Global Search lập index
cục bộ trên metadata được phép, lọc theo loại/project/category/tag/favorite và
điều hướng tới module/item. ENV chỉ tìm tên biến; không tìm credential, nội dung
ENV, body Secure Note hoặc Recovery Code. Security Health chạy heuristic password,
phát hiện trùng chính xác, ngày hết hạn/gia hạn, recovery codes, liên kết hỏng và
chi phí theo tiền tệ; không gọi dịch vụ breach/provider/tỷ giá. Các cảnh báo
không chứa credential plaintext.

Điều hướng dùng chung Vault Controller; thêm item V2 bị khóa khi Schema V2 Write
không được phép. Không tự migrate Vault V1, bật cờ ghi, thêm backend, database,
telemetry hoặc dịch vụ ngoài. Chi tiết: [Dashboard](dashboard.md), [Global
Search](global-search.md), [Security Health](security-health.md).

## 10.9 — Import & Export

Đã triển khai `src/modules/import-export/`: Settings → Nhập & xuất dữ liệu (không
thêm tab), lối tắt từ Dashboard và từ toolbar Password/API Key/SSH/ENV. Import
wizard 8 bước với nhận diện định dạng theo nội dung, parser CSV/JSON/XML tự xây
và kiểm thử, 13 adapter nguồn, intermediate model chung, ánh xạ Custom CSV,
phát hiện trùng/xung đột dùng chung luật backup merge, và **một** encrypted
commit duy nhất qua Vault Controller. Export gồm backup mã hóa toàn bộ/tập con
(theo loại, project, item đã chọn) và các xuất plaintext có xác nhận + xác thực
lại Master Password.

Giữ nguyên 4 tab Bottom Navigation, PWA offline chỉ TOTP và cache version được
làm mới. Không upload file import, không gửi dữ liệu tới AI/analytics, không
endpoint plaintext, không crypto session hay database mới. Item V2 bị chặn rõ
ràng nếu Vault đang lưu V1 hoặc cờ `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=false`.
Không tự migrate, không bật ghi V2 production và không triển khai 10.10.
Chi tiết: [Import & Export](import-export.md), [Import formats](import-formats.md),
[Import security](import-security.md), [Export security](export-security.md).

## 10.10 — Security Audit & Production Testing

Kiểm tra bảo mật độc lập, thử nghiệm production với dữ liệu giả, xác nhận
điện thoại/iPad/desktop, đánh giá rollback trước khi bật ghi V2.

## Nguyên tắc khi phát triển module mới

1. Định nghĩa kiểu trong `src/core/vault/schema/types.ts`, thêm validator riêng
   và đưa vào `validateVaultItem`.
2. Dùng `createItem`/`updateItem` của controller; không tự gọi `storage.save`.
3. Mọi ghi đi qua `commit` để mã hóa, kiểm tra revision và generation.
4. Không log secret, không đưa dữ liệu giải mã vào analytics hay AI.
5. Cập nhật backup merge, offline engine và regression test trước khi bật ghi
   schema V2 cho module đó.
6. Giữ giao diện monochrome, không gradient, không hiệu ứng phát sáng, hỗ trợ
   Dark/Light/System và không yêu cầu mở khóa lại khi chuyển tab nội bộ.
