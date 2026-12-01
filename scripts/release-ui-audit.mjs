import assert from "node:assert/strict";
import { build } from "esbuild";
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { cpus, totalmem } from "node:os";

// Reuses the preceding redesigns' real AppShell/controller fixtures. HTTPS,
// authentication, encryption and persistence are exercised by security:smoke.
const { chromium, webkit } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE ?? "/tmp/opencode/pw/node_modules/playwright/index.mjs").href);
const phase = process.argv[2] ?? "after";
const directory = resolve(`/tmp/opencode/task-11-7-7/${phase}`);
await mkdir(directory, { recursive: true });
for (const [name, fixture] of process.env.REUSE_BASELINE ? [] : [["mixed", "storage"], ["otp", "authenticator"]]) {
  await build({
    entryPoints: ["scripts/release-ui-fixture.tsx"], bundle: true,
    outfile: `${directory}/${name}.js`, platform: "browser", jsx: "automatic", minify: true,
    alias: { "react-dom/client": "react-dom/profiling" },
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "synthetic-vault", setup(builder) {
      builder.onResolve({ filter: /core\/vault\/use-vault$/ }, () => ({ path: resolve(`scripts/${fixture}-fixture-vault.ts`) }));
    } }],
    metafile: true,
  }).then(async (result) => writeFile(`${directory}/${name}-meta.json`, JSON.stringify(result.metafile)));
}
const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://localhost");
  const name = url.searchParams.get("bundle") === "otp" ? "otp" : "mixed";
  if (url.pathname === "/fixture.js" || url.pathname === "/fixture.css") {
    response.setHeader("content-type", url.pathname.endsWith("css") ? "text/css" : "text/javascript");
    response.end(await readFile(`${directory}/${name}.${url.pathname.endsWith("css") ? "css" : "js"}`));
    return;
  }
  response.setHeader("content-type", "text/html");
  response.end(`<!doctype html><html lang="vi"><head><title>ToolNet Vault synthetic QA</title><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="stylesheet" href="/fixture.css?bundle=${name}"></head><body><div id="root"></div><script src="/fixture.js?bundle=${name}"></script></body></html>`);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const report = { phase, environment: { browser: browser.version(), node: process.version, cpu: cpus()[0]?.model, logicalCpus: cpus().length, memoryBytes: totalmem(), headless: true, throttle: "none", fixture: "production React profiling build; synthetic controller, not crypto/unlock" }, layout: [], performance: [], errors: [], screenshots: [], webkit: null };
const widths = [320, 375, 390, 393, 430, 768, 1024, 1440];

async function newPage(width = 390, theme = "dark") {
  const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme, reducedMotion: "reduce" });
  const page = await context.newPage();
  // Persist explicit Light/Dark; System is exercised separately below.
  await page.addInitScript((value) => localStorage.setItem("toolnet-vault-theme", value), theme);
  page.on("pageerror", (error) => report.errors.push(error.message));
  return page;
}

async function inspect(page, name, screenshot = false) {
  const metrics = await page.evaluate(() => ({
    width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth,
    headings: [...document.querySelectorAll("h1")].filter((e) => e.getClientRects().length).map((e) => e.textContent),
    activeNav: [...document.querySelectorAll('.mobile-navigation [aria-current="page"], .navigation [aria-current="page"]')].map((e) => e.textContent),
    smallInputs: [...document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]), textarea, select')].filter((e) => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => ({ id: e.id, label: e.getAttribute("aria-label"), font: getComputedStyle(e).fontSize })),
    overflow: [...document.querySelectorAll("button,input,select,textarea,[role=dialog]")].filter((e) => e.getClientRects().length && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map((e) => ({ tag: e.tagName, class: e.className, text: e.getAttribute("aria-label") || e.textContent?.slice(0, 60) })),
  }));
  report.layout.push({ name, ...metrics });
  if (screenshot) {
    const filename = `${name}.png`;
    await page.screenshot({ path: `${directory}/${filename}`, fullPage: await page.locator('[role="dialog"]').count() === 0 });
    report.screenshots.push(filename);
  }
  return metrics;
}

async function nav(page, tab) {
  const selector = await page.locator(".mobile-navigation").isVisible() ? ".mobile-navigation" : ".navigation";
  await page.locator(`${selector} button`).nth(["projects", "authenticator", "storage", "settings"].indexOf(tab)).click();
}

async function timed(page, action, ready) {
  await page.evaluate(() => { window.__qaCommits.length = 0; });
  const start = performance.now();
  await action();
  await ready();
  return { ms: Math.round((performance.now() - start) * 10) / 10, ...await page.evaluate(() => ({ commits: window.__qaCommits.length, reactMs: Math.round(window.__qaCommits.reduce((sum, e) => sum + e.actualDuration, 0) * 10) / 10 })) };
}

try {
  for (const width of process.env.BENCH_ONLY ? [] : widths) for (const theme of ["dark", "light"]) {
    const page = await newPage(width, theme);
    const keep = [320, 390, 768, 1440].includes(width);
    await page.goto(base);
    await page.locator(".project-card-open").first().waitFor();
    await inspect(page, `projects-${width}-${theme}`, keep);
    await page.locator(".project-card-open").filter({ hasText: "ToolNet Service Bot" }).click();
    await inspect(page, `project-detail-${width}-${theme}`, keep);
    await page.getByRole("button", { name: "Nhóm dịch vụ", exact: false }).click();
    await page.locator('[role="dialog"]').waitFor();
    await inspect(page, `groups-${width}-${theme}`, width === 320 || width === 390);
    await page.getByRole("button", { name: "Đóng chi tiết" }).last().click();
    await nav(page, "authenticator");
    await page.locator(".auth-workspace").waitFor();
    await inspect(page, `authenticator-${width}-${theme}`, keep);
    await nav(page, "storage");
    await page.locator(".storage-category-row").first().waitFor();
    await inspect(page, `storage-${width}-${theme}`, keep);
    await nav(page, "settings");
    await page.locator(".settings-index").waitFor();
    await inspect(page, `settings-${width}-${theme}`, keep);
    if (phase === "before") await page.keyboard.press("Control+k");
    else await page.getByRole("button", { name: "Tìm kiếm toàn bộ Vault", exact: true }).click();
    await page.locator(".global-search-dialog").waitFor();
    await page.getByLabel("Tìm kiếm trong Vault", { exact: true }).fill("GitHub");
    await inspect(page, `search-${width}-${theme}`, keep);
    await page.keyboard.press("Escape");
    await nav(page, "projects");
    // Cross-tab navigation must retain the current Project in the open session.
    report.layout.push({ name: `project-context-${width}-${theme}`, retained: (await page.locator(".project-workspace h1").innerText()) === "ToolNet Service Bot" });
    await page.context().close();
  }

  if (phase !== "before" && !process.env.BENCH_ONLY) {
    const modules = [
      ["password", "Tài khoản & mật khẩu", "GitHub Personal"],
      ["api-key", "API Keys & Tokens", "Neon Production"],
      ["ssh", "VPS & SSH", "VPS Singapore"],
      ["environment", "Environment Variables", "backend_core/.env"],
      ["note", "Ghi chú bảo mật", "Deploy runbook"],
      ["recovery", "Recovery Codes", "GitHub Recovery"],
      ["custom", "Mục tùy chỉnh", "Database connection"],
    ];
    for (const width of widths) for (const theme of ["dark", "light"]) {
      const page = await newPage(width, theme);
      page.on("dialog", (dialog) => dialog.accept());
      await page.goto(`${base}/?tab=storage`);
      for (const [key, label, title] of modules) {
        await page.getByRole("button", { name: "Thêm mục mới", exact: true }).click();
        await page.locator(".storage-add-row", { hasText: label }).click();
        await page.locator(".unified-item-form").waitFor();
        await inspect(page, `${key}-create-${width}-${theme}`, [320, 393, 1024].includes(width));
        await page.locator(".credential-form-header").getByRole("button", { name: "Hủy", exact: true }).click();
        await page.locator('input[aria-label="Tìm trong Vault Storage"]').fill(title);
        await page.locator(".storage-row").filter({ has: page.locator(".storage-row-title strong", { hasText: title }) }).first().locator(".storage-row-open").click();
        await page.locator(".credential-detail-sheet").waitFor();
        await inspect(page, `${key}-detail-${width}-${theme}`, width === 320);
        await page.locator(".credential-detail-sheet").getByRole("button", { name: "Quay lại", exact: true }).click();
        await page.locator('input[aria-label="Tìm trong Vault Storage"]').fill("");
      }
      await page.context().close();
    }
    const page = await newPage(393);
    await page.goto(`${base}/?tab=authenticator&bundle=otp`);
    await page.getByRole("button", { name: "Thêm mã xác thực", exact: true }).click();
    await page.getByRole("button", { name: "Nhập khóa thiết lập", exact: false }).click();
    await page.locator("#issuer").waitFor();
    await inspect(page, "totp-create-393-dark", true);
    await page.getByRole("button", { name: "Hủy", exact: true }).click();
    await page.getByRole("button", { name: "Tìm kiếm toàn bộ Vault", exact: true }).click();
    const input = page.getByLabel("Tìm kiếm trong Vault", { exact: true });
    await input.fill("GitHub");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.locator(":focus").getAttribute("role"), "option", "Search focus wraps backward");
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(":focus").getAttribute("role"), "combobox", "Search focus wraps forward");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Tìm kiếm toàn bộ Vault", exact: true }).waitFor({ state: "visible" });
    assert.equal(await page.locator(":focus").getAttribute("aria-label"), "Tìm kiếm toàn bộ Vault", "Search restores launcher focus");
    for (const viewport of [{ width: 393, height: 420 }, { width: 844, height: 390 }]) {
      await page.setViewportSize(viewport);
      await page.getByRole("button", { name: "Tìm kiếm toàn bộ Vault", exact: true }).click();
      await input.fill("GitHub");
      await inspect(page, `search-short-${viewport.width}x${viewport.height}`, true);
      assert.ok(await page.locator(".global-search-results").evaluate((node) => node.clientHeight >= 44), "Search results usable in reduced viewport");
      await page.keyboard.press("Escape");
    }
    await page.setViewportSize({ width: 393, height: 844 });
    await page.goto(`${base}/?tab=settings`);
    await page.getByRole("button", { name: /Giao diện.*System/ }).click();
    await page.getByRole("radio", { name: /System/ }).check();
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await inspect(page, `theme-system-${colorScheme}`, true);
      assert.equal(await page.evaluate(() => document.documentElement.hasAttribute("data-theme")), false);
    }
    await page.context().close();
  }

  for (const count of [10, 100, 500, 1000]) {
    const samples = [];
    for (let repeat = 0; repeat < 3; repeat++) {
      const page = await newPage();
      const client = await page.context().newCDPSession(page);
      await client.send("Performance.enable");
      await page.addInitScript(() => {
        window.__qaLongTasks = [];
        new PerformanceObserver((list) => { window.__qaLongTasks.push(...list.getEntries().map((entry) => entry.duration)); }).observe({ type: "longtask", buffered: true });
      });
      const started = performance.now();
      await page.goto(`${base}/?fixture=perf&count=${count}&tab=storage`);
      await page.locator(".storage-category-row").first().waitFor();
      const initialMs = Math.round(performance.now() - started);
      const storage = await timed(page, () => page.locator(".storage-quick-filters button").first().click(), () => page.waitForFunction((size) => document.querySelectorAll(".storage-row").length === size, count));
      const query = page.locator('.storage-workspace input[type="search"]');
      const search = await timed(page, () => query.fill(`fixture-${Math.floor((count - 1) / 7) * 7}@example.test`), () => page.waitForFunction(() => document.querySelectorAll(".storage-row").length === 1));
      await query.fill("");
      await page.getByRole("button", { name: "Bộ lọc và sắp xếp", exact: true }).click();
      const filter = await timed(page, () => page.getByRole("checkbox", { name: "Chỉ mục yêu thích", exact: true }).check(), () => page.waitForFunction((size) => document.querySelectorAll(".storage-row").length === size, Math.ceil(count / 11)));
      await page.getByRole("checkbox", { name: "Chỉ mục yêu thích", exact: true }).uncheck();
      await page.getByRole("button", { name: "Xong", exact: true }).click();
      const detail = await timed(page, () => page.locator(".storage-row-open").first().click(), () => page.locator(".credential-detail-sheet").waitFor());
      await page.locator(".credential-detail-sheet").getByRole("button", { name: "Quay lại", exact: true }).click();
      const projects = await timed(page, () => nav(page, "projects"), () => page.locator(".project-card-open").first().waitFor());
      const projectDetail = await timed(page, () => page.locator(".project-card-open").first().click(), () => page.locator(".project-item-row").first().waitFor());
      const groups = await timed(page, () => page.getByRole("button", { name: "Nhóm dịch vụ", exact: false }).click(), () => page.locator(".service-group-row").first().waitFor());
      await page.getByRole("button", { name: "Đóng chi tiết" }).last().click();
      const form = await timed(page, () => page.getByRole("button", { name: "Thêm mới", exact: true }).click(), () => page.locator(".project-add-sheet").waitFor());
      await page.getByRole("button", { name: "Đóng chi tiết" }).last().click();
      const globalSearch = await timed(page, () => page.keyboard.press("Control+k"), () => page.locator(".global-search-result").first().waitFor());
      await page.keyboard.press("Escape");
      const metrics = await client.send("Performance.getMetrics");
      const longTasks = await page.evaluate(() => window.__qaLongTasks);
      samples.push({ initialMs, storage, search, filter, detail, projects, projectDetail, groups, form, globalSearch, longTaskCount: longTasks.length, blockingMs: Math.round(longTasks.reduce((total, duration) => total + Math.max(0, duration - 50), 0)), jsHeapUsedBytes: metrics.metrics.find((m) => m.name === "JSHeapUsedSize")?.value });
      await page.context().close();
    }
    report.performance.push({ count, samples });
  }

  if (!process.env.BENCH_ONLY) {
    let wk;
    try { wk = await webkit.launch(); }
    catch (error) { report.webkit = { status: "UNAVAILABLE", reason: error.message.split("\n")[0], physicalSafari: false }; }
    if (wk) try {
      const page = await wk.newPage({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });
      await page.goto(base); await page.locator(".project-card-open").first().waitFor();
      await inspect(page, "webkit-projects-390-dark", true);
      await nav(page, "storage"); await page.locator(".storage-category-row").first().waitFor();
      await inspect(page, "webkit-storage-390-dark", true);
      if (phase === "before") await page.keyboard.press("Control+k");
      else await page.getByRole("button", { name: "Tìm kiếm toàn bộ Vault", exact: true }).click();
      await page.getByLabel("Tìm kiếm trong Vault", { exact: true }).fill("GitHub");
      await inspect(page, "webkit-search-390-dark", true);
      report.webkit = { status: "PASS", version: wk.version(), physicalSafari: false };
    } finally { await wk.close(); }
  }
} finally {
  await writeFile(`${directory}/${process.env.BENCH_ONLY ? "benchmark" : "result"}.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ directory, screenshots: report.screenshots.length, overflow: report.layout.filter((e) => e.scrollWidth > e.width || e.overflow?.length), smallInputScreens: report.layout.filter((e) => e.width < 768 && e.smallInputs?.length).map((e) => ({ name: e.name, inputs: e.smallInputs })), errors: report.errors, webkit: report.webkit }, null, 2));
  await browser.close();
  await new Promise((done) => server.close(done));
}
assert.deepEqual(report.errors, []);
if (phase !== "before") assert.equal(report.layout.filter((entry) => entry.scrollWidth > entry.width || entry.overflow?.length || entry.retained === false).length, 0, "Layout or Project context regression");
if (phase !== "before") assert.equal(report.layout.filter((entry) => entry.width <= 768 && entry.smallInputs?.length).length, 0, "Mobile input text must remain at least 16px");
