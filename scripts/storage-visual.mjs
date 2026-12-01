import assert from "node:assert/strict";
import { build } from "esbuild";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const phase = process.argv[2] ?? "after";
const directory = `/tmp/opencode/task-11-7-4/${phase}`;
await mkdir(directory, { recursive: true });
if (!process.argv.includes("--reuse-build")) await build({
  entryPoints: ["scripts/storage-ui-fixture.tsx"],
  bundle: true,
  outfile: `${directory}/fixture.js`,
  platform: "browser",
  jsx: "automatic",
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.NEXT_PUBLIC_VAULT_V3_WRITE_ENABLED": '"true"',
    "process.env.NEXT_PUBLIC_VAULT_SMART_LINKING_ENABLED": '"true"',
  },
  minify: true,
  plugins: [{ name: "synthetic-vault", setup(builder) {
    builder.onResolve({ filter: /core\/vault\/use-vault$/ }, () => ({ path: resolve("scripts/storage-fixture-vault.ts") }));
    if (phase === "before") builder.onLoad({ filter: /\/(storage-workspace|vault-workspace)\.tsx$/ }, ({ path }) => ({
      contents: execFileSync("git", ["show", `ab576f5df73f4050adecf85967a35f9ebab15a61:${path.slice(process.cwd().length + 1)}`], { encoding: "utf8" }),
      loader: "tsx", resolveDir: resolve(path, ".."),
    }));
  } }],
});
const server = createServer(async (req, res) => {
  const asset = req.url?.split("?")[0];
  if (asset === "/fixture.js" || asset === "/fixture.css") {
    res.setHeader("content-type", asset.endsWith("css") ? "text/css" : "text/javascript");
    res.end(await readFile(`${directory}${asset}`));
  } else {
    res.end('<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="/fixture.css"></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>');
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const failures = [];
const base = `http://127.0.0.1:${server.address().port}`;
let screenshots = 0;
const performance = [];

async function shot(page, state, width, theme) {
  if (phase !== "before") assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${state}/${width}/${theme}: horizontal overflow`);
  await page.screenshot({ path: `${directory}/${state}-${width}-${theme}.png` });
  screenshots++;
}

try {
  if (phase === "before") {
    for (const width of [390, 1440]) for (const theme of ["dark", "light"]) {
      const page = await browser.newPage({ viewport: { width, height: 844 }, colorScheme: theme });
      await page.goto(base);
      await page.locator(".vault-type-shortcuts").waitFor();
      await shot(page, "home", width, theme);
      await page.locator('button[aria-label="Mở Mật khẩu"]').click();
      await page.locator(".password-list").waitFor();
      await shot(page, "category-passwords", width, theme);
      await page.close();
    }
  } else {
  for (const width of [375, 390, 430, 768, 1440]) for (const theme of ["dark", "light"]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme, reducedMotion: "reduce" });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
    const page = await context.newPage();
    page.on("pageerror", (error) => failures.push(`${width}/${theme}: ${error.message}`));
    await page.goto(base);
    await page.locator(".storage-workspace").waitFor();
    await page.locator(".storage-category-row").first().waitFor();
    await shot(page, "home", width, theme);

    assert.equal(await page.locator(".topbar").isVisible(), false, "storage owns the only header");
    assert.equal(await page.locator(".storage-workspace h1").count(), 1);
    assert.equal(await page.locator(".storage-category-row").count(), 7);
    assert.equal(await page.locator('.storage-workspace input[aria-label="Tìm trong Vault Storage"]').count(), 1);
    assert.equal(await page.locator(".storage-quick-filters").evaluate((element) => element.scrollWidth <= element.clientWidth), true, "quick filters do not scroll horizontally");
    const rowMetrics = await page.locator(".storage-row-open").first().evaluate((element) => {
      const icon = element.querySelector(".service-monogram");
      const title = element.querySelector(".storage-row-title strong");
      const meta = element.querySelector(".storage-row-meta");
      const menu = element.parentElement?.querySelector(".storage-row-menu");
      return { icon: icon?.getBoundingClientRect().width, title: parseFloat(getComputedStyle(title).fontSize), meta: parseFloat(getComputedStyle(meta).fontSize), menu: menu?.getBoundingClientRect().width };
    });
    assert.ok(rowMetrics.icon >= 40 && rowMetrics.icon <= 44, "row icon is 40-44px");
    assert.ok(rowMetrics.title >= 15 && rowMetrics.title <= 16, "row title is 15-16px");
    assert.ok(rowMetrics.meta >= 12 && rowMetrics.meta <= 13, "row metadata is 12-13px");
    assert.equal(rowMetrics.menu, 44, "row menu target is 44px");
    assert.equal(await page.locator('.storage-row:has-text("GitHub Personal") .storage-shared').innerText(), "Chia sẻ · 3 projects");
    assert.equal(await page.locator('.storage-row:has-text("GitHub Personal") .storage-shared').getAttribute("title"), "Chia sẻ · 3 projects");

    {
      await page.locator('.storage-category-row[aria-label^="Mở Tài khoản & mật khẩu"]').click();
      await page.locator(".storage-view-heading").waitFor();
      assert.equal(await page.locator(".storage-workspace h1").count(), 1);
      assert.equal(await page.locator(".storage-row").count(), 3);
      await shot(page, "category-passwords", width, theme);
      await page.getByRole("button", { name: "Quay lại Vault Storage" }).click();
      await page.locator(".storage-category-row").first().waitFor();

      await page.locator('.storage-quick-filters button', { hasText: "Tất cả" }).click();
      await page.locator(".storage-view-heading").waitFor();
      assert.equal(await page.locator(".storage-row").count(), 12);
      await shot(page, "all-items", width, theme);
      await page.getByRole("button", { name: "Quay lại Vault Storage" }).click();
      await page.locator(".storage-category-row").first().waitFor();

      await page.locator('.storage-quick-filters button', { hasText: "Yêu thích" }).click();
      await page.locator(".storage-view-heading").waitFor();
      assert.equal(await page.locator(".storage-row").count(), 3);
      await shot(page, "favorites", width, theme);
      await page.locator(".storage-row-open").first().click();
      await page.locator(".pw-sheet").waitFor();
      await page.getByRole("button", { name: "Đóng chi tiết" }).last().click();
      await page.locator(".storage-view-heading").waitFor();
      await page.getByRole("button", { name: "Quay lại Vault Storage" }).click();
      await page.locator(".storage-category-row").first().waitFor();
      await page.locator('.storage-quick-filters button', { hasText: "Gần đây" }).click();
      await page.locator(".storage-view-heading").waitFor();
      assert.equal(await page.locator(".storage-row").count(), 1, "recent history contains the opened item exactly once");
      await shot(page, "recent", width, theme);
      await page.getByRole("button", { name: "Quay lại Vault Storage" }).click();
      await page.locator(".storage-category-row").first().waitFor();

      for (const [label, file] of [["API Keys & Tokens", "category-api-keys"], ["VPS & SSH", "category-ssh"], ["Environment Variables", "category-environment"], ["Ghi chú bảo mật", "category-notes"], ["Recovery Codes", "category-recovery"], ["Mục tùy chỉnh", "category-custom"]]) {
        await page.locator(`.storage-category-row[aria-label^="Mở ${label}"]`).click();
        await page.locator(".storage-view-heading").waitFor();
        await shot(page, file, width, theme);
        await page.getByRole("button", { name: "Quay lại Vault Storage" }).click();
        await page.locator(".storage-category-row").first().waitFor();
      }

      const search = page.locator('.storage-workspace input[aria-label="Tìm trong Vault Storage"]');
      await search.fill("GitHub");
      await page.locator(".storage-home-results").waitFor();
      assert.ok(await page.locator(".storage-row").count() >= 2);
      await shot(page, "search", width, theme);
      await search.fill("SYNTHETIC-FIXTURE-ONLY");
      await page.locator(".storage-empty").waitFor();
      assert.equal(await page.locator(".storage-row").count(), 0);
      await search.fill("");
      await page.locator(".storage-category-row").first().waitFor();

      await page.getByRole("button", { name: /^Bộ lọc/ }).click();
      await page.locator(".storage-filter-sheet").waitFor();
      await shot(page, "filters", width, theme);
      assert.equal(await page.getByRole("radio").count(), 6);
      await page.getByRole("checkbox", { name: "Chỉ mục yêu thích" }).click();
      await page.getByRole("button", { name: "Xong" }).click();
      await page.locator(".storage-filter-count").waitFor();
      assert.equal(await page.locator(".storage-row").count(), 3);
      await page.getByRole("button", { name: /^Bộ lọc/ }).click();
      await page.locator(".storage-filter-sheet").getByRole("button", { name: "Xóa bộ lọc" }).click();
      await page.getByRole("button", { name: "Xong" }).click();
      await page.locator(".storage-category-row").first().waitFor();

      await page.getByRole("button", { name: "Thêm mục mới" }).click();
      await page.locator(".storage-add-sheet").waitFor();
      assert.equal(await page.locator(".storage-add-row").count(), 8);
      assert.equal(await page.locator(".storage-add-sheet").evaluate((panel) => panel.contains(document.activeElement)), true);
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(".storage-add-sheet").evaluate((panel) => panel.contains(document.activeElement)), true, "sheet traps keyboard focus");
      await shot(page, "add-sheet", width, theme);
      await page.getByRole("button", { name: "Đóng chi tiết" }).click();
      await page.locator(".storage-add-sheet").waitFor({ state: "detached" });

      await page.locator('.storage-row:has-text("GitHub Personal") .storage-row-menu').click();
      await page.locator(".storage-action-sheet").waitFor();
      await shot(page, "action-menu", width, theme);
      assert.equal(await page.getByRole("button", { name: "Sao chép mật khẩu" }).count(), 1);
      await page.getByRole("button", { name: "Sao chép mật khẩu" }).click();
      await page.getByRole("status").filter({ hasText: "Đã sao chép" }).waitFor();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "SYNTHETIC-FIXTURE-ONLY");
      await page.getByRole("button", { name: "Project & nhóm dịch vụ" }).click();
      await page.locator(".storage-membership-sheet").waitFor();
      await shot(page, "membership", width, theme);
      await page.getByRole("button", { name: "Đóng chi tiết" }).click();
      await page.locator(".storage-membership-sheet").waitFor({ state: "detached" });

      await search.fill("GitHub");
      await page.locator(".storage-row").first().waitFor();
      await page.locator(".storage-row-open").first().click();
      await page.locator(".pw-sheet").waitFor();
      await page.getByRole("button", { name: "Đóng chi tiết" }).last().click();
      await page.locator(".storage-home-results").waitFor();
      assert.equal(await page.locator('.storage-workspace input[aria-label="Tìm trong Vault Storage"]').inputValue(), "GitHub");
      await page.locator('.storage-workspace input[aria-label="Tìm trong Vault Storage"]').fill("");
      await page.locator(".storage-category-row").first().waitFor();

      if (width === 390) {
        await page.evaluate(() => window.scrollTo(0, 420));
        const top = await page.locator(".storage-heading").evaluate((element) => element.getBoundingClientRect().top);
        assert.ok(top >= 0 && top < 16, "sticky storage header remains at the top");
        await page.evaluate(() => window.scrollTo(0, 0));
      }
    }
    await page.close();
    await context.close();
  }

  for (const count of [10, 50, 100, 500, 1000]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: "reduce" });
    const page = await context.newPage();
    page.on("pageerror", (error) => failures.push(`perf-${count}: ${error.message}`));
    const started = Date.now();
    await page.goto(`${base}/?fixture=perf&count=${count}`);
    await page.locator(".storage-category-row").first().waitFor();
    await page.locator('.storage-quick-filters button', { hasText: "Tất cả" }).click();
    await page.waitForFunction((size) => document.querySelectorAll(".storage-row").length === size, count);
    const counts = await page.evaluate(() => ({ rows: document.querySelectorAll(".storage-row").length, scrollWidth: document.documentElement.scrollWidth, width: innerWidth }));
    assert.equal(counts.rows, count);
    assert.ok(counts.scrollWidth <= counts.width, `perf-${count}: overflow`);
    const readyMs = Date.now() - started;
    const search = page.locator('.storage-workspace input[type="search"]');
    let stage = Date.now();
    await search.fill(`fixture-${Math.floor((count - 1) / 7) * 7}@example.test`);
    await page.waitForFunction(() => document.querySelectorAll(".storage-row").length === 1);
    const searchMs = Date.now() - stage;
    await search.fill("");
    await page.waitForFunction((size) => document.querySelectorAll(".storage-row").length === size, count);
    stage = Date.now();
    await page.getByRole("button", { name: /^Bộ lọc/ }).click();
    await page.getByRole("checkbox", { name: "Chỉ mục yêu thích" }).click();
    await page.getByRole("button", { name: "Xong" }).click();
    await page.waitForFunction((size) => document.querySelectorAll(".storage-row").length === Math.ceil(size / 11), count);
    const filterMs = Date.now() - stage;
    await page.getByRole("button", { name: /^Bộ lọc/ }).click();
    await page.locator(".storage-filter-sheet").getByRole("button", { name: "Xóa bộ lọc" }).click();
    stage = Date.now();
    await page.getByRole("radio", { name: "Tên Z–A" }).click();
    await page.getByRole("button", { name: "Xong" }).click();
    await page.waitForFunction((size) => document.querySelectorAll(".storage-row").length === size, count);
    const sortMs = Date.now() - stage;
    performance.push({ count, readyMs, searchMs, filterMs, sortMs });
    if (count === 1000) await shot(page, "performance-1000", 390, "dark");
    await page.close();
    await context.close();
  }

  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: "reduce" });
    const page = await context.newPage();
    page.on("pageerror", (error) => failures.push(`empty: ${error.message}`));
    await page.goto(`${base}/?fixture=empty`);
    await page.locator(".storage-empty").waitFor();
    assert.match(await page.locator(".storage-empty h2").innerText(), /Vault chưa có dữ liệu/);
    await shot(page, "empty", 390, "dark");
    await page.close();
    await context.close();
  }

  // Mutations use the real Controller, isolated in a fresh synthetic session.
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
    const page = await context.newPage();
    page.on("pageerror", (error) => failures.push(`functional: ${error.message}`));
    page.on("dialog", (dialog) => dialog.accept());
    await page.goto(base);
    await page.locator(".storage-category-row").first().waitFor();
    const close = async () => { await page.getByRole("button", { name: "Đóng chi tiết" }).last().click(); await page.locator('[role="dialog"]').waitFor({ state: "detached" }); };
    const menu = async (name) => { await page.locator('.storage-row').filter({ has: page.locator('.storage-row-title strong', { hasText: name }) }).first().locator('.storage-row-menu').click(); await page.locator('.storage-action-sheet').waitFor(); };
    for (const [label, selector] of [["Tài khoản & mật khẩu", "#pw-title"], ["API Keys & Tokens", "#ak-title"], ["VPS & SSH", "#ssh-title"], ["Environment Variables", "#env-title"], ["Ghi chú bảo mật", "#note-title"], ["Recovery Codes", "#recovery-title"], ["Mục tùy chỉnh", "#custom-title"]]) {
      await page.getByRole("button", { name: "Thêm mục mới", exact: true }).click();
      await page.locator('.storage-add-row', { hasText: label }).click();
      await page.locator(selector).waitFor({ state: 'attached' });
      await close();
      assert.equal(await page.locator('.storage-workspace h1').innerText(), "Vault Storage");
    }
    await page.getByRole("button", { name: "Thêm mục mới", exact: true }).click();
    await page.locator('.storage-add-row', { hasText: "2FA Authenticator" }).click();
    await page.locator('.auth-add-sheet').waitFor();
    await page.getByRole('button', { name: 'Đóng chi tiết' }).last().click();
    await page.locator('.auth-add-sheet').waitFor({ state: 'detached' });
    await page.locator('.mobile-navigation').getByRole('button', { name: 'Vault', exact: true }).click();
    await page.locator('.storage-category-row').first().waitFor();

    await menu('GitHub Personal');
    await page.getByRole('button', { name: 'Bỏ yêu thích', exact: true }).click();
    await page.locator('.storage-action-sheet').waitFor({ state: 'detached' });
    await page.locator('.storage-quick-filters button', { hasText: 'Tất cả' }).click();
    assert.equal(await page.locator('.storage-row').count(), 12, 'unfavorite preserves the credential');
    assert.equal(await page.locator('.storage-row:has-text("GitHub Personal") .storage-shared').count(), 1, 'unfavorite preserves memberships');
    await menu('GitHub Personal');
    await page.getByRole('button', { name: 'Project & nhóm dịch vụ', exact: true }).click();
    await page.getByRole('button', { name: 'Gỡ khỏi nhóm', exact: true }).click();
    await page.locator('.storage-membership-group').waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 3, 'removing a service group keeps projects');
    await page.getByRole('checkbox', { name: 'Gỡ GitHub Personal khỏi ToolNet Vault' }).click();
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 2);
    await page.getByRole('checkbox', { name: 'Thêm GitHub Personal vào ToolNet Vault' }).click();
    assert.equal(await page.getByRole('checkbox', { checked: true }).count(), 3);
    await close();
    assert.equal(await page.locator('.storage-row').count(), 12, 'membership operations never duplicate rows');

    await menu('GitHub Personal');
    await page.getByRole('button', { name: 'Nhân bản', exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('.storage-row').length === 13);
    await menu('GitHub Personal (bản sao)');
    await page.getByRole('button', { name: 'Xóa vĩnh viễn', exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('.storage-row').length === 12);
    await menu('GitHub Personal');
    await page.getByRole('button', { name: 'Liên kết dữ liệu', exact: true }).click();
    await page.locator('.linked-items-panel').waitFor();
    await close();

    await page.getByRole('button', { name: 'Quay lại Vault Storage' }).click();
    await page.getByRole('button', { name: /^Bộ lọc/ }).click();
    await page.getByLabel('Lọc Project', { exact: true }).selectOption('project-api');
    await page.getByRole('button', { name: 'Xong' }).click();
    await page.getByRole('button', { name: 'Thêm mục mới', exact: true }).click();
    await page.locator('.storage-add-row', { hasText: 'Tài khoản & mật khẩu' }).click();
    await page.getByText('Thông tin nâng cao', { exact: true }).click();
    await page.getByText('Thông tin xác thực', { exact: true }).click();
    await page.locator('#pw-title').fill('Storage project context');
    await page.locator('#pw-password').fill('SYNTHETIC-CREATED-FROM-STORAGE');
    await page.getByRole('button', { name: 'Lưu mật khẩu', exact: true }).click();
    await page.locator('[role="dialog"]').waitFor({ state: 'detached' });
    await page.locator('.storage-row-title strong', { hasText: 'Storage project context' }).waitFor();
    assert.equal(await page.locator('.storage-workspace h1').innerText(), 'Vault Storage', 'save returns to the originating list');
    assert.match(await page.locator('.storage-row:has-text("Storage project context") .storage-row-meta').innerText(), /ToolNet API/);
    assert.equal(await page.locator('body').innerText().then((text) => text.includes('SYNTHETIC-CREATED-FROM-STORAGE')), false);

    await page.locator('.storage-workspace input[type="search"]').fill('GitHub');
    await menu('GitHub Personal');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.locator('[role="dialog"]').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.storage-workspace input[type="search"]').inputValue(), '', 'background clears search');
    assert.equal(await page.locator('.storage-filter-count').count(), 0, 'background clears filters');
    assert.equal(await page.locator('.storage-quick-filters button', { hasText: 'Gần đây' }).count(), 0, 'background clears session history');
    await context.close();
  }
  }

  assert.deepEqual(failures, []);
  await writeFile(`${directory}/result.json`, JSON.stringify({ phase, screenshots, performance, failures }, null, 2));
  console.log(`Storage visual QA PASS: ${screenshots} screenshots in ${directory}`);
} finally {
  await browser.close();
  await new Promise((done) => server.close(done));
}
