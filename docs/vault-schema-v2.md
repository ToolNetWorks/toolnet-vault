# Vault Schema V2

VaultData V2 chuyển Vault từ một danh sách duy nhất
(`AuthenticatorAccount[]`) sang một tập hợp các mục được phân loại. Mọi nội
dung và metadata vẫn nằm bên trong envelope AES-256-GCM hiện tại; server chỉ
thấy ciphertext.

## Phiên bản hóa

Có hai phiên bản độc lập:

- **Envelope version 1**: định dạng mã hóa, KDF Argon2id, AAD
  `toolnet-vault:v1`. Không đổi trong Giai đoạn 10.1. Quick Unlock, salt,
  Master Password và khóa AES không thay đổi.
- **Schema version** (`version` trong dữ liệu đã giải mã): `1` (chỉ TOTP) hoặc
  `2` (đa loại). Migration chỉ đổi số này và cấu trúc mục bên trong.

`VaultData` là discriminated union giữa `VaultDataV1` và `VaultDataV2`.
Trong bộ nhớ ứng dụng luôn chuẩn hóa về `VaultDataV2` ngay sau khi mở khóa,
bất kể phiên bản lưu trên server.

## Cấu trúc chung

Mọi mục đều có `id`, `type`, `favorite`, `createdAt`, `updatedAt`. Các mục mới
có thêm `title`, `category`, `project`, `tags: string[]`. Mục `totp` giữ nguyên
cấu trúc V1 gồm `issuer`, `account`, `secret`, `algorithm`, `digits`, `period`,
`category`, `favorite` và timestamps; `title`, `project`, `tags` là tùy chọn
để không ép tài khoản Authenticator hiện có thay đổi.

## Các loại mục

| `type` | Trường chính |
| --- | --- |
| `totp` | `issuer`, `account`, `secret`, `algorithm`, `digits`, `period` |
| `password` | `serviceName`, `websiteUrl`, `username`, `email`, `password`, `notes`, `totpId?` |
| `api_key` | `provider`, `keyName`, `apiKey`, `accessToken`, `endpoint`, `environment`, `expirationDate`, `notes` |
| `ssh` | `serverName`, `host`, `port`, `username`, `password`, `privateKey`, `publicKey`, `passphrase`, `provider`, `region`, `notes`; tùy chọn: `hostname`, `ipv4`, `ipv6`, `authMethod`, `operatingSystem`, `cpu`, `ram`, `storage`, `price`, `currency`, `billingCycle`, `expiresAt`, `nextRenewalAt`, ... |
| `environment` | `projectName`, `environment`, `filename`, `rawContent` (nguồn dữ liệu duy nhất), `notes`; tùy chọn: `variables[]` legacy, `serviceName`, `relativePath` |
| `secure_note` | `content`, optional legacy-compatible `format` (`plaintext` / `markdown`), `pinned` |
| `recovery_codes` | `service`, `account`, `codes[]` (`id?`, `code`, `used`, `createdAt?`, `usedAt?`), `notes`, optional provider/account fields and Password/TOTP foreign IDs |
| `custom` | `fields[]` (`id?`, `key`, `label?`, `type`, `value`, `revealed`, `sensitive?`, `order?`), `notes`, optional `description`, `templateId` |

`environment` và `api_key` dùng `environment: "development" | "staging" |
"production"`. `custom.fields[].type` hỗ trợ `text`, `secret`, `password`, `URL`,
`email`, `number`, `multiline`, `date`, `boolean` và `code`. Stable field ID,
nhãn, sensitivity và thứ tự là tùy chọn để đọc các mục legacy; các mục mới ghi
đủ metadata cho trường. URL chỉ chấp nhận HTTP(S) không chứa thông tin xác thực;
email, số, ngày và boolean được kiểm tra theo kiểu. Không lưu file nhị phân hoặc attachment lớn; không
thực thi hay tự nạp nội dung `.env` vào môi trường server.

## Giới hạn

| Giới hạn | Giá trị |
| --- | --- |
| Số mục | 1.000 |
| Toàn Vault (UTF-8) | 2 MiB |
| Mỗi mục (UTF-8) | 256 KiB |
| Secret / khóa / giá trị trường | 4 KiB (SSH private/public key: 16 KiB; biến env: 8 KiB) |
| Ghi chú metadata | 8 KiB |
| Secure Note content | 64 KiB UTF-8 |
| Nội dung `.env` thô | 128 KiB (từ 10.5: `variables` tùy chọn, không lưu trùng secret) |
| Số thẻ / biến / mã khôi phục / trường tùy chỉnh | 20 / 200 / 100 / 50 |
| Recovery Code mới / entry | 512 bytes UTF-8 / 100 entries per item (existing schema cap retained) |

Ciphertext dạng base64 bị giới hạn 4 MiB bởi `encryption.ts`; body sync tối đa
4 MiB + 4 KiB và file backup tối đa 4 MiB + 8 KiB. Giới hạn plaintext 2 MiB
được chọn để base64 (tăng khoảng 33%) và JSON overhead vẫn nằm an toàn trong
cả ba giới hạn. Validation từ chối giá trị vượt giới hạn; không cắt ngắn secret.

## Tổ chức module

- `src/core/vault/schema/`: kiểu, hằng số phiên bản và giới hạn.
- `src/core/vault/validation/`: kiểm tra từng loại, ID trùng, kích thước UTF-8.
- `src/core/vault/migrations/`: chuẩn hóa V1/V2, xuống cấp về V1, negotiate.
- `src/core/vault/selectors/`: truy vấn không làm thay đổi dữ liệu.
- `src/core/vault/operations/`: CRUD thuần túy, bất biến.
- `src/core/vault/controller.ts`: một controller dùng chung cho toàn ứng dụng.

Module giao diện từng loại nằm trong `src/modules/<loai>/`. Secure Notes và
Recovery Codes dùng controller chung, không tạo crypto session hoặc backend.
Offline snapshot vẫn là encrypted envelope; offline UI chỉ hiển thị TOTP.

## Trạng thái ghi

Mặc định Giai đoạn 10.1 vẫn ghi schema V1 để sản xuất không thay đổi hành vi.
Controller chuẩn hóa sang V2 trong bộ nhớ, nhưng `resolveStoredData` ghi lại
đúng phiên bản đang lưu. Nếu Vault đã lưu V2 thì tiếp tục ghi V2. Ghi V2 mới
chỉ bật khi đặt `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=true` sau khi client được
cập nhật và di chuyển được gọi rõ ràng bởi người dùng. Từ Giai đoạn 10.2, server
có thể từ chối client cũ qua header `X-ToolNet-Vault-Write-Protocol` và biến
`VAULT_MIN_WRITE_PROTOCOL=2`, độc lập với cờ public của client. Xem
[password-manager.md](password-manager.md).

Trong Giai đoạn 10.6, biến production vẫn phải là
`NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=false`; các bài security smoke dùng một build
isolated với cờ `true` và database in-memory, không phải production.

## Giai đoạn 10.9 — Import & Export

Import/export không định nghĩa thêm phiên bản schema hay envelope. Backup vẫn dùng
`format: "toolnet-vault-backup"`, `version: 1` và envelope AES-256-GCM `version: 1`;
nội dung giải mã có thể là V1 hoặc V2 và được chuẩn hóa trong bộ nhớ.

- Restore backup V1/V2 và mixed-type vẫn dùng `mergeBackupData` hiện có.
- Backup tập con dùng `exportBackupSubset(ids)`: lọc `VaultDataV2` trong bộ nhớ,
  bỏ liên kết tới item ngoài phạm vi, `resolveStoredData` theo schema đang lưu,
  seal bằng khóa phiên hiện tại (IV mới). Không đổi Master Password/Quick Unlock.
- Import dùng `commitImportItems()` → một lời gọi `vault.commit(candidate)`;
  controller vẫn ghi đúng phiên bản đang lưu.
- Với item `totp`, import tiếp tục tương thích Vault V1. Với 7 loại còn lại,
  `assertV2Writable()` yêu cầu stored schema V2 **và** cờ public write V2; nếu
  không, wizard chặn trước khi ghi. Không gọi `migrateToV2()` tự động, không
  downgrade Vault V2 đã có item mới.
- `Custom JSON` (`toolnet-vault-export` v1) tạo ID mới cho từng item trong batch
  và ánh xạ lại liên kết Password ↔ TOTP ↔ Recovery Codes, tránh collision ID nguồn.

Xem [import-export.md](import-export.md) và [import-security.md](import-security.md).

## Trạng thái production sau Giai đoạn 10.11

`VAULT_MIN_WRITE_PROTOCOL=2` và `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=true` đã được
cấu hình cho Production và redeploy. Server từ chối client không gửi
`X-ToolNet-Vault-Write-Protocol: 2` (HTTP 426); client hiện tại được phép ghi V2
khi người dùng chủ động gọi migration. Production không tự động migration, không
đổi key/salt và vẫn lưu dữ liệu hiện tại nguyên vẹn. Chi tiết:
[schema-v2-rollout.md](schema-v2-rollout.md).

## Kế tiếp: Schema V3

Giai đoạn 11.1 bổ sung Schema V3 trong mã nguồn cho Project entities,
ID-only memberships và ID-only item relationships. Đây là schema mới độc lập;
không thêm các trường Project vào payload V2 vì client V2 có thể bỏ mất chúng
khi ghi. Client hiện tại yêu cầu write protocol 4 cho V3; cờ client V3 và minimum protocol server
chưa được bật trong phạm vi Task 11.1. Xem
[Project architecture](project-architecture.md),
[item relationships](item-relationships.md), và
[Project migration](project-migration.md).
