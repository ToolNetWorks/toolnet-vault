import assert from "node:assert/strict";

/** Synthetic, reversible checks against both entry points and the real encrypted save. */
export async function runUnifiedItemSmoke({ page, db, browserClick, browserInput, browserSelect, waitFor, inspect, dialogs }) {
  const click = async (text, selector = "button, label, summary") => {
    if (selector.includes("item-action-options") || selector.includes("danger-button")) await page.evaluate(`(() => { if (!document.querySelector('.credential-action-sheet')) document.querySelector('.credential-detail-navigation button[aria-label="Thao tác mục"]')?.click(); })()`);
    if (text === "Đóng chi tiết") return browserClick(page, text, selector);
    await waitFor(() => page.evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].some(el => !el.matches(':disabled') && (el.textContent.trim().includes(${JSON.stringify(text)}) || el.getAttribute('aria-label')?.includes(${JSON.stringify(text)})))`), `unified control ready: ${text}`);
    await browserClick(page, text, selector);
  };
  const input = (selector, value) => browserInput(page, selector, value);
  const select = (selector, value) => browserSelect(page, selector, value);
  const close = () => click("Đóng chi tiết", 'button[aria-label="Đóng chi tiết"]');
  const closed = () => waitFor(() => page.evaluate(`!document.querySelector('[role="dialog"]')`), "unified sheet closed");
  const revision = (before, label = "form save") => waitFor(() => db.getRevision() === before + 1, `${label}: one atomic revision`);
  const initial = inspect();
  const exactCode = "  Synthetic·recovery!$'\\\"  ";
  const editors = {
    password: ["#pw-category", "Lưu mật khẩu"], totp: ["#category", "Lưu"],
    api_key: ["#ak-category", "Lưu API Key"], ssh: ["#ssh-category", "Lưu VPS"],
    environment: ["#env-category", "Lưu ENV"], secure_note: ["#note-category", "Lưu ghi chú"],
    recovery_codes: ["#recovery-category", "Lưu Recovery Codes"], custom: ["#custom-category", "Lưu mục"],
  };
  async function edit(item) {
    await click(item.title, ".project-item-open");
    if (item.type === "totp") {
      await click("Tùy chọn", ".auth-detail-identity button");
      await click("Chỉnh sửa", ".auth-action-group button");
      await click("Thông tin nâng cao", ".auth-form summary");
    } else await click("Chỉnh sửa", ".item-action-options button");
  }
  for (const item of initial.items.filter(item => item.title.startsWith("Workspace added"))) {
    const [selector, label] = editors[item.type];
    await edit(item);
    await input(selector, "Synthetic unified edit");
    if (item.type === "ssh") await input("#ssh-price", "12.50");
    if (item.type === "recovery_codes") {
      const beforeInvalidCode = db.getRevision();
      await input('[id^="recovery-entry-"]', `${exactCode}\nSynthetic invalid second line`);
      await click(label, 'button[type="submit"]');
      await waitFor(() => page.evaluate(`document.querySelector('.form-error')?.textContent.includes('Mã khôi phục mới phải nằm trên một dòng.')`), "multiline new recovery code is rejected without stripping bytes");
      assert.equal(db.getRevision(), beforeInvalidCode);
      await input('[id^="recovery-entry-"]', exactCode);
    }
    await page.command("Emulation.setDeviceMetricsOverride", { width: 390, height: 560, deviceScaleFactor: 1, mobile: true });
    assert.equal(await page.evaluate(`document.documentElement.scrollWidth <= innerWidth && document.querySelector('.pw-sheet').scrollWidth <= innerWidth`), true, `${item.type} editor fits the mobile viewport`);
    assert.equal(await page.evaluate(`document.querySelector('.credential-form-header button[type="submit"], .auth-form-header button[type="submit"]').getBoundingClientRect().bottom <= innerHeight + 1`), true, `${item.type} save stays visible above the keyboard`);
    await page.command("Emulation.clearDeviceMetricsOverride");
    const before = db.getRevision(); await click(label, 'button[type="submit"]'); await closed(); await revision(before);
    await edit(item);
    assert.equal(await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).value`), "Synthetic unified edit");
    if (item.type === "ssh") assert.equal(Number(await page.evaluate(`document.querySelector('#ssh-price').value`)), 12.5);
    if (item.type === "recovery_codes") assert.equal(await page.evaluate(`document.querySelector('[id^="recovery-entry-"]').value`), exactCode);
    if (item.type === "totp") await click("Hủy", ".auth-form-header button"); else await close(); await closed();
  }
  const beforeTemplates = db.getRevision();
  const templates = [
    ["Neon", "Tài khoản Neon", "#pw-service", "Neon"],
    ["Neon", "Database connection", ".custom-field-editor", 1],
    ["Neon", "API Key", "#ak-provider", "Neon"],
    ["GitHub", "Tài khoản GitHub", "#pw-service", "GitHub"],
    ["GitHub", "Personal Access Token", "#ak-provider", "GitHub"],
    ["GitHub", "SSH Key", ".custom-field-editor", 3],
    ["Cloudflare", "Tài khoản Cloudflare", "#pw-service", "Cloudflare"],
    ["Cloudflare", "API Token", "#ak-provider", "Cloudflare"],
    ["Cloudflare", "Account / Zone", ".custom-field-editor", 2],
    ["VPS", "Host & SSH", "#ssh-host", ""],
  ];
  for (const [provider, label, selector, expected] of templates) {
    await click("Thêm mới"); await select("#quick-provider", provider); await click(label, ".project-type-picker button");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.unified-item-form'))`), "template opens shared form");
    assert.equal(await page.evaluate(`document.querySelectorAll('.private-form-fields > .item-form-section').length`), 5);
    assert.equal(await page.evaluate(`document.querySelector('.private-form-fields > .item-form-section.item-advanced:last-of-type').open`), false);
    if (typeof expected === "number") assert.equal(await page.evaluate(`document.querySelectorAll(${JSON.stringify(selector)}).length`), expected);
    else assert.equal(await page.evaluate(`document.querySelector(${JSON.stringify(selector)}).value`), expected);
    assert.equal(await page.evaluate(`[...document.querySelectorAll('.unified-item-form input[type="password"], .unified-item-form textarea.secret-hidden')].every(el => el.value === '')`), true, "Templates never invent credentials");
    assert.equal(await page.evaluate(`document.querySelectorAll('.item-project-picker input:checked').length`), 1);
    await close(); await closed();
  }
  assert.equal(db.getRevision(), beforeTemplates, "Opening and discarding templates never writes");

  await click("Thêm mới"); await click("Tài khoản & mật khẩu", ".project-type-picker button");
  await click("Lưu mật khẩu", 'button[type="submit"]');
  assert.equal(await page.evaluate(`Boolean(document.querySelector('.unified-item-form :invalid'))`), true);
  assert.equal(db.getRevision(), beforeTemplates, "Required-field validation cannot write");
  await input("#pw-service", "Synthetic unsaved service");
  const beforeCancel = dialogs.count(); dialogs.respondNext(false);
  await close(); await waitFor(() => dialogs.count() === beforeCancel + 1, "dirty close prompts");
  assert.equal(await page.evaluate(`document.querySelector('#pw-service')?.value`), "Synthetic unsaved service");
  dialogs.respondNext(false);
  await page.command("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await page.command("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await waitFor(() => dialogs.count() === beforeCancel + 2, "Escape prompts once");
  assert.equal(await page.evaluate(`Boolean(document.querySelector('#pw-service'))`), true);
  await close(); await closed();
  assert.equal(db.getRevision(), beforeTemplates);

  // Editing a single original saves exact bytes, project choices and related data together.
  const exact = "  Synthetic·form!\n$'\\\"  ";
  const credential = initial.items.find(item => item.title === "Workspace added credential");
  const note = initial.items.find(item => item.title === "Workspace added note");
  await click(credential.title, ".project-item-open");
   assert.equal(await page.evaluate(`Boolean(document.querySelector('.credential-action-sheet'))`), false);
  await click("Chỉnh sửa", ".item-action-options button");
  await input("#pw-password", exact);
  await page.evaluate(`[...document.querySelectorAll('.item-project-picker .credential-project-disclosure:first-child input[type="checkbox"]')].filter(el => !el.checked).forEach(el => el.click())`);
  await click("Dữ liệu liên kết", ".item-form-section > summary");
  await page.evaluate(`(() => { const row = [...document.querySelectorAll('.credential-selection-row')].find(el => el.innerText.includes(${JSON.stringify(note.title)})); row.querySelector('input').click(); })()`);
  let before = db.getRevision(); await click("Lưu mật khẩu", 'button[type="submit"]'); await closed(); await revision(before);
  const saved = inspect();
  assert.equal(saved.memberships.filter(link => link.itemId === credential.id).length, initial.projects.length);
  assert.equal(saved.relationships.some(link => link.sourceId === credential.id && link.targetId === note.id), true);
  assert.equal(saved.itemCount, initial.itemCount);
  assert.equal(db.getVault().includes("Synthetic·form!"), false);
  await click(credential.title, ".project-item-open"); await click("Chỉnh sửa", ".item-action-options button");
  assert.equal(await page.evaluate(`document.querySelector('#pw-password').value`), exact, "Encrypted save/reopen preserves secret bytes");
  await close(); await closed();
  await click(credential.title, ".project-item-open");
  await page.evaluate(`(() => { const clipboard = navigator.clipboard; window.__formClipboard = { clipboard, write: clipboard.writeText, read: clipboard.readText }; clipboard.writeText = async () => { throw new Error('synthetic denied'); }; clipboard.readText = async () => { throw new Error('unexpected read'); }; })()`);
  await click("Sao chép Mật khẩu", 'button[aria-label="Sao chép Mật khẩu"]');
  await waitFor(() => page.evaluate(`document.body.innerText.includes('Không thể sao chép Mật khẩu')`), "copy rejection reports failure");
  assert.equal(await page.evaluate(`document.body.innerText.includes('Đã sao chép Mật khẩu')`), false);
  await page.evaluate(`window.__formClipboard.clipboard.writeText = window.__formClipboard.write`);
  await click("Sao chép Mật khẩu", 'button[aria-label="Sao chép Mật khẩu"]');
  await waitFor(() => page.evaluate(`document.body.innerText.includes('Đã sao chép Mật khẩu')`), "copy succeeds after denial");
  await page.evaluate(`window.__formClipboard.clipboard.readText = window.__formClipboard.read; delete window.__formClipboard`);
  before = db.getRevision(); await click("Gỡ liên kết", ".credential-linked-list .linked-item-row button[aria-label^='Gỡ liên kết']"); await revision(before, "unlink");
  before = db.getRevision(); await click("Yêu thích", ".item-action-options button"); await revision(before, "favorite");
  before = db.getRevision(); await click("Nhân bản", ".item-action-options button"); await revision(before, "duplicate");
  await close(); await closed();
  await click(`${credential.title} (bản sao)`, ".project-item-open");
  before = db.getRevision(); await click("Xóa vĩnh viễn", ".item-action-options button"); await closed(); await revision(before);
  assert.equal(inspect().itemCount, initial.itemCount, "Duplicate/delete keeps original and neighbors");

  // The Storage entry point uses the same empty templates and navigation guard.
  await click("Vault", ".nav-item");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.storage-workspace') || document.querySelector('#master-password'))`), "Storage navigation settled");
  const storageNavigation = await page.evaluate(`({ workspaces: [...document.querySelectorAll('.storage-workspace, .project-workspace, .auth-workspace, .dashboard-workspace')].map((element) => element.className), activeNav: [...document.querySelectorAll('.nav-item')].filter((element) => element.getAttribute('aria-current') === 'page' || element.classList.contains('active')).map((element) => element.innerText), locked: Boolean(document.querySelector('#master-password')) })`);
  assert.equal(await page.evaluate(`Boolean(document.querySelector('.storage-workspace'))`), true, `Storage tab rendered: ${JSON.stringify(storageNavigation)}`);
  await click("Thêm mục mới", '.storage-workspace button[aria-label="Thêm mục mới"]'); await click("API Keys & Tokens", ".storage-add-row");
  assert.equal(await page.evaluate(`document.querySelector('#ak-provider').value`), "");
  assert.equal(await page.evaluate(`document.querySelector('#ak-api-key').value`), "");
  await click("Thông tin nâng cao", "summary");
  await input("#ak-provider", "Cloudflare");
  await input("#ak-key-name", "Synthetic discarded Storage draft");
  // Exercise the app navigation handler directly while the modal backdrop covers the sidebar.
  const navigateProjects = () => page.evaluate(`[...document.querySelectorAll('.nav-item')].find(el => el.textContent.trim() === 'Projects').click()`);
  const beforeNavigation = dialogs.count(); dialogs.respondNext(false);
  await navigateProjects(); await waitFor(() => dialogs.count() === beforeNavigation + 1, "navigation asks about dirty draft");
  assert.equal(await page.evaluate(`Boolean(document.querySelector('#ak-key-name'))`), true);
  await navigateProjects();
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.project-workspace')) && !document.querySelector('[role="dialog"]')`), "confirmed navigation discards draft");
  assert.equal(await page.evaluate(`document.querySelector('.project-workspace h1')?.textContent`), "Workspace B");
  console.log("Unified item HTTPS smoke: PASS (10 empty templates, five form sections, native validation, dirty close/Escape/navigation, exact multiline credential persistence, atomic projects/links, copy denial/retry, favorite, duplicate/delete, Project/Storage entry points).");
}
