# Bảo mật import

## Nguyên tắc

1. **Client-only.** File được đọc bằng `File.arrayBuffer()`/`File.text()` trong trình
   duyệt. Không endpoint nào nhận nội dung import; không upload lên AI, analytics hay
   dịch vụ bên ngoài.
2. **Không lưu raw import.** Nội dung file tồn tại trong state của wizard và bị xóa sau
   khi commit hoặc đóng. Không ghi vào IndexedDB, localStorage hay service worker cache.
3. **Không log secret.** Thông báo lỗi của validator được che bằng `[đã che]` nếu có chứa
   giá trị bí mật; báo cáo chỉ gồm số lượng và lý do chung.
4. **Không thực thi.** Không `eval`, `new Function`, macro, script, shell, external
   entity, network request, URL auto-open hay render HTML thô từ file import.

## Kiểm tra trước khi parse

- Kích thước file ≤ 4 MiB; UTF-8 hợp lệ (TextDecoder `fatal: true`); chặn NUL.
- Sau parse: giới hạn 2.000 bản ghi, 200 cột, 24 cấp độ, 20.000 node.
- Trường ≥ 256 KiB bị từ chối. Không tự cắt ngắn secret.

## Prototype pollution & XSS

`parseSafeJson` dùng reviver từ chối các khóa `__proto__`, `prototype`, `constructor`
(trước khi giải mã escape). `parseSafeXml` từ chối mọi khai báo `<!...` và thực thể lạ.
UI chỉ render title/metadata dạng text; secret luôn hiển thị `SECRET_MASK`.

## Session & vòng đời

- Mỗi bước async kiểm tra `vault.canUse()`. Vault khóa hoặc đổi session → hủy thao tác.
- Không giữ file plaintext/secret trong UI lâu hơn cần thiết; sau commit xóa `file`,
  `backupPassword` và `analysis`.
- Không có callback cũ được phép commit: `vault.commit()` kiểm tra `generation`
  và `canUse()` trước và sau seal/save.
- Không tự lưu draft khi đã khóa; PWA offline chỉ hiển thị Authenticator.

## Schema V2 Write Protection

- Production giữ `NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE=false`.
- Với item `totp`, import vẫn tương thích Vault V1.
- Với 7 loại còn lại, `assertV2Writable()` yêu cầu **schema đang lưu là V2** **và**
  cờ write V2 được bật; nếu không, wizard chặn trước bước ghi với thông báo rõ ràng.
- Import không gọi `migrateToV2()`, không downgrade Vault V2 và không đổi header
  `X-ToolNet-Vault-Write-Protocol`.

## Atomic commit

`commitImportItems()` xây một `VaultDataV2` candidate trong bộ nhớ, validate toàn bộ,
kiểm tra 1.000 item / 2 MiB / 256 KiB mỗi item, kiểm tra `canUse()`, rồi gọi **một**
`vault.commit(candidate)`. Controller thực hiện normalize theo schema đang lưu,
seal bằng session key (IV mới), `storage.save(envelope, revision)` với compare-and-swap.

- Không commit từng item lên Turso.
- Thất bại → báo thất bại, không báo nhập một phần.
- Revision conflict → fail-closed, yêu cầu mở khóa lại; không retry tự động gây trùng item.

## Duplicate & conflict

Dùng chung `vaultItemIdentity`/`vaultItemFingerprint` của backup merge. Cùng danh tính
khác credential là **conflict**, không phải duplicate. Mặc định bỏ qua; giữ cả hai hoặc
thay thế phải do người dùng chọn. Thay thế làm việc trên candidate, kiểm tra revision bởi
commit và không phá vỡ ID liên kết. Không tự merge bộ Recovery Codes khác nhau, không tự
ghi đè SSH private key hay ENV content.

## Giới hạn và báo cáo

Nếu vượt giới hạn, UI hiển thị số item phù hợp và cho bỏ chọn; không tự động cắt secret
hay tự động loại bỏ item. Báo cáo cuối cùng phân biệt Imported / Skipped / Duplicate /
Conflict / Failed và chỉ báo thành công khi commit trả về `true` và phiên còn hợp lệ.
