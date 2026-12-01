import assert from "node:assert/strict";
import { build } from "esbuild";
import { createServer } from "node:http";
import { cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE ?? "/tmp/opencode/pw/node_modules/playwright/index.mjs").href);
const root = process.cwd();
const outputRoot = resolve(root, "docs/qa/task-11-7-6");
const afterDir = resolve(outputRoot, "after");
const beforeDir = resolve(outputRoot, "before");
const tempRoot = "/tmp/opencode/task-11-7-6-before";
const bundleRoot = "/tmp/opencode/task-11-7-6-bundles";
const afterBundleDir = resolve(bundleRoot, "after");
const beforeBundleDir = resolve(bundleRoot, "before");
const widths = [375, 390, 430, 768, 1440];
const themes = ["dark", "light"];
const pages = [
  ["home", null],
  ["account", "Tài khoản & Access"],
  ["quick-unlock", "Mở khóa nhanh"],
  ["auto-lock", "Tự động khóa"],
  ["app-switch", "Khóa khi chuyển ứng dụng"],
  ["master-password", "Đổi Master Password"],
  ["backup", "Sao lưu & khôi phục"],
  ["import", "Nhập dữ liệu"],
  ["export", "Xuất dữ liệu"],
  ["offline", "Truy cập ngoại tuyến"],
  ["theme", "Giao diện"],
  ["default", "Tab mặc định"],
  ["display", "Hiển thị"],
  ["health", "Security Health"],
  ["dashboard", "Dashboard"],
  ["generator", "Password Generator"],
  ["info", "Thông tin ứng dụng"],
];

await mkdir(afterDir, { recursive: true });
await mkdir(beforeDir, { recursive: true });
await rm(bundleRoot, { recursive: true, force: true });
await mkdir(afterBundleDir, { recursive: true });
await mkdir(beforeBundleDir, { recursive: true });

async function bundle(sourceRoot, entry, outfile) {
  async function aliasPath(requested) {
    const base = resolve(sourceRoot, "src", requested.slice(2));
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.jsx`, resolve(base, "index.ts"), resolve(base, "index.tsx")]) {
      try {
        const info = await stat(candidate);
        if (info.isFile()) return candidate;
      } catch {
        continue;
      }
    }
    return base;
  }
  await build({
    entryPoints: [resolve(sourceRoot, entry)],
    bundle: true,
    outfile,
    platform: "browser",
    absWorkingDir: root,
    nodePaths: [resolve(root, "node_modules")],
    jsx: "automatic",
    minify: true,
    define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_VAULT_V3_WRITE_ENABLED": '"true"', "process.env.NEXT_PUBLIC_VAULT_SMART_LINKING_ENABLED": '"true"' },
    plugins: [{
      name: "synthetic-vault",
      setup(builder) {
        builder.onResolve({ filter: /core\/vault\/use-vault$/ }, () => ({ path: resolve(root, "scripts/storage-fixture-vault.ts") }));
        builder.onResolve({ filter: /^@\/(.*)$/ }, async (args) => ({ path: await aliasPath(args.path) }));
      },
    }],
    logLevel: "silent",
  });
}

await bundle(root, "scripts/settings-ui-fixture.tsx", resolve(afterBundleDir, "fixture.js"));
await bundle(root, "scripts/settings-unlock-fixture.tsx", resolve(afterBundleDir, "unlock-fixture.js"));

// Reference screenshots use the source at the requested baseline commit. The
// same synthetic fixture is copied into a temporary archive, never into the repo.
await rm(tempRoot, { recursive: true, force: true });
await mkdir(tempRoot, { recursive: true });
const archive = execFileSync("git", ["archive", "ce799c521d00757d1516bb910c7f6f7357726899", "src"], { cwd: root, maxBuffer: 50 * 1024 * 1024 });
await writeFile(resolve(tempRoot, "source.tar"), archive);
execFileSync("tar", ["-xf", "source.tar"], { cwd: tempRoot });
await mkdir(resolve(tempRoot, "scripts"), { recursive: true });
await cp(resolve(root, "scripts/settings-ui-fixture.tsx"), resolve(tempRoot, "scripts/settings-ui-fixture.tsx"));
await cp(resolve(root, "scripts/settings-unlock-fixture.tsx"), resolve(tempRoot, "scripts/settings-unlock-fixture.tsx"));
await bundle(tempRoot, "scripts/settings-ui-fixture.tsx", resolve(beforeBundleDir, "fixture.js"));
await bundle(tempRoot, "scripts/settings-unlock-fixture.tsx", resolve(beforeBundleDir, "unlock-fixture.js"));

const server = createServer(async (request, response) => {
  const asset = request.url?.split("?")[0] ?? "/";
  const current = request.url?.includes("/before/") || request.url?.includes("before=1") ? beforeBundleDir : afterBundleDir;
  if (asset === "/fixture.js" || asset === "/unlock-fixture.js" || asset === "/fixture.css") {
    const filename = asset === "/fixture.css"
      ? resolve(request.url?.includes("/before/") || request.url?.includes("before=1") ? tempRoot : root, "src/app/globals.css")
      : resolve(current, asset.slice(1));
    response.setHeader("content-type", asset.endsWith("css") ? "text/css" : "text/javascript");
    response.end(await readFile(filename));
    return;
  }
  const script = request.url?.includes("/unlock") ? "/unlock-fixture.js" : "/fixture.js";
  const isBefore = request.url?.includes("/before/") ?? false;
  const style = isBefore ? "/fixture.css?before=1" : "/fixture.css";
  const javascript = isBefore ? `${script}?before=1` : script;
  response.end(`<!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="stylesheet" href="${style}"></head><body><div id="root"></div><script src="${javascript}"></script></body></html>`);
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const errors = [];
let screenshots = 0;

async function capture(page, directory, name) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("button, input, select, textarea")].every((node) => !node.getBoundingClientRect().width || node.getBoundingClientRect().right <= innerWidth + 1));
  assert.equal(overflow, true, `${name}: horizontal overflow`);
  await page.screenshot({ path: resolve(directory, `${name}.png`), fullPage: true });
  screenshots += 1;
}

async function waitSettings(page) {
  await page.getByRole("heading", { name: "Settings", exact: true }).waitFor();
  await page.locator(".settings-index").waitFor();
}

async function captureWorkspace(page, directory, width, theme, quickReady = false) {
  const context = page.context();
  await context.addInitScript(({ quick }) => {
    localStorage.setItem("toolnet-vault-theme", "system");
    if (quick) localStorage.setItem("qa-quick-unlock", "ready");
  }, { quick: quickReady });
  await page.goto(`${base}/?fixture=rich${quickReady ? "&quick=ready" : ""}`);
  await waitSettings(page);
  await capture(page, directory, `settings-home-${width}-${theme}${quickReady ? "-quick" : ""}`);
  for (const [id, label] of pages.slice(1)) {
    await page.locator("button.unified-settings-row").filter({ hasText: label }).click();
    await page.locator(".page-heading h1", { hasText: label }).waitFor();
    await capture(page, directory, `${id}-${width}-${theme}${quickReady && id === "quick-unlock" ? "-ready" : ""}`);
      await page.getByRole("button", { name: "Quay lại Settings", exact: true }).click();
      await waitSettings(page);
    }
    if (width === 390 && theme === "dark" && !quickReady) {
      await page.setViewportSize({ width: 390, height: 560 });
      await page.locator("button.unified-settings-row").filter({ hasText: "Đổi Master Password" }).click();
      await page.locator(".page-heading h1", { hasText: "Đổi Master Password" }).waitFor();
      const formMetrics = await page.evaluate(() => ({
        fontSize: Number.parseFloat(getComputedStyle(document.querySelector("#old-master")).fontSize),
        height: document.querySelector("#old-master").getBoundingClientRect().height,
        buttonHeight: document.querySelector("form.settings-form button[type=submit]").getBoundingClientRect().height,
        horizontalFit: document.documentElement.scrollWidth <= innerWidth,
      }));
      assert.ok(formMetrics.fontSize >= 16 && formMetrics.height >= 44 && formMetrics.buttonHeight >= 44 && formMetrics.horizontalFit, `Keyboard viewport controls retain accessible sizing: ${JSON.stringify(formMetrics)}`);
      await capture(page, directory, "master-password-keyboard-390x560-dark");
      await page.setViewportSize({ width: 844, height: 390 });
      await capture(page, directory, "master-password-landscape-844x390-dark");
      await page.setViewportSize({ width, height: 844 });
      await page.getByRole("button", { name: "Quay lại Settings", exact: true }).click();
      await waitSettings(page);
      await page.locator(".settings-signout button.unified-settings-row").click();
      await page.getByRole("dialog", { name: "Đăng xuất?" }).waitFor();
      await capture(page, directory, "logout-confirm-390-dark");
      await page.getByRole("button", { name: "Hủy", exact: true }).click();
    }
}

try {
  for (const width of widths) {
    for (const theme of themes) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme, reducedMotion: "reduce" });
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("dialog", (dialog) => dialog.dismiss());
      await captureWorkspace(page, afterDir, width, theme, false);
      if (width === 390 && theme === "dark") {
        await page.goto(`${base}/?fixture=rich&quick=ready`);
        await waitSettings(page);
        await page.locator("button.unified-settings-row").filter({ hasText: "Mở khóa nhanh" }).click();
        await page.getByRole("heading", { name: "Mở khóa nhanh", exact: true }).waitFor();
        await capture(page, afterDir, "quick-unlock-ready-390-dark");
      }
      await context.close();
    }
  }
  const unlockStates = [
    ["master", ""],
    ["quick-unlock", "&quick=true"],
    ["quick-error", "&quick=true&error=true"],
    ["quick-cancel", "&quick=true&cancel=true"],
    ["quick-loading", "&quick=true&busy=true"],
    ["setup", "setup=true"],
    ["expired-session", "expired=true"],
  ];
  for (const width of [375, 390, 1440]) {
    for (const theme of themes) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme, reducedMotion: "reduce" });
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(error.message));
      for (const [name, params] of unlockStates) {
        await page.goto(`${base}/unlock?${params.replace(/^&/, "")}`);
        await page.locator(".unlock-panel h1").waitFor();
        await capture(page, afterDir, `unlock-${name}-${width}-${theme}`);
      }
      await context.close();
    }
  }
  // A compact before/after pair keeps the report reviewable while the full
  // after matrix above covers all required viewport/theme combinations.
  const beforeContext = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: "reduce" });
  const beforePage = await beforeContext.newPage();
  beforePage.on("pageerror", (error) => errors.push(error.message));
  await beforePage.goto(`${base}/before/`);
  await beforePage.locator(".settings-index").waitFor();
  await capture(beforePage, beforeDir, "settings-home-390-dark");
  const beforePages = [
    ["account", "Tài khoản & Access"],
    ["quick-unlock", "Mở khóa nhanh"],
    ["auto-lock", "Tự động khóa"],
    ["app-switch", "Khóa khi chuyển ứng dụng"],
    ["master-password", "Master Password"],
    ["backup", "Sao lưu & khôi phục"],
    ["import", "Nhập & xuất dữ liệu"],
    ["offline", "Chế độ ngoại tuyến"],
    ["theme", "Giao diện"],
    ["health", "Security Health"],
    ["dashboard", "Dashboard"],
    ["info", "Thông tin ứng dụng"],
  ];
  for (const [name, label] of beforePages) {
    await beforePage.locator(".settings-menu-row").filter({ hasText: label }).click();
    await beforePage.locator(".page-heading h1").waitFor();
    await capture(beforePage, beforeDir, `${name}-390-dark`);
    await beforePage.locator(".settings-page-title button").click();
    await beforePage.locator(".settings-index").waitFor();
  }
  await beforeContext.close();
  for (const [name, params] of [["master", ""], ["quick-unlock", "quick=true"], ["quick-error", "quick=true&error=true"], ["setup", "setup=true"]]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: "reduce" });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${base}/before/unlock?${params}`);
    await page.locator(".unlock-panel h1").waitFor();
    await capture(page, beforeDir, `unlock-${name}-390-dark`);
    await context.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(resolve(outputRoot, "result.json"), JSON.stringify({ screenshots, errors, viewports: widths, themes, synthetic: true }, null, 2));
  console.log(JSON.stringify({ screenshots, errors }));
} finally {
  await browser.close();
  server.close();
  await rm(tempRoot, { recursive: true, force: true });
  await rm(bundleRoot, { recursive: true, force: true });
}
