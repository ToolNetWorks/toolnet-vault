# TASK 11.7.6 — Settings và Quick Unlock

## Phạm vi

Thiết kế lại Settings, Account, Security, lock/unlock, dữ liệu, offline,
appearance, health, app info và logout. Project, Authenticator, Storage và các
Credential Forms đã hoàn tất được giữ nguyên kiến trúc và phạm vi thiết kế.

Các thay đổi chỉ dùng controller, mã hóa, PRF/WebAuthn, session/CAS, offline
snapshot, theme và import/export engine hiện có. Không thay schema, write
protocol, backend, database, hạ tầng hoặc production ENV.

## Bằng chứng giao diện

Fixture Chromium dùng dữ liệu tổng hợp cô lập; không dùng dữ liệu Vault thật.
Ma trận sau gồm 233 ảnh, với các viewport 375, 390, 430, 768 và 1440px ở cả
theme tối/sáng. Runner kiểm tra JavaScript error, tràn ngang và ở viewport
390×560 kiểm tra input 16px, input/nút tối thiểu 44px. Kết quả:

```json
{"screenshots":233,"errors":[],"viewports":[375,390,430,768,1440],"themes":["dark","light"],"synthetic":true}
```

Ảnh mẫu 390px dark:

| Màn hình | Trước | Sau |
| --- | --- | --- |
| Settings Home | ![Trước](before/settings-home-390-dark.png) | ![Sau](after/settings-home-390-dark.png) |
| Quick Unlock | ![Trước](before/quick-unlock-390-dark.png) | ![Sau](after/quick-unlock-390-dark.png) |
| Auto-lock | ![Trước](before/auto-lock-390-dark.png) | ![Sau](after/auto-lock-390-dark.png) |
| Backup / Restore | ![Trước](before/backup-390-dark.png) | ![Sau](after/backup-390-dark.png) |
| Account | ![Trước](before/account-390-dark.png) | ![Sau](after/account-390-dark.png) |
| Dashboard | ![Trước](before/dashboard-390-dark.png) | ![Sau](after/dashboard-390-dark.png) |

Ảnh trạng thái bổ sung: [Quick Unlock sẵn sàng](after/quick-unlock-ready-390-dark.png),
[hủy WebAuthn](after/unlock-quick-cancel-390-dark.png),
[lỗi Quick Unlock](after/unlock-quick-error-390-dark.png),
[đang xử lý](after/unlock-quick-loading-390-dark.png),
[phiên hết hạn](after/unlock-expired-session-390-dark.png),
[xác nhận logout](after/logout-confirm-390-dark.png),
[viewport bàn phím](after/master-password-keyboard-390x560-dark.png) và
[landscape](after/master-password-landscape-844x390-dark.png).

Ảnh đầy đủ nằm trong [before](before), [after](after); kết quả máy nằm ở
[result.json](result.json).

## Thay đổi chính

- Settings được gom theo Tài khoản, Bảo mật, Dữ liệu, Cá nhân hóa và Ứng dụng;
  mỗi mục có trang chi tiết riêng, hàng cảm ứng lớn, trạng thái thật và không
  hiển thị token hoặc metadata auth nội bộ.
- Quick Unlock yêu cầu Master Password, xác thực user verification và PRF;
  lỗi/hủy hiển thị fallback rõ ràng, credential nhập được xóa, đăng ký thất
  bại sẽ dọn record cục bộ, còn lỗi khi tắt không bị che giấu.
- Auto-lock và khóa khi chuyển ứng dụng giữ nguyên lifecycle; `canUse()` chỉ
  khóa khi tùy chọn app-switch đang bật. Lock xóa session giải mã nhưng giữ
  Vault data và offline snapshot.
- Logout có dialog accessible, khóa Vault trước, sau đó dùng endpoint logout
  cùng origin của Cloudflare Access; preview chỉ khóa local.
- Restore yêu cầu xác thực để tạo preview, hiển thị added/duplicate/conflict,
  không ghi CAS trước xác nhận và giữ mật khẩu qua bước preview/confirm.
- Offline hiển thị revision stale/current; Appearance dùng radio native,
  Settings có Dashboard/Password Generator và các tùy chọn tab/mật độ hiện có.

## Kiểm tra

- `npm test`: PASS, 379/379; 0 fail, 0 cancel, 0 skip.
- `npx tsc --noEmit`: PASS.
- `npx eslint src tests scripts`: PASS.
- `git diff --check`: PASS.
- `npm audit --omit=dev`: PASS, 0 vulnerabilities.
- `npm run build`: PASS; PWA assets và Next.js production build đều thành công.
- `npm run security:smoke`: PASS toàn bộ HTTPS smoke cô lập, gồm migration,
  CAS/revision, Quick Unlock fallback, backup preview/restore, offline,
  tab-switch lock, CSP/CSRF, import/export, Project, Authenticator và không
  có plaintext sensitive data trong storage/network.

Security smoke dùng RSA/JWT tổng hợp và database HTTPS Hrana in-memory; không
đăng nhập, đọc hoặc ghi dữ liệu production.

## Review bảo mật và giới hạn

Đã rà soát diff, selector smoke và artifact QA. Screenshot/fixture chỉ chứa dữ
liệu tổng hợp; bundle fixture tạm không được lưu trong thư mục tài liệu. Không
đổi backend, database, hạ tầng hay ENV.

Chromium không thay thế thiết bị vật lý. Chưa xác nhận iOS Safari/Android thật,
bàn phím hệ điều hành, safe-area vật lý, hành vi lifecycle nền hoặc clipboard
trên thiết bị thật. Không tuyên bố real-device QA.

## Commit và deployment

- Commit: `7c8728e653709458bc059259186b62ca4d3eaec3`.
- Thông điệp: `refactor(ui): redesign settings and quick unlock experience`.
- Đã push `main` không force; remote nhận đúng SHA.
- GitHub Actions: [ToolNet Vault CI #46629378864](https://github.com/ToolNetWorks/toolnet-vault/actions/runs/46629378864)
  **SUCCESS** trên đúng SHA; cả ba job đều success: Test/lint/typecheck/build,
  Dependency security audit và Production HTTPS security smoke.
- Vercel: [deployment ERdsiMJ5frec9siCm9uNcPiAJZG4](https://vercel.com/toolnet/toolnet-vault/ERdsiMJ5frec9siCm9uNcPiAJZG4)
  **SUCCESS**; GitHub commit status `Vercel` xác nhận deployment completed
  trên đúng SHA.
- Không tạo tag/release và không kiểm thử CRUD với dữ liệu Vault production.
