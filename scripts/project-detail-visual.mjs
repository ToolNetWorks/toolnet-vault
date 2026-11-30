import assert from "node:assert/strict";
import { build } from "esbuild";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const directory = "/tmp/opencode/task-11-7-2";
await mkdir(directory, { recursive: true });
await build({ entryPoints: ["scripts/project-detail-ui-fixture.tsx"], bundle: true, outfile: `${directory}/fixture.js`, platform: "browser", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, minify: true });
const server = createServer(async (req, res) => {
  const asset = req.url?.split("?")[0];
  if (asset === "/fixture.js" || asset === "/fixture.css") { res.setHeader("content-type", asset.endsWith("css") ? "text/css" : "text/javascript"); res.end(await readFile(`${directory}${asset}`)); }
  else res.end('<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="/fixture.css"></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>');
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const failures = [];
const base = `http://127.0.0.1:${server.address().port}`;
try {
  for (const width of [375, 390, 430, 768, 1440]) for (const theme of ["dark", "light"]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
    page.on("pageerror", (error) => failures.push(`${width}/${theme}: ${error.message}`));
    await page.goto(`${base}/?detail=project-main`);
    await page.locator(".project-workspace").waitFor();
    await assertLayout(page, `project-detail ${width} ${theme}`);
    await page.screenshot({ path: `${directory}/project-detail-${width}-${theme}.png` });
    assert.equal(await page.locator(".project-workspace input[aria-label='Tìm trong Project']").count(), 1);
    assert.equal(await page.locator(".project-workspace h1").first().innerText(), "ToolNet Service Bot");
    assert.ok(await page.locator(".project-item-open > .service-monogram").evaluateAll((icons) => icons.every((icon) => icon.getBoundingClientRect().width <= 38)), "Item provider icons keep their compact width");
    await page.close();
  }

  for (const theme of ["dark", "light"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: theme, reducedMotion: "reduce" });
    page.on("pageerror", (error) => failures.push(`390/${theme}: ${error.message}`));
    const save = async (name) => { await assertLayout(page, `${name} 390 ${theme}`); await page.screenshot({ path: `${directory}/${name}-390-${theme}.png` }); };
    const close = () => page.getByRole("button", { name: "Đóng chi tiết" }).last().click();
    await page.goto(`${base}/?detail=project-main`);
    await page.getByRole("button", { name: "Nhóm dịch vụ", exact: false }).click();
    assert.ok(await page.locator(".service-group-row > .service-monogram").evaluateAll((icons) => icons.every((icon) => icon.getBoundingClientRect().width <= 40)), "Group provider icons keep their compact width");
    await save("service-groups");
    await page.locator("[role='dialog'] .service-group-row").filter({ hasText: "Neon Production" }).click();
    await save("service-group-detail");
    await close();
    await page.getByRole("button", { name: "Nhóm dịch vụ", exact: false }).click();
    await page.getByRole("button", { name: "Tạo nhóm dịch vụ" }).click();
    await save("create-service-group");
    await page.locator("input[aria-label='Tên nhóm dịch vụ']").focus();
    await page.setViewportSize({ width: 390, height: 500 });
    const saveBounds = await page.getByRole("button", { name: "Lưu nhóm" }).boundingBox();
    assert.ok(saveBounds && saveBounds.y >= 0 && saveBounds.y + saveBounds.height <= 500, "Group save action remains visible with simulated keyboard viewport");
    await save("create-service-group-keyboard");
    await page.setViewportSize({ width: 390, height: 844 });
    await close();
    await page.getByRole("button", { name: "Thêm mới" }).click();
    await save("add-item-sheet");
    await close();
    await page.getByRole("button", { name: "Liên kết dữ liệu", exact: true }).click();
    await save("link-existing-items");
    await close();
    await page.locator(".project-item-row").filter({ hasText: "GitHub Account" }).locator(".project-shared").click();
    await save("shared-credentials");
    await close();
    await page.locator(".project-item-row").filter({ hasText: "GitHub Account" }).locator(".project-item-menu-button").click();
    await save("item-action-menu");
    await close();
    await page.getByRole("button", { name: "Bộ lọc dữ liệu" }).click();
    await save("project-search-filter");
    await close();
    await page.goto(`${base}/?detail=empty`);
    await save("empty-project");
    await page.close();
  }
  assert.deepEqual(failures, []);
  await writeFile(`${directory}/result.json`, JSON.stringify({ widths: [375, 390, 430, 768, 1440], themes: ["dark", "light"], screenshots: 30, failures }, null, 2));
  console.log(`Project detail visual QA PASS: ${directory}`);
} finally { await browser.close(); await new Promise((resolve) => server.close(resolve)); }

async function assertLayout(page, label) {
  await page.locator(".project-workspace").waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: horizontal overflow`);
}
