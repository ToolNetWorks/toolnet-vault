import assert from "node:assert/strict";
import { build } from "esbuild";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

// Install Playwright separately or point PLAYWRIGHT_MODULE at an existing install.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const phase = process.argv[2] ?? "after";
const directory = `/tmp/opencode/task-11-7-1/${phase}`;
await mkdir(directory, { recursive: true });
if (!process.argv.includes("--reuse-build")) await build({ entryPoints: ["scripts/project-ui-fixture.tsx"], bundle: true, outfile: `${directory}/fixture.js`, platform: "browser", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, minify: true });
const server = createServer(async (req, res) => {
  const asset = req.url?.split("?")[0];
  if (asset === "/fixture.js" || asset === "/fixture.css") { res.setHeader("content-type", asset.endsWith("css") ? "text/css" : "text/javascript"); res.end(await readFile(`${directory}${asset}`)); }
  else res.end('<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><link rel="stylesheet" href="/fixture.css"></head><body><div id="root"></div><script src="/fixture.js"></script></body></html>');
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const failures = [];
try {
  for (const width of [375, 390, 430, 768, 1440]) for (const theme of ["dark", "light"]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });
    page.on("pageerror", (error) => failures.push(error.message));
    const base = `http://127.0.0.1:${server.address().port}`;
    const shot = async (state) => {
      await page.screenshot({ path: `${directory}/${state}-${width}-${theme}.png` });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${state} ${width} ${theme}: horizontal overflow`);
    };
    await page.goto(`${base}/?empty`);
    await page.locator(".project-workspace").waitFor();
    await shot("empty");
    await page.goto(base);
    await page.locator(".project-card-open").first().waitFor();
    await shot("list");
    await page.getByRole("button", { name: "Tạo Project", exact: true }).click();
    await page.locator("#project-name").waitFor();
    await shot("create");
    if (phase === "before") {
      await page.locator(".advanced-settings summary").click();
      await shot("advanced");
      await page.close(); continue;
    }
    assert.equal(await page.locator(".project-index input[type=search]").count(), 1);
    assert.equal(await page.locator(".topbar").isVisible(), false);
    assert.equal(await page.locator(".project-sheet button[aria-label='Đóng chi tiết']").count(), 0);
    assert.equal(await page.locator(".project-field input").first().evaluate((input) => getComputedStyle(input).fontSize), "16px");
    const choiceSizes = await page.evaluate(() => {
      const form = document.createElement("form");
      form.className = "vault-form";
      form.innerHTML = '<input type="checkbox"><input type="radio">';
      document.body.append(form);
      const sizes = [...form.children].map((input) => [input.getBoundingClientRect().width, input.getBoundingClientRect().height]);
      form.remove();
      return sizes;
    });
    assert.deepEqual(choiceSizes, [[18, 18], [18, 18]], "Checkbox/radio have independent dimensions");
    assert.equal(await page.locator('[role="dialog"] [required]').count(), 1);
    assert.equal(await page.locator('[role="dialog"] select').count(), 0);
    await page.getByRole("button", { name: "Chọn biểu tượng" }).click();
    await shot("icons");
    await page.getByRole("button", { name: "Mã nguồn", exact: true }).click();
    await page.getByRole("button", { name: "Xanh dương", exact: true }).click();
    await shot("colors");
    await page.locator("#project-name").fill("Dự án kiểm tra");
    await page.getByRole("switch", { name: "Ghim dự án" }).click();
    await page.getByText("Thông tin bổ sung", { exact: true }).click();
    await page.locator("#project-website").fill("https://example.test");
    await page.setViewportSize({ width, height: 500 });
    await page.locator("#project-website").focus();
    await page.locator("#project-website").scrollIntoViewIfNeeded();
    const saveBox = await page.getByRole("button", { name: "Lưu", exact: true }).boundingBox();
    assert.ok(saveBox && saveBox.y >= 0 && saveBox.y + saveBox.height <= 500, "Save visible with keyboard viewport");
    await shot("keyboard");
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.getByRole("button", { name: /Dự án kiểm tra.*mục/ }).click();
    await page.getByRole("button", { name: "Tùy chọn Project", exact: true }).click();
    await page.getByRole("button", { name: "Chỉnh sửa Project", exact: true }).click();
    assert.equal(await page.locator("#project-name").inputValue(), "Dự án kiểm tra");
    assert.equal(await page.getByRole("switch", { name: "Ghim dự án" }).getAttribute("aria-checked"), "true");
    await shot("edit");
    await page.getByRole("button", { name: "Hủy", exact: true }).click();
    await page.getByRole("button", { name: "Quay lại", exact: true }).click();
    await page.getByRole("button", { name: "Bộ lọc dự án" }).click();
    await shot("filters");
    await page.getByRole("radio", { name: "Tên A–Z", exact: true }).click();
    await page.getByRole("switch", { name: "Chỉ dự án yêu thích" }).click();
    await page.getByRole("button", { name: "Xong", exact: true }).click();
    assert.equal(await page.locator(".project-card-open").count(), 1);
    await page.close();
  }
  assert.deepEqual(failures, []);
  await writeFile(`${directory}/result.json`, JSON.stringify({ phase, widths: [375, 390, 430, 768, 1440], themes: ["dark", "light"], failures }, null, 2));
  console.log(`Project visual QA PASS: ${directory}`);
} finally { await browser.close(); await new Promise((resolve) => server.close(resolve)); }
