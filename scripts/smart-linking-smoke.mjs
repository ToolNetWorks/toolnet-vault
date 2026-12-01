import assert from "node:assert/strict";

/** All data and activation live only in the disposable HTTPS smoke environment. */
export async function runSmartLinkingSmoke({ page, db, browserClick, browserInput, browserSelect, waitFor, inspect, networkPayloads }) {
  const input = (selector, value) => browserInput(page, selector, value);
  const select = (selector, value) => browserSelect(page, selector, value);
  const revision = (before, label) => waitFor(() => db.getRevision() === before + 1, label);
  async function topClick(text, selector = "button") {
    if (selector.includes("item-action-options") || selector.includes("danger-button")) await page.evaluate(`(() => { if (!document.querySelector('.credential-action-sheet')) [...document.querySelectorAll('.credential-detail-navigation button[aria-label="Thao tác mục"]')].at(-1)?.click(); })()`);
    if (text === "Đóng chi tiết") return browserClick(page, text, selector);
    await waitFor(() => page.evaluate(`(() => { const panel = [...document.querySelectorAll('[role="dialog"]')].at(-1); return panel && [...panel.querySelectorAll(${JSON.stringify(selector)})].some(el => !el.disabled && (el.textContent.trim().includes(${JSON.stringify(text)}) || el.getAttribute('aria-label')?.includes(${JSON.stringify(text)}))); })()`), `top detail control ${text}`);
    await page.evaluate(`document.querySelectorAll('[data-smart-top]').forEach(el => el.removeAttribute('data-smart-top')); [...document.querySelectorAll('[role="dialog"]')].at(-1)?.setAttribute('data-smart-top', '')`);
    await browserClick(page, text, `[data-smart-top] ${selector}`);
  }
  const close = () => topClick("Đóng chi tiết", 'button[aria-label="Đóng chi tiết"]');
  const topBody = (text) => page.evaluate(`[...document.querySelectorAll('[role="dialog"]')].at(-1)?.innerText.includes(${JSON.stringify(text)})`);
  async function groupAction(name, action) {
    const current = await page.evaluate(`document.querySelector('.service-group-detail-heading strong')?.innerText ?? null`);
    if (current && current !== name) await topClick("Quay lại nhóm dịch vụ", 'button[aria-label="Quay lại nhóm dịch vụ"]');
    const isOpen = await page.evaluate(`document.querySelector('.service-group-detail-heading strong')?.innerText === ${JSON.stringify(name)}`);
    if (!isOpen) {
      assert.equal(await page.evaluate(`(() => { const row = [...document.querySelectorAll('.service-group-row')].find(el => el.querySelector('strong')?.innerText === ${JSON.stringify(name)}); if (!row) return false; row.click(); return true; })()`), true);
      await waitFor(() => page.evaluate(`document.querySelector('.service-group-detail-heading strong')?.innerText === ${JSON.stringify(name)}`), "group detail opened");
    }
    if (action === "Quản lý mục") {
      await topClick("Liên kết dữ liệu", ".service-group-detail-actions button");
      await waitFor(() => page.evaluate(`Boolean(document.querySelector('.project-link-sheet'))`), "service group item picker opened");
    } else {
      await topClick("Tùy chọn nhóm dịch vụ", 'button[aria-label="Tùy chọn nhóm dịch vụ"]');
      if (action === "Sửa nhóm") {
        await topClick("Đổi tên hoặc sửa nhóm");
        await waitFor(() => page.evaluate(`document.querySelector('input[aria-label="Tên nhóm dịch vụ"]')?.value === ${JSON.stringify(name)}`), "group editor rendered");
      }
    }
  }
  const initial = inspect();
  const source = initial.items.find((item) => item.title === "Workspace shared account");
  const a = initial.projects.find((project) => project.name === "Workspace A");
  const b = initial.projects.find((project) => project.name === "Workspace B");
  await browserClick(page, "Nhóm dịch vụ", ".project-group-manage");
  for (const name of ["Production DB", "Staging DB"]) {
    await topClick("Tạo nhóm dịch vụ");
    await input('input[aria-label="Tên nhóm dịch vụ"]', name);
    await topClick("Neon", ".service-provider-choice");
    const before = db.getRevision(); await topClick("Lưu nhóm", 'button[type="submit"]');
    await revision(before, `create independent service group ${name}`);
    await waitFor(() => page.evaluate(`!document.querySelector('input[aria-label="Tên nhóm dịch vụ"]')`), "group form saved");
  }
  assert.equal(inspect().serviceGroups.filter((group) => group.provider === "Neon").length, 2);
  assert.equal(new Set(inspect().serviceGroups.map((group) => group.id)).size, 2);
  await groupAction("Production DB", "Quản lý mục");
  await input('input[aria-label="Tìm mục trong toàn Vault"]', source.title);
  await page.evaluate(`document.querySelector('.project-link-row input').click()`);
  let before = db.getRevision(); await topClick("Xác nhận", ".project-link-confirm button"); await revision(before, "assign original credential to service group");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.service-group-detail-heading'))`), "group detail restored after linking");
  await page.evaluate(`window.__groupCopy = navigator.clipboard.writeText; navigator.clipboard.writeText = async (value) => { window.__groupCopied = value; }`);
  await topClick("Sao chép mật khẩu", 'button[aria-label="Sao chép mật khẩu"]');
  assert.equal(await page.evaluate(`window.__groupCopied`), "Updated-synthetic-shared-credential!", "Group quick copy preserves exact original credential");
  await page.evaluate(`navigator.clipboard.writeText = window.__groupCopy; delete window.__groupCopy; delete window.__groupCopied`);
  await topClick("Thêm dữ liệu", ".service-group-detail-actions button");
  await topClick("Tài khoản & mật khẩu", ".project-type-picker button");
  assert.equal(await page.evaluate(`document.querySelector('#pw-service').value`), "Neon");
  await input("#pw-title", "Synthetic group-created credential");
  await input("#pw-password", "Synthetic-group-created-password!");
  before = db.getRevision(); await topClick("Lưu mật khẩu", 'button[type="submit"]'); await revision(before, "group item and memberships save in one encrypted revision");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.service-group-detail-heading'))`), "group detail restored after creating item");
  const groupCreated = inspect().items.find((item) => item.title === "Synthetic group-created credential");
  const productionGroup = inspect().serviceGroups.find((group) => group.name === "Production DB");
  assert.ok(groupCreated && inspect().serviceMemberships.some((link) => link.itemId === groupCreated.id && link.groupId === productionGroup.id));
  assert.equal(inspect().itemCount, initial.itemCount + 1);
  await topClick("Synthetic group-created credential", ".service-group-item");
  before = db.getRevision(); await topClick("Xóa vĩnh viễn", ".item-action-options button"); await revision(before, "explicit group-created item deletion cleans memberships");
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.service-group-detail-heading'))`), "group detail restored after item deletion");
  assert.equal(inspect().itemCount, initial.itemCount);
  await groupAction("Production DB", "Sửa nhóm");
  assert.equal(await page.evaluate(`(() => { const advanced = document.querySelector('.service-group-advanced'); advanced.open = true; const label = [...advanced.querySelectorAll('fieldset label')].find(el => el.textContent.trim() === 'Workspace A'); if (!label) return false; label.querySelector('input').click(); return true; })()`), true, "Advanced group-sharing projects are available");
  before = db.getRevision(); await topClick("Lưu nhóm", 'button[type="submit"]'); await revision(before, "share group across projects atomically");
  await waitFor(() => page.evaluate(`!document.querySelector('input[aria-label="Tên nhóm dịch vụ"]')`), "shared group form saved");
  await groupAction("Staging DB", "Quản lý mục");
  await input('input[aria-label="Tìm mục trong toàn Vault"]', "Workspace added API");
  await page.evaluate(`document.querySelector('.project-link-row input').click()`);
  before = db.getRevision(); await topClick("Xác nhận", ".project-link-confirm button"); await revision(before, "assign separate provider account");
  await close();
  await browserClick(page, "Theo dịch vụ", ".project-view-segment button");
  assert.equal(await page.evaluate(`[...document.querySelectorAll('.project-item-group > summary')].filter(el => el.innerText.includes('Neon')).length`), 2, "Same provider remains two distinct groups");
  assert.equal(inspect().relationships.length, initial.relationships.length, "Group suggestions never create item relationships automatically");
  await browserClick(page, "Theo loại dữ liệu", ".project-view-segment button");
  await browserClick(page, source.title, ".project-item-open");
  assert.equal(await topBody("Projects liên quan"), true);
  assert.equal(await topBody("Production DB"), true);
  await topClick("Thêm liên kết");
  await select('select[aria-label="Lọc Project liên kết"]', b.id);
  await select('select[aria-label="Lọc nhà cung cấp"]', "GitHub");
  await select('select[aria-label="Lọc loại liên kết"]', "api_key");
  await input('input[aria-label="Tìm dữ liệu liên kết"]', "Synthetic-project-api-key!");
  assert.equal(await page.evaluate(`document.querySelectorAll('.link-picker .linked-item-row').length`), 0);
  await input('input[aria-label="Tìm dữ liệu liên kết"]', "Workspace added API");
  before = db.getRevision(); await topClick("Liên kết", ".link-picker .linked-item-row button"); await revision(before, "confirm cross-module relationship");
   await topClick("Workspace added API", ".credential-linked-list .credential-link-open");
  await waitFor(() => topBody(source.title), "API detail links back to source");
  assert.equal(await page.evaluate(`Boolean(document.querySelector('[inert] .project-workspace'))`), true, "Source workspace cannot receive focus behind linked details");
  await page.command("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  await page.command("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
  assert.equal(await page.evaluate(`[...document.querySelectorAll('[role="dialog"]')].at(-1).contains(document.activeElement)`), true, "Keyboard stays in the active linked detail");
   await topClick(source.title, ".credential-linked-list .credential-link-open");
  await waitFor(() => topBody("Workspace added API"), "two-way navigation returns to password");
  await close(); await close();
   before = db.getRevision(); await topClick("Gỡ liên kết", ".credential-linked-list button[aria-label^='Gỡ liên kết']"); await revision(before, "unlink without deletion");
  assert.equal(inspect().itemCount, initial.itemCount);

  await topClick("Tạo dữ liệu liên quan");
  await topClick("Thêm API Keys & Tokens", ".project-type-picker button");
  assert.equal(await page.evaluate(`document.querySelector('#ak-provider').value`), "Neon", "Provider prefills from explicitly selected service group");
  assert.equal(await page.evaluate(`document.querySelector('#ak-api-key').value`), "", "Never prefill secrets");
  assert.equal(await topBody("Workspace B"), true);
  await input("#ak-title", "Synthetic related API"); await input("#ak-key-name", "Related API"); await input("#ak-api-key", "synthetic-related-secret-11-3");
  before = db.getRevision(); await topClick("Lưu API Key", 'button[type="submit"]'); await revision(before, "related item and graph save in one revision");
  await waitFor(() => topBody("Synthetic related API"), "save returns to source detail");
  const relatedData = inspect(); const related = relatedData.items.find((item) => item.title === "Synthetic related API");
  assert.ok(related);
  assert.equal(relatedData.memberships.filter((link) => link.itemId === related.id).length, 2);
  assert.ok(relatedData.relationships.some((link) => link.sourceId === related.id && link.targetId === source.id));
  assert.ok(relatedData.serviceMemberships.some((link) => link.itemId === related.id));
   await topClick("Synthetic related API", ".credential-linked-list .credential-link-open");
  before = db.getRevision(); await topClick("Xóa", ".danger-button"); await revision(before, "explicit permanent deletion cleans related edges");
  await waitFor(() => topBody("Chia sẻ / Di chuyển"), "delete returns to source");
  assert.equal(inspect().relationships.some((link) => link.sourceId === related.id || link.targetId === related.id), false);
  assert.equal(inspect().serviceMemberships.some((link) => link.itemId === related.id), false);
  assert.equal(inspect().itemCount, initial.itemCount);

  await topClick("Chia sẻ / Di chuyển");
  await select('select[aria-label="Project nguồn"]', b.id); await select('select[aria-label="Project đích"]', a.id);
  before = db.getRevision(); await topClick("Di chuyển", ".link-picker > button"); await revision(before, "atomic move removes only selected source membership");
  assert.deepEqual(inspect().memberships.filter((link) => link.itemId === source.id).map((link) => link.projectId), [a.id]);
  await select('select[aria-label="Project đích"]', b.id);
  before = db.getRevision(); await topClick("Thêm liên kết Project"); await revision(before, "share original back across projects");
  assert.equal(inspect().memberships.filter((link) => link.itemId === source.id).length, 2);
  before = db.getRevision(); await topClick("Gỡ khỏi Workspace B"); await revision(before, "remove project link keeps credential");
  assert.ok(inspect().items.some((item) => item.id === source.id));
  before = db.getRevision(); await topClick("Thêm liên kết Project"); await revision(before, "restore explicit project share");
  await close();
  await browserClick(page, "Nhóm dịch vụ", ".project-group-manage");
  await groupAction("Staging DB", "Xóa nhóm");
  await page.evaluate(`window.__smokeConfirm = window.confirm; window.confirm = () => true`);
  before = db.getRevision(); await topClick("Xóa nhóm", ".service-group-management .danger-button"); await revision(before, "delete service group without credentials");
  await page.evaluate(`window.confirm = window.__smokeConfirm; delete window.__smokeConfirm`);
  assert.equal(inspect().itemCount, initial.itemCount); assert.equal(inspect().serviceGroups.length, 1);
  await close();
  await browserClick(page, source.title, ".project-item-open");
   await topClick("Workspace A", ".credential-project-list button");
  await waitFor(() => page.evaluate(`document.querySelector('.project-workspace h1')?.innerText === 'Workspace A' && !document.querySelector('[role="dialog"]')`), "related Project navigation closes source details");
  assert.equal(await page.evaluate(`Boolean(document.querySelector('#master-password'))`), false);
  await browserClick(page, "Quay lại", '.project-workspace button[aria-label="Quay lại"]');
  await waitFor(() => page.evaluate(`Boolean(document.querySelector('.project-card-open'))`), "return from related Project");
  await browserClick(page, "Workspace B", ".project-card-open");
  await waitFor(() => page.evaluate(`document.querySelector('.project-workspace h1')?.innerText === 'Workspace B'`), "restore calling Project context");
  for (const secret of ["Production DB", "Staging DB", "synthetic-related-secret-11-3"]) assert.equal(networkPayloads.some((payload) => payload.includes(secret)), false);
  console.log("Smart linking HTTPS smoke: PASS (separate provider accounts, shared groups, cross-module links, two-way navigation, related creation, transfer, unlink and deletion cleanup).");
}
