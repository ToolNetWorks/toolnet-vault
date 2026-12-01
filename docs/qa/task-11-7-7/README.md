# TASK 11.7.7 — Final UI/UX Audit, Optimization & Release V1.2.0

Ngày kiểm tra: **2026-12-01**. Baseline:
`968f22b0503b075fcecd9291d2ed0992b4cba37b` trên `main`; package trước audit
`1.1.0`. Đây là bước đóng UI/UX Redesign, không mở Giai đoạn 12.

## Phạm vi và cách kiểm tra

Rà soát AppShell/navigation, Projects, service groups, tám loại credential,
Smart Linking/shared originals, Global Search, Settings/unlock,
backup/import/export, Authenticator offline/PWA và Security Health. Giữ tokens
monochrome, structure và chức năng đã có. Không dọn CSS diện rộng.

Có hai lớp kiểm tra riêng:

- `scripts/release-ui-audit.mjs` bundle các component/AppShell thật với controller
  synthetic có sẵn, React production profiling, trên HTTP loopback. Lớp này đo
  render và kiểm bố cục/keyboard/theme; không được coi là integration auth,
  encryption hoặc persistence. Không có route fixture trong ứng dụng production.
- `npm run security:smoke` build ứng dụng production trong thư mục tạm, dùng
  **HTTPS**, RSA/JWT giả và database Hrana in-memory cách ly. CRUD, auth,
  encryption/CAS, backup/import/export và offline chạy qua engine thật. Không
  truy cập Vault/database/credential production, không bypass Access và không
  seed dữ liệu demo lên production.

Đối chiếu tài liệu/ảnh các TASK [11.7.1](../task-11-7-1/README.md),
[11.7.3](../task-11-7-3/README.md), [11.7.4](../task-11-7-4/README.md),
[11.7.5](../task-11-7-5/README.md), [11.7.6](../task-11-7-6/README.md).
**TASK 11.7.2 thiếu README trong Git** tại baseline. Audit đã đọc artifact tạm
`/tmp/opencode/task-11-7-2/result.json` (30 ảnh, 375/390/430/768/1440px,
dark/light, failures rỗng) và xem contact sheet Projects/nhóm dịch vụ. Đây là
bằng chứng lịch sử cục bộ; báo cáo này không tuyên bố nó là tài liệu đã commit.

## Phát hiện và sửa hẹp

| Phát hiện | Mức độ | Xử lý và kiểm chứng |
| --- | --- | --- |
| Topbar bị ẩn ở workspace redesign khiến Global Search thiếu launcher cảm ứng | Medium | Nút search trên header chính Projects, Authenticator, Storage và Settings; giữ Ctrl/Cmd+K, focus trap/return và điều hướng về mục gốc |
| Search mobile có select 12px, cancel nhỏ, thiếu liên hệ combobox/listbox | Medium | Select 16px/44px, cancel 44px; nhãn danh mục/nhãn, active descendant và cuộn kết quả đang chọn; dialog theo visual viewport |
| Import nhiều Recovery Codes vượt chiều rộng sheet ở viewport hẹp | Medium | Grid `minmax(0,1fr)`, giới hạn file input/label trong sheet; không đổi parser hoặc mã |
| Global CSS ghi đè input Authenticator xuống 15px; input thêm ENV trong detail cũng nhỏ | Medium | Selector có phạm vi giữ 16px; giữ padding nút reveal của Authenticator |
| Copy nhóm dịch vụ chỉ kiểm `canUse()` sau await, có thể trả thành công cho phiên mới | Medium | Dùng `copyCredential` cùng session generation; regression helper đã có kiểm đúng bytes và phiên đổi trong lúc chờ clipboard |
| Mở detail Storage render lại toàn danh sách dù dữ liệu không đổi | Performance | `memo(StorageRows)`, callbacks ổn định; recent IDs chỉ làm đổi base rows trong recent view. Không virtualization, không giảm số mục |

Không thay controller, schema, crypto/KDF hoặc business engine. Copy guard chỉ
ngăn phản hồi thành công của phiên cũ; không thu hồi được nội dung đã giao cho
clipboard hệ điều hành. Không phát hiện Critical/High chưa xử lý trong phạm vi
kiểm tra đã ghi nhận; điều này không thay thế penetration test hoặc QA thiết bị.

## Ma trận browser và coverage

Chromium headless kiểm tra **320, 375, 390, 393, 430, 768, 1024, 1440px**,
mỗi width ở dark và light. Projects index/detail, groups, bốn workspace,
Global Search và giữ Project context khi đổi tab có assertion tại từng tổ hợp.
Bảy loại Storage có create/detail tại toàn bộ ma trận; TOTP dùng fixture riêng
và form ở 393px. Những form trước đây được kiểm sâu ở TASK 11.7.5 không được
tuyên bố đã kiểm lại mọi trạng thái trên mọi width trong audit này.

Search còn có Shift+Tab/Tab vòng focus, Escape trả focus về launcher,
viewport **393×420** mô phỏng bàn phím và **844×390** landscape. System theme
được chọn trong Settings rồi đổi OS scheme light/dark. Đây là mô phỏng
viewport, không phải bàn phím iOS thật. Runner kiểm lỗi JavaScript, tràn ngang,
Project context và input nhỏ hơn 16px ở viewport đến 768px.

WebKit được cài trong lượt audit; smoke 390×844 dark kiểm Projects, Storage
và Global Search. Phạm vi WebKit này hẹp hơn ma trận Chromium; không được coi
là Safari trên iPhone hoặc toàn bộ tám module đã qua WebKit.

Kết quả cuối: **116 screenshot**, không page error, không overflow/context
regression và không input dưới 16px tại width ≤768px; WebKit **27.2 PASS**.
[Kết quả máy](evidence/visual-after.json), [baseline](evidence/visual-before.json)
và [toàn bộ ảnh](screenshots). Đã xem ảnh baseline và các contact sheet sau sửa,
đặc biệt header 320px, tám form, search viewport thấp/landscape, System theme
và WebKit; không tuyên bố đã review thủ công từng trạng thái của toàn bộ ma trận.

| Minh chứng | Ảnh |
| --- | --- |
| Search 320px trước/sau | [Trước](findings/search-before-320-dark.png) · [Sau](screenshots/search-320-dark.png) |
| Recovery import bị cắt trước sửa | [Lỗi](findings/recovery-before-320-dark.png) · [Form sau sửa](screenshots/recovery-create-320-dark.png) |
| Header mobile và desktop | [Contact sheet](screenshots/after-overview.jpg) |
| Tám biểu mẫu | [Contact sheet](screenshots/after-forms.jpg) |
| Viewport thấp, System theme và WebKit | [Contact sheet](screenshots/after-search-theme.jpg) |
| Đối chiếu artifact lịch sử TASK 11.7.2 | [Contact sheet cục bộ đã lưu lại](screenshots/task-11-7-2-contact.jpg) |

| Chức năng | Bằng chứng bổ sung |
| --- | --- |
| Project/group create/edit, membership/shared original, unlink/xóa không cascade credential | Project và Smart Linking HTTPS smoke; unit integration/schema/relationship |
| Tám loại credential, masking/reveal/copy, validate, dirty-close, context và multiline secret | Unified-item HTTPS smoke; module smoke và unit tests |
| Search metadata, filter, query cleanup, target navigation, không gửi query lên server | HTTPS smoke và runner browser |
| Settings, unlock/session, Quick Unlock cancel/error/fallback, auto-lock/background | HTTPS smoke, tests và QA 11.7.6; không mô phỏng thành công Face ID thật |
| Backup download/reauthenticated merge preview/restore, import/export | HTTPS smoke, parser/session guards và unit integration |
| PWA offline chỉ TOTP, lock khi chuyển nền/file picker, không lưu plaintext | HTTPS smoke và PWA/unit tests |
| Security Health/counts và Dashboard | HTTPS smoke, local selectors; không gửi secret để chấm điểm |

## Benchmark và bundle

Chromium **158.0.8127.88**, Node **24.22.3**, Linux, Intel Broadwell 2 logical
CPU, RAM host **2.063.380.480 byte**, headless, không CPU/network throttle.
React production profiling build; action→DOM-ready bằng Playwright và React
`actualDuration`. Mỗi cỡ dữ liệu dùng **3 fresh browser contexts**, báo cáo
**median**; raw samples/commits/heap/long tasks được giữ trong JSON.

Fixture chứa bảy loại Storage, ba Projects và groups; TOTP được kiểm riêng,
không nằm trong benchmark Storage. Kích thước JSON UTF-8 tương ứng
10/100/500/1.000 mục là **5.603 / 50.251 / 250.615 / 501.536 byte**, dưới
2 MiB nên cả bốn mức đều chạy đủ, không cắt ngắn hoặc bỏ mức 1.000.
Không đo Argon2id/unlock, mạng thật hoặc tốc độ iPhone. Host có các gates khác
chạy đồng thời; kết quả có nhiễu và không phải phép đo hiệu năng thiết bị cô lập.

Baseline code được bundle trước sửa; lượt bổ sung filter dùng lại đúng bundle
đó (`REUSE_BASELINE=1 BENCH_ONLY=1`), không bundle source mới giả làm baseline.
Lượt baseline ban đầu vẫn lưu trong `visual-before.json`; bảng sau dùng
[baseline có filter](evidence/benchmark-before.json) và
[lượt after đầy đủ](evidence/visual-after.json). Không trộn hai lượt baseline
trong cùng một cột.

| Mục | Chỉ số | Trước (ms) | Sau (ms) |
| --- | --- | ---: | ---: |
| 10 | Storage tất cả | 186.6 | 130.4 |
| 10 | Search Storage | 53.7 | 50.9 |
| 10 | Filter yêu thích | 135.3 | 89.5 |
| 10 | Mở detail | 125.3 | 130.1 |
| 10 | Điều hướng Projects | 106.4 | 123.1 |
| 10 | Project detail | 119.0 | 97.1 |
| 10 | Service groups | 112.7 | 71.6 |
| 10 | Mở add sheet | 104.2 | 60.4 |
| 10 | Global Search | 82.1 | 81.4 |
| 100 | Storage tất cả | 341.6 | 339.1 |
| 100 | Search Storage | 97.5 | 85.0 |
| 100 | Filter yêu thích | 143.9 | 132.3 |
| 100 | Mở detail | 152.8 | 114.2 |
| 100 | Điều hướng Projects | 98.6 | 147.8 |
| 100 | Project detail | 106.1 | 145.5 |
| 100 | Service groups | 87.1 | 163.6 |
| 100 | Mở add sheet | 99.7 | 99.1 |
| 100 | Global Search | 81.4 | 133.0 |
| 500 | Storage tất cả | 466.9 | 481.4 |
| 500 | Search Storage | 84.0 | 73.6 |
| 500 | Filter yêu thích | 150.3 | 142.2 |
| 500 | Mở detail | 256.2 | 83.1 |
| 500 | Điều hướng Projects | 190.6 | 119.4 |
| 500 | Project detail | 212.7 | 241.1 |
| 500 | Service groups | 181.4 | 157.7 |
| 500 | Mở add sheet | 127.2 | 144.5 |
| 500 | Global Search | 196.3 | 206.6 |
| 1000 | Storage tất cả | 724.1 | 652.9 |
| 1000 | Search Storage | 118.4 | 95.6 |
| 1000 | Filter yêu thích | 205.4 | 233.5 |
| 1000 | Mở detail | 470.9 | 84.4 |
| 1000 | Điều hướng Projects | 165.9 | 135.7 |
| 1000 | Project detail | 466.2 | 345.1 |
| 1000 | Service groups | 280.0 | 282.5 |
| 1000 | Mở add sheet | 254.3 | 221.5 |
| 1000 | Global Search | 286.7 | 240.3 |

Memoization có bằng chứng rõ ở mở detail: React median tại 500 mục giảm
**44,7→10,5 ms**, tại 1.000 mục **84,6→11,2 ms**; action→ready tương ứng
**256,2→83,1 ms** và **470,9→84,4 ms**. 10 mục không nhanh hơn
(125,3→130,1 ms). Không gán mọi thay đổi của bảng cho memoization: nhiều đường
không đổi source nhưng tăng/giảm theo tải host. Filter 1.000 mục tăng
205,4→233,5 ms; Global Search 100 mục tăng 81,4→133,0 ms. Các số tăng vẫn được
công bố; chưa có bằng chứng chúng là regression do code thay đổi.

| Mục | Tổng blocking trước/sau (ms) | Số long tasks trước/sau |
| --- | ---: | ---: |
| 10 | 438 / 286 | 4 / 2 |
| 100 | 723 / 699 | 7 / 9 |
| 500 | 1392 / 979 | 13 / 8 |
| 1000 | 2855 / 1892 | 20 / 15 |

Blocking là tổng `max(duration−50,0)` của long tasks trong **toàn lượt tương
tác**, median ba lượt; đây không phải Lighthouse TBT hoặc số riêng của mở
detail. Render danh sách tất cả 1.000 mục vẫn khoảng 653 ms và Project detail
345 ms trên host này; không tuyên bố đạt 60 fps hoặc mọi tác vụ dưới 100 ms.
Không virtualization vì audit chưa có bằng chứng đủ để đổi kiến trúc danh sách.

Next production build vẫn **9 JS chunks**: **1.490.617→1.492.260 byte** raw,
tăng **1.643 byte (+0,11%)**. Đây là tổng file JS `.next/static/chunks`, không
phải initial-route transfer, gzip hoặc fixture profiling bundle.
[Manifest so sánh](evidence/bundle-comparison.json). PWA content hash vẫn
`aa3c5661bc2084fe` vì offline assets không đổi; không churn cache chỉ vì bump
package. Phiên bản app info lấy từ package, hiện **1.2.0**.

## Tái lập

```sh
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node scripts/release-ui-audit.mjs after
npm test
npx tsc --noEmit
npx eslint src tests scripts
npm audit --omit=dev
npm run build
npm run security:smoke
```

Playwright/Chromium/WebKit cài ngoài dependency production. Runner mặc định
dùng Chrome `/usr/bin/google-chrome` (`CHROME_BIN` để đổi) và lưu kết quả tại
`/tmp/opencode/task-11-7-7`. Để tái tạo baseline, checkout SHA baseline trong
worktree riêng rồi mang hai QA entry/runner vào worktree đó và bundle **trước**
thay source; tên phase `before` tự nó không checkout source. `REUSE_BASELINE`
chỉ dùng nếu bundle baseline đã tồn tại, `BENCH_ONLY` chỉ chạy benchmark.

Đợt smoke sau sửa CSS từng thất bại ở điều kiện chờ mọi `.crdownload`, dù sự
kiện đúng backup `.vault` đã `completed`. Đã giữ [log lỗi](evidence/security-smoke-download-wait-failure.log)
và sửa runner chỉ chờ GUID/filename của backup cùng file hoàn tất. Restore
vẫn phải giải mã/preview/confirm qua engine thật; không bỏ assertion hoặc lấy
file thay thế để qua gate.

## Kết quả gates cuối

| Gate | Kết quả | Bằng chứng |
| --- | --- | --- |
| `npm test` | **379/379 PASS**, 0 fail/cancel/skip; 366.824 ms | [Log](evidence/final-tests.log) |
| `npx tsc --noEmit` | PASS, exit 0 | [Log](evidence/final-types.log) |
| `npx eslint src tests scripts` | PASS, exit 0 | [Log](evidence/final-eslint.log) |
| `npm audit --omit=dev` | PASS, **0 vulnerabilities** | [Log](evidence/audit.log) |
| `npm run build` | PASS, Next 16.4.6, PWA hash giữ nguyên | [Log](evidence/final-build.log) |
| `npm run security:smoke` | PASS toàn bộ HTTPS integration cách ly sau sửa wait download | [Log](evidence/final-security-smoke.log) |
| Visual/browser | PASS, 116 screenshot, Chromium + WebKit giới hạn như trên | [JSON](evidence/visual-after.json) |
| `git diff --check` | PASS | Kiểm tra trước commit |

Baseline unit cũng **379/379 PASS**, không skip; baseline build PASS. Không
giảm test count, bỏ assertion nghiệp vụ hoặc thay thế HTTPS bằng fixture UI.
Các thay đổi cuối sau lượt unit chỉ gồm CSS, runner QA và tài liệu; TypeScript,
ESLint và production build đã chạy lại trên source/CSS cuối. Runner smoke dùng
GUID download đã chạy lại toàn bộ thành công.

## Kiểm soát phát hành

Đã xác minh mốc rollback trước audit: deployment
`dpl_9zvYDfarMmaWdU3DTqb4p9ScxeQ4`, **READY**, production, source
`968f22b0503b075fcecd9291d2ed0992b4cba37b`, alias `vault.toolnet.tech`.
[Bản ghi đã lược thông tin](evidence/deployment-before-verified.json).
CI baseline run `46630139423` thành công trên cùng SHA.

Commit audit được push `main` không force. Tag `v1.2.0` chỉ được tạo khi CI
ba jobs thành công trên đúng SHA và Vercel production READY/alias domain đúng
deployment cùng SHA. **SHA phát hành, CI run ID và deployment ID sau push được
ghi trong [GitHub Release v1.2.0](https://github.com/ToolNetWorks/toolnet-vault/releases/tag/v1.2.0)**;
các log local ở đây không thay cho bằng chứng post-push. Không ghi đè tag cũ.

## Giới hạn, dữ liệu và checklist iPhone thật

Giữ **Schema V3 / Write Protocol 4**, Argon2id parameters, envelope và giới hạn
**1.000 items / 2 MiB**. Không sửa IDs, secret bytes/khoảng trắng, timestamps
hoặc relationships; không thêm cascade khi unlink/xóa group/project. Không
đổi backend/database/service, Access, DNS/SSL, Turso hoặc production ENV.

Chromium/WebKit headless và synthetic controller không xác nhận camera,
Face ID/Touch ID, PRF trên hardware, safe-area thật, system clipboard hoặc
lifecycle iOS. **Physical-device acceptance chưa được kiểm chứng.** Chủ Vault
cần chạy checklist sau trên iPhone Safari/PWA với dữ liệu thử riêng:

- [ ] 320/375/390/393/430px theo thiết bị có sẵn, portrait/landscape, home indicator
  và status bar: không che nút, không tràn ngang, vùng chạm dễ dùng.
- [ ] Light/Dark/System và thay OS theme khi app mở/nền: chữ, surface và focus rõ.
- [ ] Search, form tám loại, bàn phím mở/đóng, scroll tới trường cuối: nút Hủy/Lưu
  và kết quả vẫn truy cập được, không tự zoom input.
- [ ] Reveal/copy, cho phép/từ chối clipboard, lock rồi unlock khi copy pending:
  không có thông báo thành công của phiên cũ; secret giữ đúng khoảng trắng.
- [ ] Quick Unlock bằng Face ID/Touch ID/PRF: thành công nếu thiết bị hỗ trợ,
  hủy/từ chối/lỗi có fallback Master Password; không mất dữ liệu khi tắt.
- [ ] App switch, khóa màn hình, file picker/camera QR và quay lại: theo đúng
  tùy chọn background lock, không để lộ detail/secret.
- [ ] Add to Home Screen, đóng/mở lại, online→offline: chỉ Authenticator khả dụng;
  unlock/lock và snapshot stale/current đúng trạng thái.
- [ ] Tạo/sửa/link/shared/unlink/xóa Project/group, backup/export rồi restore
  bản thử: IDs/relationships đúng, không tự xóa credential gốc.
- [ ] VoiceOver và external keyboard nếu có: nhãn nút/field, thứ tự focus,
  chọn kết quả, đóng dialog và trả focus có nghĩa.

Checklist chưa tick không được diễn đạt như kết quả đã PASS. Rollback V3/protocol
4 và điều kiện tag/deploy ở [release notes](../../release-v1.2.0.md).
