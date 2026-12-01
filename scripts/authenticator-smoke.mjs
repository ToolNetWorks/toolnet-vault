import assert from "node:assert/strict";

/** The real UI, encryption and CAS against synthetic HTTPS database data only. */
export async function runAuthenticatorSmoke({ page, db, browserClick, browserInput, browserSelect, waitFor, inspect, networkPayloads }) {
  const click = (text, selector) => browserClick(page, text, selector);
  const input = (selector, value) => browserInput(page, selector, value);
  const select = (selector, value) => browserSelect(page, selector, value);
  const ready = (selector) => waitFor(() => page.evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`), `Authenticator control ${selector}`);
  const closed = () => waitFor(() => page.evaluate(`!document.querySelector('[role="dialog"]')`), "Authenticator sheet closed");
  const revision = (before) => waitFor(() => db.getRevision() === before + 1, "one encrypted Authenticator CAS revision");
  const source = inspect();
  const original = source.authenticators.find((item) => item.issuer === "Workspace added TOTP");
  assert.ok(original);
  await click("2FA", ".nav-item"); await ready(".auth-workspace");
  assert.equal(await page.evaluate(`document.querySelectorAll('.auth-search input').length`), 1);
  await input(".auth-search input", original.issuer);
  assert.equal(await page.evaluate(`document.querySelectorAll('.auth-account-row').length`), 1);
  await click("Tùy chọn", '.auth-account-row button[aria-haspopup="dialog"]');
  assert.equal(await page.evaluate(`Boolean(document.querySelector('.auth-action-group') && !document.querySelector('.auth-detail-sheet'))`), true);
  await click("Chỉnh sửa", ".auth-action-group button"); await ready("#secret");
  assert.equal(await page.evaluate(`document.querySelector('#secret').type`), "password");
  assert.equal(await page.evaluate(`document.querySelector('.auth-advanced').open`), false);
  await click("Thông tin nâng cao", ".auth-form summary");
  await select("#algorithm", "SHA-256"); await select("#digits", "8"); await input("#period", "60");
  let before = db.getRevision(); await click("Lưu", '.auth-form-header button[type="submit"]'); await closed(); await revision(before);
  const changed = inspect();
  const updated = changed.authenticators.find((item) => item.id === original.id);
  assert.deepEqual({ ...updated, algorithm: original.algorithm, digits: original.digits, period: original.period, updatedAt: original.updatedAt }, original, "Edit preserves every credential and unrelated metadata field");
  assert.equal(updated.algorithm, "SHA-256"); assert.equal(updated.digits, 8); assert.equal(updated.period, 60);
  assert.deepEqual(changed.memberships, source.memberships); assert.deepEqual(changed.relationships, source.relationships);
  assert.deepEqual(changed.serviceMemberships, source.serviceMemberships);
  assert.deepEqual(changed.authenticators.filter((item) => item.id !== original.id), source.authenticators.filter((item) => item.id !== original.id));
  await waitFor(() => page.evaluate(`/^[0-9]{4} [0-9]{4}$/.test(document.querySelector('.otp-code > span')?.textContent)`), "8 digit OTP after parameter edit");
  await page.evaluate(`(() => { const write = navigator.clipboard.writeText; window.__authClipboard = { write, count: 0, raw: false }; navigator.clipboard.writeText = async () => { throw new Error('synthetic denied'); }; })()`);
  await click("Sao chép mã OTP", ".otp-code");
  await waitFor(() => page.evaluate(`document.body.innerText.includes('Không thể truy cập bảng nhớ tạm.')`), "OTP clipboard denial");
  assert.equal(await page.evaluate(`document.body.innerText.includes('Đã sao chép')`), false);
  await page.evaluate(`navigator.clipboard.writeText = async (code) => { window.__authClipboard.count++; window.__authClipboard.raw = /^\\d{8}$/.test(code); }`);
  await click("Sao chép mã OTP", ".otp-code");
  await waitFor(() => page.evaluate(`document.body.innerText.includes('Đã sao chép')`), "OTP clipboard success");
  assert.equal(await page.evaluate(`window.__authClipboard.raw && window.__authClipboard.count >= 1`), true, "Clipboard receives only raw digits");
  await page.evaluate(`navigator.clipboard.writeText = window.__authClipboard.write; delete window.__authClipboard`);
  await input(".auth-search input", "JBSWY3DPEHPK3PXP");
  assert.equal(await page.evaluate(`document.querySelectorAll('.auth-account-row').length`), 0);
  await input(".auth-search input", "");
  await click("Dự án", ".auth-chips button"); await click("Workspace B", '.auth-filter-options [role="radio"]');
  const project = source.projects.find((entry) => entry.name === "Workspace B");
  await click("Thêm mã xác thực", '.auth-heading button[aria-label="Thêm mã xác thực"]');
  await click("Nhập khóa thiết lập", ".auth-choice-row"); await ready("#issuer");
  assert.equal(await page.evaluate(`document.querySelectorAll('.auth-project-selection input:checked').length`), 1);
  const newSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  await input("#issuer", "Synthetic Authenticator Regression"); await input("#account", "synthetic@example.test"); await input("#secret", newSecret);
  before = db.getRevision(); await click("Lưu", '.auth-form-header button[type="submit"]'); await closed(); await revision(before);
  const created = inspect(); const added = created.authenticators.find((item) => item.issuer === "Synthetic Authenticator Regression");
  assert.ok(created.memberships.some((link) => link.itemId === added.id && link.projectId === project.id));
  await click("Tất cả", ".auth-chips button");
  await click("Thêm mã xác thực", '.auth-heading button[aria-label="Thêm mã xác thực"]');
  await click("Nhập từ ứng dụng khác", ".auth-choice-row"); await click("URI hoặc Base32", ".auth-choice-row");
  const uri = (issuer, secret) => `otpauth://totp/${issuer}:synthetic%40example.test?issuer=${issuer}&secret=${secret}`;
  await input("#import-uri", [uri("Synthetic Authenticator Regression", newSecret), uri("Synthetic Authenticator Regression", "GEZDGNBVGY3TQOJQ"), uri("Synthetic Import Select A", "MFRGGZDFMZTWQ2LK"), uri("Synthetic Import Select B", "ONSWG4TFOQ======")].join("\n"));
  before = db.getRevision(); await click("Xem trước", ".auth-import-text button"); await ready(".auth-import-preview-row");
  assert.equal(db.getRevision(), before, "Preview does not save");
  assert.equal(await page.evaluate(`document.querySelectorAll('.auth-import-preview-row').length`), 4);
  assert.equal(await page.evaluate(`document.querySelectorAll('.auth-import-preview-row input:disabled').length`), 2);
  assert.equal(await page.evaluate(`document.body.innerText.includes('Xung đột khóa hoặc thông số')`), true);
  await page.evaluate(`[...document.querySelectorAll('.auth-import-preview-row input:not(:disabled)')].at(-1).click()`);
  await click("Lưu 1 tài khoản", ".auth-import-save button"); await closed(); await revision(before);
  const imported = inspect(); assert.equal(imported.itemCount, created.itemCount + 1);
  assert.ok(imported.authenticators.some((item) => item.issuer === "Synthetic Import Select A"));
  assert.equal(imported.authenticators.some((item) => item.issuer === "Synthetic Import Select B"), false);
  assert.deepEqual(imported.authenticators.find((item) => item.id === added.id), added, "Conflicts cannot overwrite credentials");
  for (const secret of [newSecret, "MFRGGZDFMZTWQ2LK", "ONSWG4TFOQ======"]) {
    assert.equal(db.getVault().includes(secret), false); assert.equal(networkPayloads.some((body) => body.includes(secret)), false);
  }
  // A service-group filter supplies both the group and its project context to the form.
  const group = source.serviceGroups[0]; assert.ok(group);
  await click("Bộ lọc tài khoản", 'button[aria-label="Bộ lọc tài khoản"]');
  await click(group.name, '.auth-filter-options [role="radio"]'); await click("Xong", ".auth-filter-footer button");
  await click("Thêm mã xác thực", '.auth-heading button[aria-label="Thêm mã xác thực"]');
  await click("Nhập khóa thiết lập", ".auth-choice-row"); await ready("#issuer");
  assert.equal(await page.evaluate(`document.querySelectorAll('.auth-project-selection input:checked').length`), group.projectIds.length);
  await input("#issuer", "Synthetic Group Context"); await input("#account", "group@example.test"); await input("#secret", "JBSWY3DPEHPK3PXP");
  before = db.getRevision(); await click("Lưu", '.auth-form-header button[type="submit"]'); await closed(); await revision(before);
  const grouped = inspect(); const inGroup = grouped.authenticators.find((item) => item.issuer === "Synthetic Group Context");
  assert.ok(grouped.serviceMemberships.some((link) => link.itemId === inGroup.id && link.groupId === group.id));
  for (const projectId of group.projectIds) assert.ok(grouped.memberships.some((link) => link.itemId === inGroup.id && link.projectId === projectId));
  await click("Tất cả", ".auth-chips button");
  // Remove only accounts created by this regression and restore calling context.
  for (const issuer of ["Synthetic Group Context", "Synthetic Import Select A", "Synthetic Authenticator Regression"]) {
    await input(".auth-search input", issuer); await click("Tùy chọn", '.auth-account-row button[aria-haspopup="dialog"]');
    before = db.getRevision(); await click("Xóa tài khoản", ".auth-danger-group button"); await closed(); await revision(before);
  }
  await click("Projects", ".nav-item"); await ready(".project-workspace");
  assert.equal(await page.evaluate(`document.querySelector('.project-workspace h1').innerText`), "Workspace B");
  console.log("Authenticator HTTPS smoke: PASS (masked edit, exact credential/metadata/membership/link preservation, SHA-256/8 digits/60s, raw copy and denial, project/group context, selected import, duplicate/conflict protection, encrypted CAS and cleanup).");
}
