import assert from "node:assert/strict";
import { build } from "esbuild";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE ?? "/tmp/opencode/pw/node_modules/playwright/index.mjs").href);
const phase = process.argv[2] ?? "after";
const directory = `/tmp/opencode/task-11-7-5/${phase}`;
await mkdir(directory, { recursive: true });
if (!process.env.REUSE_BASELINE) await build({
  entryPoints: ["scripts/storage-ui-fixture.tsx"], bundle: true, outfile: `${directory}/fixture.js`, platform: "browser", jsx: "automatic", minify: true,
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_VAULT_V3_WRITE_ENABLED": '"true"', "process.env.NEXT_PUBLIC_VAULT_SMART_LINKING_ENABLED": '"true"' },
  plugins: [{ name: "synthetic-vault", setup(builder) { builder.onResolve({ filter: /core\/vault\/use-vault$/ }, () => ({ path: resolve("scripts/storage-fixture-vault.ts") })); } }],
});
const server = createServer(async (request, response) => {
  const asset = request.url?.split("?")[0];
  if (asset === "/fixture.js" || asset === "/fixture.css") {
    response.setHeader("content-type", asset.endsWith("css") ? "text/css" : "text/javascript");
    response.end(await readFile(`${directory}${asset}`));
    return;
  }
  response.end('<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="stylesheet" href="/fixture.css"></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>');
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];
let screenshots = 0;
const modules = [
  ["password", "Tài khoản & mật khẩu", "GitHub Personal"],
  ["api-key", "API Keys & Tokens", "Neon Production"],
  ["ssh", "VPS & SSH", "VPS Singapore"],
  ["environment", "Environment Variables", "backend_core/.env"],
  ["note", "Ghi chú bảo mật", "Deploy runbook"],
  ["recovery", "Recovery Codes", "GitHub Recovery"],
  ["custom", "Mục tùy chỉnh", "Database connection"],
];
async function shot(page, name, width, theme) {
  if (phase !== "before") {
    const overflow = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].filter((node) => node.getClientRects().length).some((node) => node.scrollWidth > node.clientWidth + 1));
    assert.equal(overflow, false, `${name}: dialog overflow`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: page overflow`);
  }
  await page.screenshot({ path: `${directory}/${name}-${width}-${theme}.png` });
  screenshots++;
}
async function close(page) {
  await page.locator('[role="dialog"]').last().getByRole("button", { name: /^(Đóng chi tiết|Hủy|Quay lại)$/ }).first().click();
  await page.locator('[role="dialog"]').waitFor({ state: "detached" });
}
try {
  for (const width of phase === "before" && !process.env.FULL_MATRIX ? [390] : [375, 390, 430, 768, 1440]) for (const theme of ["dark", "light"]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme, reducedMotion: "reduce" });
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("dialog", (dialog) => dialog.accept());
    await page.goto(base);
    await page.locator(".storage-category-row").first().waitFor();
    for (const [key, label, name] of phase === "states" ? [] : modules) {
      await page.getByRole("button", { name: "Thêm mục mới", exact: true }).click();
      await page.locator(".storage-add-row", { hasText: label }).click();
      await page.locator(".unified-item-form").waitFor();
      await shot(page, `${key}-create`, width, theme);
      await close(page);
      const search = page.locator('input[aria-label="Tìm trong Vault Storage"]');
      await search.fill(name);
      const row = page.locator(".storage-row").filter({ has: page.locator(".storage-row-title strong", { hasText: name }) }).first();
      await row.locator(".storage-row-open").click();
      await page.locator(".item-credentials").waitFor();
      await shot(page, `${key}-detail`, width, theme);
      if (phase === "after") await page.getByRole("button", { name: "Thao tác mục", exact: true }).click();
      else await page.locator(".item-action-menu > summary").click();
      await page.locator(".item-action-options").getByRole("button", { name: "Chỉnh sửa", exact: true }).click();
      await page.locator(".unified-item-form").waitFor();
      await shot(page, `${key}-edit`, width, theme);
      await close(page);
      await search.fill("");
    }
    if (phase === "states") {
      const openCreate = async (label) => {
        await page.getByRole("button", { name: "Thêm mục mới", exact: true }).click();
        await page.locator(".storage-add-row", { hasText: label }).click();
      };
      const openDetail = async (name) => {
        await page.locator('input[aria-label="Tìm trong Vault Storage"]').fill(name);
        await page.locator(".storage-row").filter({ has: page.locator(".storage-row-title strong", { hasText: name }) }).first().locator(".storage-row-open").click();
      };
      await openCreate("Tài khoản & mật khẩu");
      await page.getByRole("button", { name: "Lưu mật khẩu", exact: true }).click();
      assert.ok(await page.locator('[aria-invalid="true"]').count());
      await shot(page, "required-error", width, theme);
      await page.getByRole("button", { name: "Chọn dịch vụ", exact: true }).click();
      await shot(page, "provider-picker", width, theme);
      await page.getByRole("searchbox", { name: "Tìm dịch vụ" }).fill("My local provider");
      await shot(page, "custom-provider", width, theme);
      await page.getByRole("button", { name: /Dùng “My local provider”/ }).click();
      assert.equal(await page.locator("#pw-service").inputValue(), "My local provider");
      await page.locator(".credential-project-disclosure").first().locator("summary").click();
      await page.getByRole("checkbox", { name: "ToolNet API", exact: true }).check();
      await page.getByRole("checkbox", { name: "ToolNet Service Bot", exact: true }).check();
      await shot(page, "project-multiselect", width, theme);
      await page.locator(".credential-project-disclosure").nth(1).locator("summary").click();
      await page.getByRole("checkbox", { name: "GitHub Production", exact: true }).check();
      await shot(page, "service-group", width, theme);
      await page.locator(".item-form-section > summary").filter({ hasText: "Dữ liệu liên kết" }).click();
      await page.getByRole("searchbox", { name: "Tìm dữ liệu liên kết" }).fill("Recovery");
      await shot(page, "linked-picker", width, theme);
      await page.locator(".item-form-section > summary").filter({ hasText: "Thông tin nâng cao" }).click();
      await page.locator("#pw-notes").fill("Synthetic notes\n".repeat(20));
      await shot(page, "advanced-long", width, theme);
      page.removeAllListeners("dialog");
      let prompted = false;
      page.once("dialog", async (dialog) => { prompted = true; await dialog.dismiss(); });
      await page.locator(".credential-form-header").getByRole("button", { name: "Hủy", exact: true }).click();
      assert.equal(prompted, true);
      assert.equal(await page.locator("#pw-service").inputValue(), "My local provider");
      await shot(page, "dirty-retained", width, theme);
      page.on("dialog", (dialog) => dialog.accept());
      await page.setViewportSize({ width, height: 420 });
      await page.locator("#pw-password").focus();
      assert.ok(await page.locator(".credential-save").evaluate((node) => node.getBoundingClientRect().bottom <= innerHeight));
      await shot(page, "keyboard-viewport", width, theme);
      await page.setViewportSize({ width, height: 844 });
      await close(page);
      await openDetail("GitHub Personal");
      await shot(page, "shared-detail", width, theme);
      await page.getByRole("button", { name: "Sao chép Mật khẩu", exact: true }).click();
      await page.getByRole("status").filter({ hasText: "Đã sao chép Mật khẩu" }).waitFor();
      await shot(page, "copy-feedback", width, theme);
      await page.getByRole("button", { name: "Thao tác mục", exact: true }).click();
      await shot(page, "action-sheet", width, theme);
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(".credential-action-sheet").count(), 0);
      assert.equal(await page.locator(".credential-detail-sheet").count(), 1);
      await page.getByRole("button", { name: "Chỉnh sửa", exact: true }).click();
      await shot(page, "shared-edit", width, theme);
      await close(page);
      await openDetail("Enterprise Single Sign-On");
      await shot(page, "long-detail", width, theme);
      await close(page);
      await page.locator('input[aria-label="Tìm trong Vault Storage"]').fill("");
      await openCreate("Environment Variables");
      await page.getByRole("button", { name: "Raw", exact: true }).click();
      const exact = "# synthetic\r\nTOKEN='  example  '\r\nTOKEN=second\r\n";
      await page.locator("#env-raw-editor").fill(exact);
      await shot(page, "env-raw", width, theme);
      await page.getByRole("button", { name: "Áp dụng vào bản nháp", exact: true }).click();
      assert.equal(await page.locator(".env-variable-row").count(), 2);
      assert.equal(await page.locator(".env-variable-value input[type='password']").count(), 0);
      await shot(page, "env-variables", width, theme);
      await close(page);
      await openDetail("backend_core/.env");
      await page.locator("#env-new-key").fill("SYNTHETIC_PENDING");
      await page.locator("#env-new-value").fill("  exact draft  ");
      assert.equal(await page.getByRole("button", { name: "Raw Editor", exact: true }).isDisabled(), true);
      await page.getByRole("button", { name: "Hủy thay đổi", exact: true }).click();
      assert.equal(await page.locator("#env-new-key").inputValue(), "");
      assert.equal(await page.locator("#env-new-value").inputValue(), "");
      await page.getByRole("button", { name: "Raw Editor", exact: true }).click();
      let unchangedPrompt = false;
      page.removeAllListeners("dialog");
      page.on("dialog", (dialog) => { unchangedPrompt = true; return dialog.accept(); });
      await close(page);
      assert.equal(unchangedPrompt, false, "Opening Raw without edits must not mark the detail dirty");
      page.removeAllListeners("dialog");
      page.on("dialog", (dialog) => dialog.accept());
      await page.goto(`${base}/?fixture=rich&failSave=1`);
      await page.locator(".storage-category-row").first().waitFor();
      await openCreate("Tài khoản & mật khẩu");
      await page.locator("#pw-service").fill("Synthetic failed save");
      await page.locator("#pw-password").fill("  synthetic exact value  ");
      await page.getByRole("button", { name: "Lưu mật khẩu", exact: true }).click();
      await page.locator(".unified-item-form .form-error").waitFor();
      assert.equal(await page.locator("#pw-password").inputValue(), "  synthetic exact value  ");
      await shot(page, "failed-save-retained", width, theme);
    }
    await context.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(`${directory}/result.json`, JSON.stringify({ phase, screenshots, errors }, null, 2));
  console.log(JSON.stringify({ phase, screenshots, errors }));
} finally { await browser.close(); server.close(); }
