import assert from "node:assert/strict";
import { runAuthenticatorSmoke } from "./authenticator-smoke.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { runSmartLinkingSmoke } from "./smart-linking-smoke.mjs";
import { runUnifiedItemSmoke } from "./unified-item-smoke.mjs";

/** Runs against the same isolated HTTPS app, after explicit test-only V3 setup. */
export async function runProjectWorkspaceSmoke({ page, browserTools, pageTargetId, db, browserInput, browserClick, browserSelect, waitFor, hideInBackground, inspect, causeConflict, networkPayloads, dialogs }) {
  const click = (text, selector) => browserClick(page, text, selector);
  const input = (selector, value) => browserInput(page, selector, value);
  const select = (selector, value) => browserSelect(page, selector, value);
  const body = (text) => page.evaluate(`document.body.innerText.includes(${JSON.stringify(text)})`);
  const dialogClosed = async () => {
    try { await waitFor(() => page.evaluate(`!document.querySelector('[role="dialog"]')`), "project sheet closed"); }
    catch (cause) {
      const state = await page.evaluate(`({ dialogs: [...document.querySelectorAll('[role="dialog"]')].map(node => ({ label: node.getAttribute('aria-label'), classes: node.className })), invalid: [...document.querySelectorAll(':invalid')].filter(node => node.matches('input, textarea, select')).map(node => ({ id: node.id, message: node.validationMessage })), errors: [...document.querySelectorAll('[role="alert"]')].map(node => node.textContent) })`);
      throw new Error(JSON.stringify(state), { cause });
    }
  };
  const openA = async () => { await click("Workspace A", ".project-card-open"); await waitFor(() => body("Liên kết dữ liệu"), "project A opened"); };
  const back = async () => { await click("Quay lại", '.project-workspace button[aria-label="Quay lại"]'); await waitFor(() => page.evaluate(`Boolean(document.querySelector('.project-index'))`), "project list returned"); };
  const filter = async (label) => { await click("Bộ lọc dự án", 'button[aria-label="Bộ lọc dự án"]'); await click(label, '[role="radio"]'); await click("Xong", '.project-filter-sheet button'); };
  const close = () => click("Đóng chi tiết", 'button[aria-label="Đóng chi tiết"]');
  const revision = async (before, label) => waitFor(() => db.getRevision() === before + 1, `${label}: one encrypted revision`);
  const initial = inspect();

  await page.command("Page.reload", { ignoreCache: true });
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('#master-password'))`), "V3 fixture locked");
  await input("#master-password", "Synthetic-Smoke-Password-2026!");
  await click("Mở khóa");
  await waitFor(() => page.evaluate(`!document.querySelector('#master-password')`), "V3 fixture unlock", 60000);
  await click("Projects", ".nav-item");
  await waitFor(() => body("Workspace A"), "project list");
  assert.equal(await page.evaluate(`document.querySelectorAll('.project-card').length >= 2`), true);
  await input('input[aria-label="Tìm Project"]', "Workspace B");
  await waitFor(() => page.evaluate(`document.querySelectorAll('.project-card').length === 1`), "project name search");
  await input('input[aria-label="Tìm Project"]', "");
  await filter("Tên A–Z");

  // Only the project name is required, with optional fields collapsed.
  await click("Tạo Project");
  assert.equal(await page.evaluate(`document.querySelectorAll('[role="dialog"] [required]').length`), 1);
  assert.equal(await page.evaluate(`document.querySelector('[role="dialog"] details').open`), false);
  await input("#project-name", "Workspace disposable");
  let before = db.getRevision();
  await click("Lưu", '.project-save-button');
  await dialogClosed(); await revision(before, "create project");
  await click("Workspace disposable", ".project-card-open");
  await click("Tùy chọn Project", 'button[aria-label="Tùy chọn Project"]');
  await click("Chỉnh sửa Project");
  await input("#project-name", "Workspace renamed");
  await click("Thông tin bổ sung", "summary");
  await input("#project-description", "Synthetic mobile workspace");
  await input("#project-repository", "https://example.test/repository");
  await input("#project-website", "https://example.test/");
  await click("Chọn biểu tượng", 'button[aria-label="Chọn biểu tượng"]');
  await click("Mã nguồn", '.project-icon-picker button');
  await click("Xanh dương", '.project-color-picker button');
  before = db.getRevision();
  await click("Lưu", '.project-save-button');
  await dialogClosed(); await revision(before, "edit project");
  assert.equal(await body("Workspace renamed"), true);
  assert.equal(await body("Synthetic mobile workspace"), true);
  await click("Tùy chọn Project", 'button[aria-label="Tùy chọn Project"]');
  before = db.getRevision(); await click("Ghim Project", 'button[aria-label="Ghim Project"]'); await revision(before, "pin");
  before = db.getRevision(); await click("Yêu thích Project", 'button[aria-label="Yêu thích Project"]'); await revision(before, "favorite");
  before = db.getRevision(); await click("Lưu trữ Project"); await revision(before, "archive");
  await close();
  await back(); await filter("Đã lưu trữ");
  await waitFor(() => body("Workspace renamed"), "archived project group");
  await click("Workspace renamed", ".project-card-open");
  await click("Tùy chọn Project", 'button[aria-label="Tùy chọn Project"]');
  before = db.getRevision(); await click("Khôi phục Project"); await revision(before, "unarchive");
  const itemsBeforeDelete = inspect().itemCount;
  before = db.getRevision(); await click("Xóa Project", 'button[aria-label="Xóa Project"]'); await revision(before, "delete project");
  assert.equal(inspect().itemCount, itemsBeforeDelete, "Deleting a project must keep all original items");
  await filter("Tất cả dự án");
  await openA();

  // All eight types render in a single project, without mandatory subpages.
  await click("Theo loại dữ liệu", ".project-view-segment button");
  assert.equal(await page.evaluate(`document.querySelectorAll('.project-item-group').length`), 8);
  await click("Authenticator", ".project-item-group > summary");
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.project-item-group')].find(el => el.querySelector('summary').innerText.includes('Authenticator')).open`), false);
  await click("Authenticator", ".project-item-group > summary");
  await click("Theo dịch vụ", ".project-view-segment button");
  assert.equal(await body("Chưa có nhóm dịch vụ"), true, "Provider metadata never auto-merges accounts into service groups");
  await click("Theo loại dữ liệu", ".project-view-segment button");
  assert.equal(await body("Synthetic-project-password-2026!"), false, "Project list masks credentials");
  await input('input[aria-label="Tìm trong Project"]', "Synthetic-project-password-2026!");
  assert.equal(await page.evaluate(`document.querySelectorAll('.project-item-row').length`), 0, "Item search cannot find a secret");
  await input('input[aria-label="Tìm trong Project"]', "");

  // Shared list and editing reuse one original credential.
  await page.evaluate(`[...document.querySelectorAll('.project-item-row')].find(el => el.innerText.includes('Workspace shared account')).querySelector('.project-shared').click()`);
  await waitFor(() => body("Projects đang sử dụng mục"), "shared projects sheet");
  assert.equal(await page.evaluate(`document.querySelector('[role="dialog"]').innerText.includes('Workspace B')`), true);
  await close();
  await click("Workspace shared account", ".project-item-open");
  assert.equal(await body("Synthetic-project-password-2026!"), false, "Existing password detail defaults to masked");
  await click("Chỉnh sửa", '[role="dialog"] button');
  assert.equal(await page.evaluate(`Boolean(document.querySelector('[role="dialog"] .project-shared-notice'))`), true, "Shared editing notice is visible inside the active editor");
  await input("#pw-password", "Updated-synthetic-shared-credential!");
  before = db.getRevision(); await click("Lưu mật khẩu", 'button[type="submit"]'); await dialogClosed(); await revision(before, "edit shared credential");
  assert.equal(await body("Liên kết dữ liệu"), true, "Editing returns to the same project");
  assert.equal(inspect().sharedCredentialUpdated, true);
  await back(); await click("Workspace B", ".project-card-open");
  await click("Theo loại dữ liệu", ".project-view-segment button");
  assert.equal(await body("Workspace shared account"), true);

  // Multi-select link state survives search/type changes, with one commit.
  await click("Liên kết dữ liệu");
  const sharedChecked = await page.evaluate(`[...document.querySelectorAll('.project-link-row')].find(el => el.innerText.includes('Workspace shared account')).querySelector('input').checked`);
  assert.equal(sharedChecked, true);
  await input('input[aria-label="Tìm mục trong toàn Vault"]', "Workspace unassigned note");
  await page.evaluate(`document.querySelector('.project-link-row input').click()`);
  await input('input[aria-label="Tìm mục trong toàn Vault"]', "");
  await select('select[aria-label="Lọc loại dữ liệu"]', "api_key");
  await page.evaluate(`document.querySelector('.project-link-row input').click()`);
  before = db.getRevision(); await click("Xác nhận", ".project-link-confirm button"); await dialogClosed(); await revision(before, "bulk link");
  assert.equal(await body("Workspace unassigned note"), true);
  await click("Thao tác với Workspace unassigned note", 'button[aria-label="Thao tác với Workspace unassigned note"]');
  before = db.getRevision(); await click("Gỡ khỏi Project", ".project-item-action-list button"); await revision(before, "unlink");
  assert.equal(inspect().items.some((item) => item.title === "Workspace unassigned note"), true);

  // Add sheets offer all types and use the existing forms with a fixed project.
  await click("Thêm mới");
  assert.equal(await page.evaluate(`document.querySelectorAll('.project-type-picker > button').length`), 8);
  await click("Tài khoản & mật khẩu", ".project-type-picker > button");
  assert.equal(await page.evaluate(`document.querySelector('.credential-project-disclosure summary').innerText.includes('Workspace B')`), true);
  await input("#pw-title", "Workspace added credential");
  await input("#pw-password", "Synthetic-created-in-project!");
  before = db.getRevision(); await click("Lưu mật khẩu", 'button[type="submit"]'); await dialogClosed(); await revision(before, "create credential plus membership");
  assert.equal(await body("Workspace added credential"), true);
  const created = inspect();
  const added = created.items.find((item) => item.title === "Workspace added credential");
  const b = created.projects.find((project) => project.name === "Workspace B");
  assert.equal(created.memberships.some((link) => link.projectId === b.id && link.itemId === added.id), true);

  await click("Thêm mới"); await click("Authenticator", ".project-type-picker > button");
  await input("#issuer", "Workspace added TOTP"); await input("#account", "synthetic@example.test"); await input("#secret", "JBSWY3DPEHPK3PXP");
  before = db.getRevision(); await click("Lưu", '.auth-form-header button[type="submit"]'); await dialogClosed(); await revision(before, "create TOTP plus membership");
  await click("Workspace added TOTP", ".project-item-open");
  assert.equal(await body("JBSWY3DPEHPK3PXP"), false, "TOTP secret defaults to masked");
  await close();

  const remainingTypes = [
    { label: "API Keys & Tokens", title: "Workspace added API", save: "Lưu API Key", fields: [["#ak-title", "Workspace added API"], ["#ak-provider", "GitHub"], ["#ak-key-name", "Synthetic key"], ["#ak-api-key", "Synthetic-project-api-key!"]] },
    { label: "VPS & SSH", title: "Workspace added SSH", save: "Lưu VPS", fields: [["#ssh-title", "Workspace added SSH"], ["#ssh-server-name", "Synthetic project server"], ["#ssh-host", "192.0.2.20"], ["#ssh-username", "root"], ["#ssh-password", "Synthetic-project-ssh!"]] },
    { label: "Environment Variables", title: "Workspace added ENV", save: "Lưu ENV", fields: [["#env-title", "Workspace added ENV"]] },
    { label: "Recovery Codes", title: "Workspace added recovery", save: "Lưu Recovery Codes", fields: [["#recovery-title", "Workspace added recovery"], ["#recovery-service", "GitHub"], ["#recovery-manual", "synthetic-project-recovery"]] },
    { label: "Mục tùy chỉnh", title: "Workspace added custom", save: "Lưu mục", fields: [["#custom-title", "Workspace added custom"], [".custom-field-grid label:first-child input", "Synthetic field"], [".custom-field-grid label:nth-child(2) input", "synthetic_key"], ['[id^="custom-value-"]', "synthetic-project-custom"]] },
    { label: "Ghi chú bảo mật", title: "Workspace added note", save: "Lưu ghi chú", fields: [["#note-title", "Workspace added note"], ["#note-content", "synthetic-project-note"]] },
  ];
  for (const entry of remainingTypes) {
    await click("Thêm mới"); await click(entry.label, ".project-type-picker > button");
    assert.equal(await page.evaluate(`document.querySelector('.credential-project-disclosure summary').innerText.includes('Workspace B')`), true);
    if (entry.label === "Environment Variables") assert.equal(await page.evaluate(`document.querySelector('#env-project-name').value`), "Workspace B");
    for (const [selector, value] of entry.fields) await input(selector, value);
    if (entry.label === "Environment Variables") { await click("Raw", ".credential-segment button"); await input("#env-raw-editor", "TOKEN=synthetic-project-env"); await click("Áp dụng vào bản nháp"); }
    if (entry.label === "Recovery Codes") await click("Thêm mã");
    before = db.getRevision(); await click(entry.save, 'button[type="submit"]'); await dialogClosed(); await revision(before, `create ${entry.label} plus membership`);
    assert.equal(await body(entry.title), true);
    await click(entry.title, ".project-item-open");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('[role="dialog"]'))`), "existing item detail opens in project");
    await close();
  }
  const allCreated = inspect();
  assert.equal(new Set(allCreated.items.filter((item) => item.title.startsWith("Workspace added")).map((item) => item.type)).size, 8, "Every module form creates its item in the workspace");
  await runUnifiedItemSmoke({ page, db, browserClick, browserInput, browserSelect, waitFor, inspect, dialogs });
  await runSmartLinkingSmoke({ page, db, browserClick, browserInput, browserSelect, waitFor, inspect, networkPayloads });
  await runAuthenticatorSmoke({ page, db, browserClick, browserInput, browserSelect, waitFor, inspect, networkPayloads });
  await click("Theo loại dữ liệu", ".project-view-segment button");
  await click("Workspace added note", ".project-item-open");
  before = db.getRevision(); await click("Xóa", '.danger-button'); await dialogClosed(); await revision(before, "delete original item returns to project");
  assert.equal(await page.evaluate(`document.querySelector('.project-workspace h1')?.innerText`), "Workspace B");

  // Mobile sizing and tab navigation retain the same open Vault session/project.
  await page.command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert.equal(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, "iPhone workspace must not overflow horizontally");
  await click("Thêm mới");
  assert.equal(await page.evaluate(`document.querySelector('[role="dialog"]').getBoundingClientRect().width <= innerWidth`), true);
  await close();
  await click("Cài đặt", ".mobile-navigation button");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.settings-index'))`), "mobile Settings index");
  await click("Tự động khóa", ".unified-settings-row");
  await click("5 phút", ".settings-choice");
  assert.equal(await page.evaluate(`document.querySelector('input[name="auto-lock"][value="300"]')?.checked`), true, "Settings preserves the supported five-minute auto-lock value");
  await click("Projects", ".mobile-navigation button");
  assert.equal(await page.evaluate(`document.querySelector('.project-workspace h1')?.innerText`), "Workspace B");
  assert.equal(await page.evaluate(`Boolean(document.querySelector('#master-password'))`), false);
  await page.command("Emulation.clearDeviceMetricsOverride");
  await back(); await click("Mục chưa thuộc dự án", '.unclassified-row');
  await click("Theo loại dữ liệu", ".project-view-segment button");
  assert.equal(await body("Workspace unassigned note"), true);
  await back(); await openA();

  const screenshotDir = "/tmp/opencode/task-11-4-screenshots";
  await mkdir(screenshotDir, { recursive: true });
  const saveScreenshot = async (name) => {
    const shot = await page.command("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await writeFile(`${screenshotDir}/${name}.png`, Buffer.from(shot.data, "base64"));
  };
  const goTab = (label, width) => click(label, width <= 768 ? ".mobile-navigation button" : ".nav-item");
  await back();
  for (const width of [375, 390, 430, 768, 1024, 1440]) {
    await page.command("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width <= 768 });
    for (const theme of ["light", "dark"]) {
      await page.evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
      assert.equal(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `${width}px ${theme} Project view must not overflow horizontally`);
      assert.equal(await page.evaluate(`(getComputedStyle(document.querySelector('.mobile-navigation')).display !== "none") === (innerWidth <= 768)`), true, `${width}px navigation mode`);
      await saveScreenshot(`projects-${width}-${theme}`);
      await goTab("2FA", width);
      await waitFor(() => page.evaluate(`Boolean(document.querySelector('.otp-row'))`), "responsive authenticator screen");
      assert.equal(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `${width}px 2FA view must not overflow`);
      await saveScreenshot(`2fa-${width}-${theme}`);
      if (width === 390 && theme === "dark") {
        await click("Tùy chọn", '.otp-row button[aria-haspopup="dialog"]');
        await waitFor(() => page.evaluate(`Boolean(document.querySelector('[role="dialog"]'))`), "OTP action sheet");
        await page.command("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
        await page.command("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
        assert.equal(await page.evaluate(`[...document.querySelectorAll('[role="dialog"]')].at(-1).contains(document.activeElement)`), true, "OTP sheet keeps keyboard focus inside");
        await saveScreenshot("2fa-actions-390-dark");
        await click("Đóng chi tiết", 'button[aria-label="Đóng chi tiết"]');
      }
      await goTab("Vault", width);
      assert.equal(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `${width}px Vault list must not overflow`);
      await saveScreenshot(`vault-${width}-${theme}`);
      await goTab("Cài đặt", width);
      assert.equal(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth`), true, `${width}px Settings index must not overflow`);
      await saveScreenshot(`settings-${width}-${theme}`);
      await goTab("Projects", width);
    }
  }
  await click("Workspace A", ".project-card-open");
  await page.command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.evaluate(`document.documentElement.dataset.theme = "light"`);
  await click("Thêm mới");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('[role="dialog"]'))`), "add item bottom sheet");
  assert.equal(await page.evaluate(`document.querySelector('[role="dialog"]').getBoundingClientRect().width <= innerWidth`), true);
  await saveScreenshot("project-add-sheet-390-light");
  await click("Tài khoản & mật khẩu", ".project-type-picker > button");
  await input("#pw-title", "");
  await page.evaluate(`document.querySelector('#pw-title').focus()`);
  await page.command("Emulation.setDeviceMetricsOverride", { width: 390, height: 560, deviceScaleFactor: 1, mobile: true });
  assert.equal(await page.evaluate(`(() => { const button = document.querySelector('.pw-sheet button[type="submit"]'); return Boolean(button && button.getBoundingClientRect().bottom <= innerHeight + 1); })()`), true, "Save stays visible when the mobile viewport shrinks for a keyboard");
  await page.command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
   await click("Đóng chi tiết", 'button[aria-label="Đóng chi tiết"]');
  await dialogClosed();
  await page.command("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  console.log(`Responsive visual smoke: PASS (375, 390, 430, 768, 1024, 1440px; Light/Dark; screenshots at ${screenshotDir}; isolated synthetic Vault data).`);

  // Background locking clears project sheets and drafts before reauthentication.
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.project-workspace h1')?.innerText === "Workspace A" && [...document.querySelectorAll('.project-workspace button')].some((button) => button.innerText.includes("Thêm mới")) && !document.querySelector('[role="dialog"]'))`), "Project A restored after keyboard viewport check");
  await click("Thêm mới");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('[role="dialog"]'))`), "background-lock add item sheet");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.project-type-picker'))`), "add item picker before background-lock test");
  await click("Tài khoản & mật khẩu", ".project-type-picker > button");
  await input("#pw-title", "Unsaved project draft");
  const beforeLock = db.getRevision();
  await hideInBackground(page, browserTools, pageTargetId);
  assert.equal(await page.evaluate(`Boolean(document.querySelector('#master-password'))`), true);
  assert.equal(await body("Unsaved project draft"), false);
  assert.equal(db.getRevision(), beforeLock);
  await input("#master-password", "Synthetic-Smoke-Password-2026!"); await click("Mở khóa");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.project-index'))`), "unlock restores Projects with no project drafts", 60000);
  await click("Projects", ".nav-item"); await openA();

  const beforeExpiry = db.getRevision();
  await page.evaluate(`window.__projectSmokeNow = Date.now; Date.now = () => window.__projectSmokeNow() + 86400000`);
  await click("Thêm mới");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('#master-password'))`), "expired project session auto-locks before opening a form");
  await page.evaluate(`Date.now = window.__projectSmokeNow; delete window.__projectSmokeNow`);
  assert.equal(db.getRevision(), beforeExpiry, "An expired session cannot write project data");
  await input("#master-password", "Synthetic-Smoke-Password-2026!"); await click("Mở khóa");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.project-index'))`), "unlock after project session expiry", 60000);
  await click("Projects", ".nav-item"); await openA();

  // A concurrent encrypted write makes the next project write fail closed.
  const conflictRevision = db.getRevision();
  await causeConflict();
  await click("Tùy chọn Project", 'button[aria-label="Tùy chọn Project"]');
  await click("Ghim Project", 'button[aria-label="Ghim Project"]');
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('#master-password'))`), "project revision conflict locks Vault");
  assert.equal(db.getRevision(), conflictRevision + 1, "Stale project write cannot overwrite the concurrent revision");
  assert.equal(inspect().itemCount, initial.itemCount + 7, "Eight explicit creates and one explicit item delete; link/unlink/project deletion never copy or remove credentials");
  for (const secret of ["Workspace A", "Workspace added credential", "Updated-synthetic-shared-credential!", "Synthetic-created-in-project!"]) {
    assert.equal(networkPayloads.some((payload) => payload.includes(secret)), false, "Project metadata and credentials stay encrypted in transit");
  }
  console.log("Project workspace HTTPS smoke: PASS (CRUD, all 8 types, sharing, atomic create/link/unlink, search, grouping, iPhone layout, session navigation, background lock, revision conflict).");
}
