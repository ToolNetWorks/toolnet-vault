# VPS & SSH Manager

VPS & SSH Manager là nhóm thứ ba trong tab **Kho lưu trữ**. Nó dùng chung
Schema V2, Vault Controller, crypto session, encrypted commit, revision
conflict, backup/restore, Quick Unlock và auto-lock. Không có database,
backend hay service mới; không thực thi lệnh SSH và không tự kết nối tới VPS.

## Kiến trúc

```
src/modules/ssh/
  components/
    ssh-list.tsx             # container, CRUD, favorite, duplicate
    ssh-row.tsx              # dòng danh sách, không lộ secret
    ssh-form.tsx             # form nhóm theo Server/SSH/Billing/Notes
    ssh-detail.tsx           # chi tiết 6 nhóm + SSH tools
    ssh-filters.tsx          # tìm kiếm, sắp xếp, bộ lọc
    ssh-key-import.tsx       # nhập key từ file, fingerprint cục bộ
    ssh-renewal-summary.tsx  # trạng thái gia hạn + chi phí
  utils/
    ssh-providers.ts         # 17 preset cục bộ, monogram
    ssh-operating-systems.ts # 11 preset cục bộ
    ssh-display.ts           # input type, nhãn, bản sao
    ssh-search.ts            # lọc/sắp xếp/facet thuần túy
    ssh-command.ts           # validate + tạo lệnh SSH
    ssh-config.ts            # validate + tạo OpenSSH config
    ssh-key-validation.ts    # nhận diện định dạng, SHA-256, file
    ssh-renewal.ts           # trạng thái gia hạn phía client
    ssh-cost.ts              # quy đổi và tổng hợp chi phí
  index.ts
```

Dùng lại `SecretField`, `CopyButton` và `ProviderIcon` từ
`src/components/vault/`. Authenticator, Password Manager và API Key Manager
giữ nguyên giao diện và hành vi.

## Schema và validation

Type `ssh` vốn đã có trong Schema V2 với các trường bắt buộc
`serverName`, `host`, `port`, `username`, `password`, `privateKey`, `publicKey`,
`passphrase`, `provider`, `region`, `notes`. Giai đoạn 10.4 **mở rộng tương
thích ngược** bằng các trường tùy chọn:

- Máy chủ: `hostname`, `ipv4`, `ipv6`, `datacenter`, `operatingSystem`,
  `osVersion`, `serverId`, `dashboardUrl`.
- Đăng nhập: `authMethod` (`password` | `ssh_key` | `both`), `keyLabel`,
  `knownHostFingerprint`.
- Tài nguyên: `cpu`, `ram`, `storage`, `bandwidth`, `trafficLimit`,
  `architecture` (`x86_64` | `arm64`), `instanceType`.
- Thanh toán: `registeredAt`, `expiresAt`, `nextRenewalAt`, `price`, `currency`,
  `billingCycle` (`monthly` | `quarterly` | `yearly` | `custom`), `autoRenew`,
  `billingNotes`.
- Khác: `serverStatus`.

Item SSH cũ không có các trường mới vẫn hợp lệ. Validation fail-closed: port
phải là số nguyên `1..65535`, URL phải là `http/https` không kèm userinfo, ngày
phải có dạng `YYYY-MM-DD` hoặc ISO hợp lệ, giá không âm. Giới hạn UTF-8:
`privateKey`/`publicKey` tối đa 16 KiB (hằng số mới `MAX_SSH_KEY_BYTES`),
password/passphrase 4 KiB, mỗi item 256 KiB, toàn Vault 2 MiB, tối đa 1.000
item. Không trim hay thay đổi password, private key và passphrase; không cắt
ngắn dữ liệu vượt giới hạn.

## Provider và Operating System presets

Danh sách gợi ý hoàn toàn cục bộ, không tải logo/favicon và không gọi API
provider. Provider gồm AWS EC2, Google Cloud, Microsoft Azure, Oracle Cloud,
DigitalOcean, Vultr, Linode, Hetzner, OVHcloud, Contabo, Hostinger, Alibaba
Cloud, Tencent Cloud, VPS Việt Nam, Dedicated Server, Self-hosted và Custom
Provider. OS gồm Ubuntu, Debian, AlmaLinux, Rocky Linux, CentOS, Fedora, Arch
Linux, Alpine Linux, Windows Server, FreeBSD và Custom OS. Provider/OS tùy
biến và phiên bản tùy chỉnh đều được phép.

## Giao diện

Danh sách hiển thị icon, tên VPS, provider, region, OS, project, trạng thái gia
hạn và favorite; IP/hostname chỉ hiện khi người dùng bật. Không bao giờ hiển
thị password, private key hoặc passphrase trên danh sách. Chi tiết chia thành
Server Information, SSH Connection, SSH Keys, Resources, Billing & Renewal và
Project & Notes, với nút Copy riêng cho từng trường. Secret che mặc định, tự
ẩn khi rời chi tiết, chuyển tab hoặc ứng dụng vào nền.

## SSH Connection Tools

- `ssh root@203.0.113.10`
- `ssh -p 2222 root@203.0.113.10`
- `ssh -i ~/.ssh/server-key -p 22 root@203.0.113.10`

Host được kiểm tra là IPv4, IPv6 hoặc hostname; username và port được kiểm tra
nghiêm ngặt; IPv6 được đặt trong dấu `[...]` đúng cú pháp. Mọi ký tự điều
kiển, xuống dòng và ký tự shell bị từ chối; dữ liệu người dùng không bao giờ
trở thành option lệnh. Lệnh không chứa password hay private key, không dùng
sshpass, không tắt `StrictHostKeyChecking`, không thực thi và chỉ để copy.

## SSH Config Generator

Tạo cấu hình OpenSSH gồm `Host`, `HostName`, `User`, `Port`, tuỳ chọn
`IdentityFile`, `ServerAliveInterval` và `ConnectTimeout`. Alias và đường dẫn
được kiểm tra, chặn mọi injection và các directive nguy hiểm (`ProxyCommand`,
`LocalCommand`, `Match`, `Include`). Không tự sửa `~/.ssh/config`; chỉ copy hoặc
tải file do người dùng chủ động bấm. File không chứa password hay nội dung
private key.

## SSH Key Management

Nhận diện cục bộ OpenSSH/RSA/EC/PKCS#8/Encrypted Private Key và ED25519/RSA/
ECDSA Public Key. Nội dung nhiều dòng, whitespace và xuống dòng được bảo toàn.
Nhập bằng dán hoặc file từ thiết bị; file quá lớn, rỗng hoặc UTF-8 không hợp
lệ bị từ chối, không cắt ngắn. SHA-256 fingerprint chỉ được tính từ public key
định dạng OpenSSH có parser phù hợp, bằng Web Crypto ngay trên thiết bị.
Không giải mã encrypted private key, không gửi key đến server để phân tích,
không tạo key mới trong giai đoạn này.

## Renewal Tracking

Trạng thái tính hoàn toàn phía client từ `nextRenewalAt` (hoặc `expiresAt`):
không có ngày, còn hạn, sắp hết hạn trong 30 ngày / 7 ngày / 24 giờ, đã hết
hạn. Không cron job, Worker hay polling database, không tự kết luận VPS
offline hay bị xóa. Dashboard URL chỉ mở khi người dùng bấm và chỉ cho phép
http/https không userinfo.

## Cost Management

Hỗ trợ monthly, quarterly, yearly và custom; VND, USD, EUR và tiền tệ tùy
biến. Chu kỳ quarterly/yearly được quy đổi sang tháng; custom không quy đổi.
Tổng hợp theo tiền tệ, provider và project nhưng **không cộng chung** các
đơn vị khác nhau. Không gọi API tỷ giá và không thực hiện thanh toán.

## Tìm kiếm, lọc và bảo mật

Tìm kiếm cục bộ theo tên, IP, hostname, username, provider, region, OS,
project, category, tags, server ID và instance type; không tìm trong
secret và không gửi truy vấn tới server. Bộ lọc gồm favorite, provider, project,
region, OS, auth method và trạng thái gia hạn.

Mọi ghi đi qua Vault Controller và encrypted commit có revision check. Không
lưu plaintext vào Turso, LocalStorage, SessionStorage hay IndexedDB; không ghi
secret vào console, log, toast, URL hay browser history. `canUse()` được kiểm
tra trước khi hiện/copy secret. Không tuyên bố xóa tuyệt đối clipboard hay bộ
nhớ. Không gửi dữ liệu tới AI, analytics hay bên thứ ba.

## Backup & Restore

Backup `toolnet-vault-backup` v1 chứa cả Authenticator, Password, API Key và
SSH, bao gồm metadata, tài nguyên và thanh toán. Identity SSH gồm
`serverName + host + hostname + ipv4 + ipv6 + port + username` nên hai tài
k SSH khác nhau trên cùng IP không bị coi là trùng. Fingerprint so sánh
private/public key, passphrase, password, port, auth method, key label và known
host fingerprint; conflict được báo và không ghi đè credential. Master Password
rotation và Quick Unlock tiếp tục hoạt động; không export plaintext.

## Offline Mode và Schema V2 rollout

Offline chỉ render TOTP, nhưng snapshot mã hóa V2 có thể chứa SSH và engine đọc
được envelope. Không cache plaintext hay API; Service Worker cache version đổi
theo nội dung shell (`npm run pwa:build`), kèm ghi chú V2/SSH trong template.

Production giữ `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=false`. Client gửi
`X-ToolNet-Vault-Write-Protocol: 2`; server có thể chặn client cũ bằng
`VAULT_MIN_WRITE_PROTOCOL=2` (426). Không downgrade Vault V2 chứa Password, API
Key hoặc SSH về V1, không tự migration production và không đổi Cloudflare, DNS
hay SSL. Chỉ bật flag trong bản dựng cách ly của `security-smoke`.

## Kết quả kiểm thử

- `npm test`: 173 bài (26 bài SSH Manager mới).
- `npx tsc --noEmit`, `npx eslint src tests scripts`: đạt.
- `npm audit --omit=dev`: 0 vulnerability.
- `npm run build`: đạt.
- `npm run security:smoke`: PASS — tạo VPS bằng dữ liệu giả, che/hiện password,
  private key và passphrase, renewal tracking, copy SSH command/config, tải
  config, backup/restore có SSH, không plaintext trong storage/network, PWA và
  revision conflict.

## Giới hạn hiện tại

- Không Web SSH Terminal, không tự ping/scan/kết nối VPS.
- Không tạo/cập nhật/giải mã SSH Key mới trong giai đoạn này.
- Không xác thực ngày gia hạn với provider và không gọi API tỷ giá.
- Offline vẫn chỉ hiển thị Authenticator; production V2 vẫn chưa bật ghi.
- Chưa import từ định dạng backup của công cụ bên ngoài (10.9).
