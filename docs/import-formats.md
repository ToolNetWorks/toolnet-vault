# Định dạng import được hỗ trợ

Tài liệu đối chiếu các định dạng export thực tế. Chúng tôi không giả định mọi
phiên bản ứng dụng đều có cùng schema; khi cột khác phiên bản, ứng dụng báo
trường không hỗ trợ trong bước xem trước thay vì đoán.

## Nguồn tài liệu chính thức đã đối chiếu

- Chrome / Google Password Manager: <https://support.google.com/chrome/answer/95606> —
  xác nhận luồng **Settings → Export Passwords → Download file**; CSV là định dạng plaintext.
- Bitwarden: <https://bitwarden.com/help/export-your-data/> — xác nhận `.json` (plaintext),
  `.csv` (plaintext), `.json` (encrypted) và `.zip`; chỉ JSON gồm Cards/Identities/passkeys/SSH keys.
- 1Password: <https://support.1password.com/export/> — xác nhận CSV chỉ gồm
  Title, Website, Username, Password, One-time password, Favorite, Archived, Tags, Notes;
  **không** gồm security questions, linked items, custom fields; 1PUX/1PIF là định dạng riêng.

Các nguồn khác (Apple Passwords, Edge, Firefox, LastPass, KeePass, Google
Authenticator) được đối chiếu qua các bản export CSV/XML mẫu giả lập trong test;
không dùng dữ liệu thật của người dùng.

## Bảng định dạng

| Nguồn | Định dạng | Cột/khóa nhận diện | Ghi chú |
| --- | --- | --- | --- |
| Apple Passwords | CSV | `Title, URL, Username, Password, Notes` (+ `OTPAuth` khi có) | Không chứa passkey/Wi-Fi/toàn bộ Keychain. |
| Google Password Manager | CSV | `name, url, username, password` (+ `note`) | Chỉ đọc file; không truy cập credential store. |
| Chrome | CSV | `name, url, username, password` (+ `note`) | URL không hợp lệ → bỏ URL, giữ nguyên mật khẩu và ghi URL gốc vào note an toàn. |
| Edge | CSV | `Website, Username, Password, Title, Notes` | Đối chiếu theo cột Website; timestamp không tự tạo. |
| Firefox | CSV | `url, username, password` (+ `title, notes, httpRealm, formActionOrigin, timeCreated, timeLastUsed, timePasswordChanged`) | Metadata timestamp chỉ báo cáo, không tạo ngày giả. |
| Bitwarden JSON | JSON | `items[]`, `folders[]`, `type: 1 login / 2 secureNote / 3 card / 4 identity`, `login.totp`, `fields[]` | Card/Identity chỉ nhập khi người dùng chủ động chọn → Custom Item. Attachment/passkey/SSH key báo cáo là chưa hỗ trợ. |
| Bitwarden CSV | CSV | `folder, favorite, type, name, notes, uri, username, password, totp` | `secure note` → SecureNote; `login` → Password + TOTP liên kết. |
| 1Password | CSV | `Title, Website, Username, Password, Notes, Tags, One-time password, Favorite` | Archived / security questions / linked items / custom fields được liệt kê là không hỗ trợ. |
| LastPass | CSV | `url, username, password, extra, name, grouping, fav` | `http://sn` hoặc tên chứa “Secure Note” → SecureNote; grouping → Category. |
| KeePass | CSV hoặc XML | CSV: `Title, Username, Password, URL, Notes, Group, Tags`; XML: `KeePassFile/Root/Group/Entry/String{Key,Value}` | Custom field → Custom Item; TOTP từ `TimeOtp-Secret-Base32`. Attachment/binary bỏ qua. |
| Google Authenticator | URI | `otpauth://totp/...`, `otpauth-migration://offline?data=...`, Base32 thô | Dùng lại parser có sẵn (`parseImport`, `parseOtpAuth`, protobuf reader). HOTP bị từ chối. |
| ToolNet Vault Backup | JSON | `{format:"toolnet-vault-backup", version:1, envelope}` | Giải mã bằng Master Password của backup; seal lại bằng khóa phiên hiện tại. |
| ToolNet JSON export | JSON | `{format:"toolnet-vault-export", version:1, items[]}` | 8 loại item; ID được ánh xạ lại trong batch. |
| Custom CSV | CSV | Do người dùng ánh xạ | Không tự suy cột token thành password. Cấu hình ánh xạ không chứa secret. |
| Custom JSON | JSON | `{type, ...fields}` hoặc `{items:[...]}` | Mọi item vẫn qua `validateVaultItem`; khóa `__proto__/prototype/constructor` bị chặn. |

## Không hỗ trợ

| Định dạng | Lý do | Khuyến nghị |
| --- | --- | --- |
| `.1pux`, `.1pif` | Giải nén/giải mã chưa được kiểm chứng và kiểm thử | Export CSV từ 1Password |
| `.kdbx` | Không tự xây cơ chế giải mã KDBX | Export XML hoặc CSV từ KeePass |
| Backup mã hóa bên thứ ba | Không có parser đáng tin cậy | Dùng backup mã hóa ToolNet Vault |
| Passkey / CXP / credential exchange | Không có mapping an toàn trong giai đoạn này | Giữ nguyên tại ứng dụng gốc |
| HOTP | Không tự chuyển sang TOTP | Giữ nguyên tại ứng dụng gốc |

## CSV

Parser RFC 4180 tự xây dựng, có test: UTF-8/BOM, LF/CRLF, field đặt trong dấu
ngoặc kép, dấu phẩy trong giá trị, escape `""`, giá trị nhiều dòng, field rỗng,
Unicode/tiếng Việt, khoảng trắng đầu/cuối, số có số `0` đầu. Không dùng `split(",")`
hay `split("\n")`. Không trim password/token và không ép kiểu số/ngày.

## JSON

`JSON.parse` + reviver chặn `__proto__`, `prototype`, `constructor`; giới hạn độ sâu
24 và 20.000 node; không `eval`, không `new Function`, không truy cập URL trong JSON.

## XML

Parser tối giản chỉ cho KeePass: từ chối `<!DOCTYPE`, `<!ENTITY`, CDATA, comments,
processing instruction, thực thể tự định nghĩa; chỉ mở rộng 5 thực thể chuẩn và
tham chiếu số bị giới hạn. Không network, không script, không attachment/binary.
Nếu file có cấu trúc ngoài phạm vi, import báo rõ thay vì đoán.
