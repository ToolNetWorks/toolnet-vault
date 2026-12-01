import assert from "node:assert/strict";
import { accessSync, constants } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import {
  createSign,
  generateKeyPairSync,
  randomBytes,
} from "node:crypto";
import { cp, copyFile, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer as createHttpServer, request as httpRequest } from "node:http";
import { createServer as createHttpsServer, request as httpsRequest } from "node:https";
import { createServer as createNetServer } from "node:net";
import { deflateSync } from "node:zlib";
import { runProjectWorkspaceSmoke } from "./project-workspace-smoke.mjs";

const root = process.cwd();

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {}
  }
  throw new Error("Chrome/Chromium not found; set CHROME_BIN");
}

function runImportExportSmoke() {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "scripts/import-export-smoke.ts"],
    { cwd: root, encoding: "utf8" },
  );
  if (result.status !== 0) {
    throw new Error(`Import/export security smoke failed: ${result.stderr || result.stdout}`);
  }
  console.log(result.stdout.trim());
}

const chromePath = findChrome();
const expectedDbToken = `smoke-${randomBytes(18).toString("hex")}`;
const testEmail = "security-smoke@example.invalid";
const issuer = "https://test.cloudflareaccess.com";
const audience = "toolnet-vault-security-smoke";
const testKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const wrongKeys = generateKeyPairSync("rsa", { modulusLength: 2048 });
const publicJwk = testKeys.publicKey.export({ format: "jwk" });
publicJwk.kid = "security-smoke-key";
publicJwk.alg = "RS256";
publicJwk.use = "sig";
const tempDir = await mkdtemp(join(tmpdir(), "toolnet-vault-security-smoke-"));
const children = [];
const servers = [];
const browserErrors = [];
const browserWarnings = [];
const networkPayloads = [];
let syntheticPassword = "";
let syntheticPasswordVisible = "";
let syntheticApiKey = "";
let syntheticApiKeyVisible = "";
const syntheticSshPassword = "  Synthesized·SSH·password! 2026  ";
const syntheticSshPasswordVisible = syntheticSshPassword.trim();
const syntheticSshPrivateKey = " -----BEGIN OPENSSH PRIVATE KEY-----\n  synthetic·line  \n-----END OPENSSH PRIVATE KEY----- ";
const syntheticSshPrivateKeyVisible = syntheticSshPrivateKey.trim();
const syntheticSshPassphrase = "  ssh·passphrase 2026  ";
const syntheticSshPassphraseVisible = syntheticSshPassphrase.trim();
const syntheticSshPublicKey = `ssh-ed25519 ${Buffer.from("synthetic-smoke-ed25519-blob").toString("base64")} smoke@synthetic.invalid`;
const syntheticEnvSecret = "synthetic·env·token! 2026";
const syntheticNoteSecret = "synthetic·secure-note·content! 2026";
const syntheticNoteContent = `# Synthetic deployment\n\n  ${syntheticNoteSecret}  \n\n\`\`\`bash\n  printf 'synthetic only'\n\`\`\`\n\n- [x] synthetic checklist\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n![blocked](https://example.invalid/tracker)\n\n<script>window.__noteXss = true</script>\n\n[blocked](javascript:alert%281%29)`;
const syntheticRecoveryCodes = ["FAKE-Smoke-AbC-1234", "FAKE-Smoke-XyZ-5678", "FAKE-Smoke-Unicode-9012", "FAKE-Smoke-Case-3456"];
const syntheticEnvContent = [
  "# Synthetic application config",
  "APP_NAME=ToolNet Smoke",
  `DATABASE_TOKEN="  ${syntheticEnvSecret}  "`,
  "EMPTY_VALUE=",
  "INTERPOLATE=${NOT_EXECUTED}",
].join("\n");

function trackServer(server) {
  servers.push(server);
  return server;
}

function startChild(command, args, options = {}) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });
  children.push(child);
  return child;
}

function listen(server, port = 0, host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.removeListener("error", reject);
      resolve(server.address().port);
    });
  });
}

async function unusedPort() {
  const server = createNetServer();
  const port = await listen(server);
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  return port;
}

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function qrImage(text) {
  const version = 4;
  const size = version * 4 + 17;
  const capacity = 80;
  const bytes = Buffer.from(text, "utf8");
  assert.ok(bytes.length <= 78, "Synthetic QR fixture must fit a version 4-L symbol");
  const bits = [];
  const append = (value, length) => {
    for (let index = length - 1; index >= 0; index -= 1) bits.push((value >>> index) & 1);
  };
  append(0b0100, 4);
  append(bytes.length, 8);
  for (const byte of bytes) append(byte, 8);
  for (let index = 0; index < Math.min(4, capacity * 8 - bits.length); index += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const data = [];
  for (let index = 0; index < bits.length; index += 8) {
    data.push(bits.slice(index, index + 8).reduce((value, bit) => (value << 1) | bit, 0));
  }
  for (let pad = 0; data.length < capacity; pad += 1) data.push(pad % 2 === 0 ? 0xec : 0x11);

  const multiply = (left, right) => {
    let product = 0;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((right & 1) !== 0) product ^= left;
      const high = left & 0x80;
      left = (left << 1) & 0xff;
      if (high) left ^= 0x1d;
      right >>>= 1;
    }
    return product;
  };
  let generator = [1];
  let rootValue = 1;
  for (let degree = 0; degree < 20; degree += 1) {
    const next = Array(generator.length + 1).fill(0);
    generator.forEach((coefficient, index) => {
      next[index] ^= coefficient;
      next[index + 1] ^= multiply(coefficient, rootValue);
    });
    generator = next;
    rootValue = multiply(rootValue, 2);
  }
  const remainder = Array(20).fill(0);
  for (const byte of data) {
    const factor = byte ^ remainder.shift();
    remainder.push(0);
    remainder.forEach((value, index) => {
      remainder[index] = value ^ multiply(generator[index + 1], factor);
    });
  }
  const codewords = [...data, ...remainder];
  const matrix = Array.from({ length: size }, () => Array(size).fill(null));
  const set = (x, y, value) => {
    if (x >= 0 && x < size && y >= 0 && y < size) matrix[y][x] = Boolean(value);
  };
  const finder = (originX, originY) => {
    for (let dy = -1; dy <= 7; dy += 1) {
      for (let dx = -1; dx <= 7; dx += 1) {
        const x = originX + dx;
        const y = originY + dy;
        const inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
        const dark = inside && (dx === 0 || dx === 6 || dy === 0 || dy === 6 ||
          (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
        set(x, y, dark);
      }
    }
  };
  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);
  for (let index = 8; index < size - 8; index += 1) {
    set(index, 6, index % 2 === 0);
    set(6, index, index % 2 === 0);
  }
  for (const centerY of [6, 26]) {
    for (const centerX of [6, 26]) {
      if (matrix[centerY][centerX] !== null) continue;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          set(centerX + dx, centerY + dy,
            Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }
  const formatData = 0b01000;
  let formatRemainder = formatData << 10;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if (((formatRemainder >>> bit) & 1) !== 0) formatRemainder ^= 0x537 << (bit - 10);
  }
  const format = ((formatData << 10) | formatRemainder) ^ 0x5412;
  for (let bit = 0; bit <= 5; bit += 1) set(8, bit, (format >>> bit) & 1);
  set(8, 7, (format >>> 6) & 1);
  set(8, 8, (format >>> 7) & 1);
  set(7, 8, (format >>> 8) & 1);
  for (let bit = 9; bit < 15; bit += 1) set(14 - bit, 8, (format >>> bit) & 1);
  for (let bit = 0; bit < 8; bit += 1) set(size - 1 - bit, 8, (format >>> bit) & 1);
  for (let bit = 8; bit < 15; bit += 1) set(8, size - 15 + bit, (format >>> bit) & 1);
  set(8, size - 8, true);

  const stream = codewords.flatMap((value) => Array.from({ length: 8 }, (_, index) => (value >>> (7 - index)) & 1));
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right -= 1;
    const upward = ((right + 1) & 2) === 0;
    for (let vertical = 0; vertical < size; vertical += 1) {
      const y = upward ? size - 1 - vertical : vertical;
      for (let offset = 0; offset < 2; offset += 1) {
        const x = right - offset;
        if (matrix[y][x] !== null) continue;
        const value = bitIndex < stream.length ? stream[bitIndex] : 0;
        set(x, y, value ^ Number((x + y) % 2 === 0));
        bitIndex += 1;
      }
    }
  }

  const scale = 8;
  const quiet = 4;
  const width = (size + quiet * 2) * scale;
  const rows = Buffer.alloc((width + 1) * width, 255);
  for (let y = 0; y < width; y += 1) {
    const rowOffset = y * (width + 1);
    rows[rowOffset] = 0;
    for (let x = 0; x < width; x += 1) {
      const moduleX = Math.floor(x / scale) - quiet;
      const moduleY = Math.floor(y / scale) - quiet;
      if (moduleX >= 0 && moduleX < size && moduleY >= 0 && moduleY < size && matrix[moduleY][moduleX]) {
        rows[rowOffset + 1 + x] = 0;
      }
    }
  }
  const crc32 = (buffer) => {
    let crc = 0xffffffff;
    for (const byte of buffer) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, content) => {
    const name = Buffer.from(type);
    const checksumData = Buffer.concat([name, content]);
    const result = Buffer.alloc(content.length + 12);
    result.writeUInt32BE(content.length, 0);
    name.copy(result, 4);
    content.copy(result, 8);
    result.writeUInt32BE(crc32(checksumData), content.length + 8);
    return result;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(width, 4);
  header[8] = 8;
  header[9] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function signToken(claims = {}, keyPair = testKeys) {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ alg: "RS256", kid: "security-smoke-key", typ: "JWT" });
  const payload = encode({
    iss: issuer,
    aud: audience,
    sub: "synthetic-user",
    email: testEmail,
    iat: now,
    exp: now + 300,
    ...claims,
  });
  const input = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(input);
  signer.end();
  return `${input}.${signer.sign(keyPair.privateKey).toString("base64url")}`;
}

async function waitFor(check, label, timeout = 20000) {
  const end = Date.now() + timeout;
  let lastError;
  while (Date.now() < end) {
    try {
      const value = await check();
      if (value) return value;
      lastError = undefined;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${label}${lastError instanceof Error ? `: ${lastError.message}` : ""}`);
}

function stopChild(child) {
  if (!child.pid || child.exitCode !== null) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    child.kill("SIGTERM");
  }
}

class DevTools {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.nextId = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.socket.addEventListener("open", resolve, { once: true });
      this.socket.addEventListener("error", reject, { once: true });
    });
    this.socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== undefined) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(message.error.message));
        else pending.resolve(message.result);
        return;
      }
      for (const handler of this.handlers.get(message.method) ?? []) {
        handler(message.params);
      }
    });
  }

  on(method, handler) {
    const handlers = this.handlers.get(method) ?? new Set();
    handlers.add(handler);
    this.handlers.set(method, handlers);
  }

  waitEvent(method, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for DevTools event ${method}`)), timeout);
      this.on(method, (params) => {
        clearTimeout(timer);
        resolve(params);
      });
    });
  }

  async command(method, params = {}) {
    await this.ready;
    const id = ++this.nextId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`DevTools command timed out: ${method}`));
      }, 15000);
      this.pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.command("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "Browser evaluation failed");
    }
    return result.result?.value;
  }

  close() {
    this.socket.close();
  }
}

async function request(url, { token, method = "GET", headers = {}, body, ca, host } = {}) {
  return new Promise((resolve, reject) => {
    const target = new URL(url);
    const requestHeaders = { ...headers };
    if (token) requestHeaders["cf-access-jwt-assertion"] = token;
    if (host) requestHeaders.host = host;
    if (body !== undefined) {
      requestHeaders["content-length"] = Buffer.byteLength(body);
    }
    const outgoing = httpsRequest(target, {
      method,
      headers: requestHeaders,
      ca,
      servername: "localhost",
      rejectUnauthorized: true,
    }, (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      }));
    });
    outgoing.once("error", reject);
    if (body !== undefined) outgoing.write(body);
    outgoing.end();
  });
}

async function browserInput(page, selector, value) {
  await waitFor(() => page.evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`), `input ready ${selector}`);
  await expandControlSections(page, selector);
  const expression = `(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return false;
    const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value");
    descriptor.set.call(element, ${JSON.stringify(value)});
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`;
  assert.equal(await page.evaluate(expression), true, `Missing input ${selector}`);
}

async function browserSelect(page, selector, value) {
  await waitFor(() => page.evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`), `select ready ${selector}`);
  await expandControlSections(page, selector);
  const expression = `(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) return false;
    const descriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    descriptor.set.call(element, ${JSON.stringify(value)});
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`;
  assert.equal(await page.evaluate(expression), true, `Missing select ${selector}`);
}

async function expandControlSections(page, selector) {
  await page.evaluate(`(() => {
    let parent = document.querySelector(${JSON.stringify(selector)})?.parentElement;
    const sections = [];
    while (parent) { if (parent instanceof HTMLDetailsElement && !parent.open) sections.unshift(parent); parent = parent.parentElement; }
    for (const section of sections) section.querySelector(':scope > summary').click();
  })()`);
}

async function browserClick(page, text, selector = "button, label, summary") {
  // The seven credential modules now expose actions in an explicit bottom sheet.
  if (selector.includes("item-action-options") || selector.includes("danger-button")) {
    await page.evaluate(`(() => { if (!document.querySelector('.credential-action-sheet') && document.querySelector('.credential-detail-sheet')) document.querySelector('.credential-detail-navigation button[aria-label="Thao tác mục"]')?.click(); })()`);
  }
  const expression = `(() => {
    const top = [...document.querySelectorAll('[role="dialog"]')].at(-1);
    const credentialClose = ${JSON.stringify(text)} === 'Đóng chi tiết' && top?.matches('.credential-form-sheet, .credential-detail-sheet');
    const element = credentialClose ? top.querySelector('.credential-form-header > button[type="button"], .credential-back') : [...document.querySelectorAll(${JSON.stringify(selector)})]
      .find((candidate) => candidate.textContent.trim().includes(${JSON.stringify(text)}) ||
        candidate.getAttribute("aria-label")?.includes(${JSON.stringify(text)}));
    if (!element || element.matches(':disabled')) return false;
    let parent = element.parentElement;
    const sections = [];
    while (parent) { if (parent instanceof HTMLDetailsElement && !parent.open && element !== parent.querySelector(':scope > summary')) sections.unshift(parent); parent = parent.parentElement; }
    for (const section of sections) section.querySelector(':scope > summary').click();
    element.scrollIntoView({ block: "center", inline: "center" });
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    if (!target || !element.contains(target)) return false;
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`;
  let point;
  await waitFor(async () => {
    point = await page.evaluate(expression);
    return Boolean(point);
  }, `clickable control ${text}`);
  await page.command("Input.dispatchMouseEvent", {
    type: "mouseMoved", x: point.x, y: point.y,
  });
  await page.command("Input.dispatchMouseEvent", {
    type: "mousePressed", x: point.x, y: point.y, button: "left", clickCount: 1,
  });
  await page.command("Input.dispatchMouseEvent", {
    type: "mouseReleased", x: point.x, y: point.y, button: "left", clickCount: 1,
  });
}

async function setFile(page, selector, filePath) {
  const { root: documentNode } = await page.command("DOM.getDocument", { depth: -1 });
  const { nodeId } = await page.command("DOM.querySelector", {
    nodeId: documentNode.nodeId,
    selector,
  });
  assert.ok(nodeId, `Missing file input ${selector}`);
  await page.command("DOM.setFileInputFiles", { files: [filePath], nodeId });
}

async function hideInBackground(page, browserTools, pageTargetId) {
  const backgroundTab = await browserTools.command("Target.createTarget", { url: "about:blank" });
  await browserTools.command("Target.activateTarget", { targetId: backgroundTab.targetId });
  await waitFor(() => page.evaluate(`document.body.innerText.includes("Mở khóa Vault")`),
    "vault lock after tab or file-picker backgrounding");
  await browserTools.command("Target.activateTarget", { targetId: pageTargetId });
  await browserTools.command("Target.closeTarget", { targetId: backgroundTab.targetId });
}

async function installTlsFiles() {
  const caKey = join(tempDir, "smoke-ca.key");
  const caCert = join(tempDir, "smoke-ca.crt");
  const serverKey = join(tempDir, "server.key");
  const serverCsr = join(tempDir, "server.csr");
  const serverCert = join(tempDir, "server.crt");
  const extensions = join(tempDir, "server.ext");

  const commands = [
    ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", caKey,
      "-out", caCert, "-days", "1", "-subj", "/CN=ToolNet Vault Smoke CA"],
    ["req", "-newkey", "rsa:2048", "-nodes", "-keyout", serverKey,
      "-out", serverCsr, "-subj", "/CN=127.0.0.1"],
  ];
  for (const args of commands) {
    const result = spawnSync("openssl", args, { stdio: "ignore" });
    assert.equal(result.status, 0, "OpenSSL is required for the local HTTPS smoke test");
  }
  await writeFile(extensions,
    "subjectAltName=DNS:localhost,IP:127.0.0.1\nextendedKeyUsage=serverAuth\nkeyUsage=digitalSignature,keyEncipherment\nbasicConstraints=CA:FALSE\n",
    { mode: 0o600 },
  );
  const signed = spawnSync("openssl", ["x509", "-req", "-in", serverCsr,
    "-CA", caCert, "-CAkey", caKey, "-CAcreateserial", "-out", serverCert,
    "-days", "1", "-extfile", extensions], { stdio: "ignore" });
  assert.equal(signed.status, 0, "Failed to sign the temporary HTTPS certificate");
  return {
    ca: await readFile(caCert),
    key: await readFile(serverKey),
    cert: await readFile(serverCert),
  };
}

function createTestDatabaseFixture() {
  let vault = null;
  let revision = 0;
  return {
    handle(req, res) {
      if (req.method !== "POST") {
        res.writeHead(405).end();
        return;
      }
      if (req.headers.authorization !== `Bearer ${expectedDbToken}`) {
        res.writeHead(401).end();
        return;
      }
      const chunks = [];
      req.on("data", (chunk) => chunks.push(chunk));
      req.on("end", () => {
        try {
          const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          const results = body.requests.map((entry) => {
            if (entry.type === "close") {
              return { type: "ok", response: { type: "close" } };
            }
            assert.equal(entry.type, "execute", "Unexpected mock database request");
            const sql = entry.stmt.sql;
            const args = entry.stmt.args.map((item) => item.type === "null" ? null : item.value);
            let affected = 0;
            let rows = [];

            if (sql.includes("SELECT") && sql.includes("encrypted_vaults")) {
              if (vault && args[0] === "primary") {
                rows = [[
                  { type: "text", value: "primary" },
                  { type: "text", value: vault },
                  { type: "integer", value: String(revision) },
                  { type: "integer", value: String(Date.now()) },
                ]];
              }
            } else if (sql.includes("INSERT INTO encrypted_vaults")) {
              if (!vault && args[0] === "primary") {
                vault = args[1];
                revision = 1;
                affected = 1;
              }
            } else if (sql.includes("UPDATE encrypted_vaults")) {
              if (vault && args[2] === "primary" && Number(args[3]) === revision) {
                vault = args[0];
                revision += 1;
                affected = 1;
              }
            } else {
              throw new Error("Unexpected SQL in synthetic in-memory database");
            }

            return {
              type: "ok",
              response: {
                type: "execute",
                result: {
                  cols: sql.includes("SELECT")
                    ? [{ name: "id" }, { name: "envelope" }, { name: "revision" }, { name: "updated_at" }]
                    : [],
                  rows,
                  affected_row_count: affected,
                },
              },
            };
          });
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify({ results }));
        } catch {
          res.writeHead(400, { "content-type": "text/plain" });
          res.end("Invalid synthetic database request");
        }
      });
    },
    getRevision: () => revision,
    getVault: () => vault,
    seedEnvelope(envelope) { vault = JSON.stringify(envelope); revision += 1; },
  };
}

async function run() {
  tls = await installTlsFiles();
  const jwksServer = trackServer(createHttpServer((req, res) => {
    if (req.url !== "/cdn-cgi/access/certs") {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      "content-type": "application/json",
      "cache-control": "no-store",
    });
    res.end(JSON.stringify({ keys: [publicJwk] }));
  }));
  const jwksPort = await listen(jwksServer);
  const fetchHook = join(tempDir, "mock-jwks.cjs");
  await writeFile(fetchHook, `
    const nativeFetch = globalThis.fetch.bind(globalThis);
    globalThis.fetch = (input, init) => {
      const raw = input instanceof Request ? input.url : String(input);
      const source = new URL(raw);
      if (source.hostname !== "test.cloudflareaccess.com") return nativeFetch(input, init);
      const target = new URL(source.pathname + source.search, "http://127.0.0.1:${jwksPort}");
      if (input instanceof Request) return nativeFetch(new Request(target, input));
      return nativeFetch(target, init);
    };
  `, { mode: 0o600 });

  const tlsPort = await unusedPort();
  const backendPort = await unusedPort();
  const debugPort = await unusedPort();
  const appUrl = `https://127.0.0.1:${tlsPort}`;
  const db = createTestDatabaseFixture();
  isolatedRoot = await mkdtemp(join(root, ".security-smoke-"));
  await Promise.all([
    cp(join(root, "src"), join(isolatedRoot, "src"), { recursive: true }),
    cp(join(root, "public"), join(isolatedRoot, "public"), { recursive: true }),
    copyFile(join(root, "tsconfig.json"), join(isolatedRoot, "tsconfig.json")),
    copyFile(join(root, "package.json"), join(isolatedRoot, "package.json")),
    copyFile(join(root, "package-lock.json"), join(isolatedRoot, "package-lock.json")),
  ]);
  try {
    await copyFile(join(root, "next-env.d.ts"), join(isolatedRoot, "next-env.d.ts"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const configSource = await readFile(join(root, "next.config.ts"), "utf8");
  assert.ok(configSource.includes("root: process.cwd(),"),
    "next.config.ts must keep the expected Turbopack root setting");
  await writeFile(join(isolatedRoot, "next.config.ts"),
    configSource.replace("root: process.cwd(),", `root: ${JSON.stringify(root)},`),
    { mode: 0o600 });
  await symlink(join(root, "node_modules"), join(isolatedRoot, "node_modules"), "dir");

  const runtimeEnv = {
    PATH: process.env.PATH ?? "/usr/bin:/bin",
    APP_URL: appUrl,
    CLOUDFLARE_ACCESS_TEAM_DOMAIN: "test.cloudflareaccess.com",
    CLOUDFLARE_ACCESS_AUD: audience,
    ADMIN_EMAIL: testEmail,
    TURSO_DATABASE_URL: `libsql://127.0.0.1:${tlsPort}/`,
    TURSO_AUTH_TOKEN: expectedDbToken,
    VAULT_AUTO_LOCK_SECONDS: "300",
    VAULT_UI_PREVIEW: "false",
    VAULT_MIN_WRITE_PROTOCOL: "2",
    NEXT_PUBLIC_VAULT_SCHEMA_V2_WRITE: "true",
    NEXT_PUBLIC_VAULT_SCHEMA_V3_WRITE: "true",
    NEXT_PUBLIC_VAULT_SMART_LINKING_WRITE: "true",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  const nextBin = join(root, "node_modules/next/dist/bin/next");
  const build = spawnSync(process.execPath, [nextBin, "build"], {
    cwd: isolatedRoot,
    env: runtimeEnv,
    encoding: "utf8",
    timeout: 180000,
  });
  assert.equal(build.status, 0,
    `Isolated production build failed:\n${build.stderr || build.stdout}`);

  const backend = startChild(process.execPath,
    [nextBin, "start", "--hostname", "127.0.0.1", "--port", String(backendPort)],
    {
      detached: true,
      cwd: isolatedRoot,
      env: {
        ...runtimeEnv,
        NODE_ENV: "production",
        NODE_OPTIONS: `--require=${fetchHook}`,
        NODE_EXTRA_CA_CERTS: join(tempDir, "smoke-ca.crt"),
        PORT: String(backendPort),
      },
    },
  );
  backend.stdout.resume();
  backend.stderr.resume();
  await waitFor(async () => {
    if (backend.exitCode !== null) throw new Error(`Production server exited (${backend.exitCode})`);
    try {
      const response = await fetch(`http://127.0.0.1:${backendPort}/`);
      return response.status === 403;
    } catch {
      return false;
    }
  }, "production server ready");

  let proxyBackendPort = backendPort;
  const httpsProxy = trackServer(createHttpsServer({ key: tls.key, cert: tls.cert }, (req, res) => {
    if (req.url?.startsWith("/v3-protobuf")) {
      res.writeHead(404).end();
      return;
    }
    if (req.url === "/v2/pipeline") {
      db.handle(req, res);
      return;
    }
    const forwardedHeaders = { ...req.headers, host: req.headers.host };
    if (req.headers.cookie?.split(";").some((part) => part.trim() === `CF_Authorization=${validToken}`)) {
      forwardedHeaders["cf-access-jwt-assertion"] = validToken;
    }
    const outgoing = httpRequest({
      hostname: "127.0.0.1",
      port: proxyBackendPort,
      path: req.url,
      method: req.method,
      headers: forwardedHeaders,
    }, (response) => {
      res.writeHead(response.statusCode ?? 502, response.headers);
      response.pipe(res);
    });
    outgoing.once("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(outgoing);
  }));
  await listen(httpsProxy, tlsPort);

  const validToken = signToken();
  const ca = tls.ca;
  const baseRequest = { ca };

  assert.equal((await request(`${appUrl}/`, baseRequest)).status, 403, "No JWT must be denied");
  assert.equal((await request(`${appUrl}/`, { ...baseRequest, token: signToken({}, wrongKeys) })).status, 403, "Invalid signature must be denied");
  assert.equal((await request(`${appUrl}/`, { ...baseRequest, token: signToken({ iss: "https://wrong.cloudflareaccess.com" }) })).status, 403, "Wrong issuer must be denied");
  assert.equal((await request(`${appUrl}/`, { ...baseRequest, token: signToken({ aud: "other-audience" }) })).status, 403, "Wrong audience must be denied");
  assert.equal((await request(`${appUrl}/`, { ...baseRequest, token: signToken({ exp: Math.floor(Date.now() / 1000) - 60 }) })).status, 403, "Expired JWT must be denied");
  assert.equal((await request(`${appUrl}/`, { ...baseRequest, token: validToken, host: "attacker.example" })).status, 403, "Unconfigured host must be denied");

  const firstPage = await request(`${appUrl}/`, {
    ...baseRequest,
    token: validToken,
    headers: { "content-security-policy": "script-src 'none'", "x-nonce": "caller-value" },
  });
  assert.equal(firstPage.status, 200, "Valid synthetic Access JWT must load the home page");
  assert.equal(firstPage.headers["strict-transport-security"], "max-age=31536000");
  assert.equal(firstPage.headers["x-content-type-options"], "nosniff");
  assert.equal(firstPage.headers["x-frame-options"], "DENY");
  assert.equal(firstPage.headers["referrer-policy"], "no-referrer");
  assert.equal(firstPage.headers["x-permitted-cross-domain-policies"], "none");
  assert.match(firstPage.headers["permissions-policy"] ?? "", /camera=\(self\)/);
  assert.equal(firstPage.headers["cache-control"], "private, no-store, max-age=0");
  const cspHeader = firstPage.headers["content-security-policy"] ?? "";
  assert.match(cspHeader, /script-src/);
  assert.doesNotMatch(cspHeader, /caller-value|script-src 'none'/);
  const scriptDirective = cspHeader.split("; ").find((value) => value.startsWith("script-src ")) ?? "";
  assert.doesNotMatch(scriptDirective, /'unsafe-inline'|'unsafe-eval'/);
  const nonce = cspHeader.match(/'nonce-([^']+)'/)?.[1];
    assert.ok(nonce, "The production response must contain a CSP nonce");
    assert.ok(firstPage.body.includes("nonce=\""), "Rendered Next scripts must receive a nonce");
    const inlineScripts = [...firstPage.body.matchAll(/<script\b([^>]*)>/gi)]
      .map((match) => match[1])
      .filter((attributes) => !/\bsrc=/.test(attributes));
    assert.ok(inlineScripts.length > 0, "Expected dynamically rendered inline framework scripts");
    assert.ok(inlineScripts.every((attributes) => attributes.includes(`nonce="${nonce}"`)),
      "All inline scripts must carry the response nonce");
    const secondPage = await request(`${appUrl}/`, { ...baseRequest, token: validToken });
    assert.notEqual(secondPage.headers["content-security-policy"], firstPage.headers["content-security-policy"],
      "The CSP nonce must rotate per request");

    const browser = startChild(chromePath, [
      "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
      "--ignore-certificate-errors", "--no-first-run", "--no-default-browser-check",
      "--remote-allow-origins=*", `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${join(tempDir, "chrome-profile")}`, "about:blank",
    ], { detached: true });
    browser.stdout.resume();
    browser.stderr.resume();
    const devtoolsVersion = await waitFor(async () => {
      if (browser.exitCode !== null) throw new Error("Chrome exited before starting");
      try {
        const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
        if (!response.ok) return false;
        return response.json();
      } catch {
        return false;
      }
    }, "Chrome DevTools");
    const browserTools = new DevTools(devtoolsVersion.webSocketDebuggerUrl);
    await browserTools.command("Browser.grantPermissions", {
      origin: appUrl,
      permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"],
    });
    const pageTarget = await waitFor(async () => {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const targets = await response.json();
      return targets.find((target) => target.type === "page") ?? false;
    }, "Chrome page target");
    const page = new DevTools(pageTarget.webSocketDebuggerUrl);
    let expectingProjectConflict = false;
    let expectedConflictLogs = 0;
    page.on("Log.entryAdded", ({ entry }) => {
      if (expectingProjectConflict && entry.source === "network" && entry.url === `${appUrl}/api/vault` && /status of 409 \(Conflict\)/.test(entry.text)) {
        expectedConflictLogs += 1;
        return;
      }
      if (entry.level === "error") browserErrors.push(entry.text);
      if (entry.level === "warning") browserWarnings.push(entry.text);
    });
    page.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
      browserErrors.push(exceptionDetails.exception?.description ?? exceptionDetails.text);
    });
    page.on("Network.requestWillBeSent", ({ request: outgoing }) => {
      networkPayloads.push(outgoing.postData ?? "");
    });
    let nextDialogResponse = true;
    let dialogCount = 0;
    const dialogs = { respondNext: (accept) => { nextDialogResponse = accept; }, count: () => dialogCount };
    page.on("Page.javascriptDialogOpening", () => {
      dialogCount += 1;
      const accept = nextDialogResponse;
      nextDialogResponse = true;
      void page.command("Page.handleJavaScriptDialog", { accept });
    });
    await page.command("Page.enable");
    await page.command("Runtime.enable");
    await page.command("Log.enable");
    await page.command("Network.enable");
    await page.command("Network.setExtraHTTPHeaders", {
      headers: { "cf-access-jwt-assertion": validToken },
    });
    await page.command("Network.setCookie", {
      url: appUrl,
      name: "CF_Authorization",
      value: validToken,
      httpOnly: true,
      secure: true,
      sameSite: "None",
    });
    const downloadPath = join(tempDir, "downloads");
    await mkdir(downloadPath, { recursive: true, mode: 0o700 });
    const downloadEvents = [];
    browserTools.on("Browser.downloadWillBegin", ({ guid, suggestedFilename }) => downloadEvents.push({ guid, filename: suggestedFilename }));
    browserTools.on("Browser.downloadProgress", ({ guid, state }) => downloadEvents.push({ guid, state }));
    await browserTools.command("Browser.setDownloadBehavior", {
      behavior: "allow",
      downloadPath,
      eventsEnabled: true,
    });

    await page.command("Page.navigate", { url: `${appUrl}/` });
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Thiết lập Vault")`),
      "React-rendered setup form");
    const hydrated = await page.evaluate(`({
      button: Boolean(document.querySelector("button[type=submit]")),
      scripts: [...document.scripts].map((script) => ({ src: Boolean(script.src), nonce: script.nonce })),
    })`);
    assert.equal(hydrated.button, true, "React hydration must activate the setup form");
    assert.ok(hydrated.scripts.some((script) => script.src), "Expected loaded React/Next scripts");
    assert.ok(hydrated.scripts.filter((script) => !script.src).every((script) => script.nonce),
      "Inline runtime scripts must have nonces after hydration");

    await browserInput(page, "#master-password", "Synthetic-Smoke-Password-2026!");
    await browserInput(page, "#confirm-password", "Synthetic-Smoke-Password-2026!");
    await browserClick(page, "Tạo Vault");
    await browserClick(page, "Cài đặt");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.settings-index'))`), "Settings index after Vault setup");
    await browserClick(page, "Sao lưu & khôi phục", ".unified-settings-row");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Xuất bản sao mã hóa")`),
      "encrypted vault creation through the local test database", 60000);
    assert.equal(db.getRevision(), 1, "Vault setup must persist only in the synthetic in-memory database");

    const qrPath = join(tempDir, "synthetic-qr.png");
    const qrUri = "otpauth://totp/Example:alice?secret=JBSWY3DPEHPK3PXP&issuer=Example";
    await writeFile(qrPath, qrImage(qrUri), { mode: 0o600 });
    await browserClick(page, "2FA");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.auth-workspace'))`),
      "authenticator tab");
    await browserClick(page, "Quét mã QR");
    await setFile(page, 'input[accept="image/*"]', qrPath);
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Xem trước")`), "QR image import preview");
    await browserClick(page, "Lưu 1 tài khoản");
    await waitFor(() => page.evaluate(`Boolean(!document.querySelector('[role="dialog"]') && document.querySelector('.otp-row'))`), "imported synthetic authenticator");
    assert.equal(db.getRevision(), 2, "Imported account must update the local in-memory revision");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label^="Sao chép mã OTP"]:not(:disabled)'))`),
      "generated TOTP code");
    let clipboardStatus = "not attempted";
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await browserClick(page, "Sao chép mã OTP", 'button[aria-label^="Sao chép mã OTP"]');
      clipboardStatus = await waitFor(() => page.evaluate(`[
        "Đã sao chép", "Không thể truy cập bảng nhớ tạm.", "Mã vừa đổi. Vui lòng thử lại."
      ].find((message) => document.body.innerText.includes(message))`), "clipboard write result");
      if (clipboardStatus === "Đã sao chép" || clipboardStatus === "Không thể truy cập bảng nhớ tạm.") break;
      await waitFor(() => page.evaluate(`!document.body.innerText.includes("Mã vừa đổi. Vui lòng thử lại.")`),
        "refreshed OTP after a step boundary");
    }
    assert.ok(await page.evaluate(`document.body.innerText.includes("Đã sao chép")`),
      `Clipboard write must succeed (UI result: ${clipboardStatus})`);

    await browserClick(page, "Vault");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.vault-type-shortcuts'))`),
      "Vault browser with type shortcuts");
    await browserClick(page, "Mở mật khẩu", "button[aria-label='Mở Mật khẩu']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Vault đang lưu ở Schema V1")`),
      "explicit V2 upgrade prompt before storing passwords");
    await browserClick(page, "Nâng cấp Vault lên V2");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Thêm mật khẩu") &&
      !document.body.innerText.includes("Vault đang lưu ở Schema V1")`),
      "client-side V1 to V2 migration", 60000);
    assert.equal(db.getRevision(), 3, "V2 migration must pass the revision check");

    await browserClick(page, "Thêm mật khẩu");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector("#pw-password"))`),
      "password editor");
    await browserInput(page, "#pw-title", "GitHub ToolNet");
    await browserInput(page, "#pw-service", "GitHub");
    await browserInput(page, "#pw-url", "https://github.example.invalid");
    await browserInput(page, "#pw-username", "synthetic-user");
    await browserInput(page, "#pw-email", "synthetic@example.invalid");
    await browserClick(page, "Tạo mật khẩu", ".generator-toggle");
    await browserSelect(page, ".generator-controls select", "passphrase");
    await browserClick(page, "Sinh");
    syntheticPassword = await waitFor(() => page.evaluate(`document.querySelector(".generator-output code")?.textContent || false`), "generated passphrase");
    syntheticPasswordVisible = syntheticPassword;
    assert.match(syntheticPassword, /^[A-Z][a-z]+(?:-[A-Z][a-z]+)*-\d{2}$/,
      "Passphrase generator must create local word strings with the requested number suffix");
    await browserClick(page, "Dùng giá trị");
    assert.equal(await page.evaluate(`document.querySelector("#pw-password")?.value`), syntheticPassword,
      "Generated password must be passed directly to the password editor");
    await browserInput(page, "#pw-password", syntheticPassword);
    await browserInput(page, "#pw-category", "Development");
    await browserInput(page, "#pw-project", "ToolNet");
    await browserInput(page, "#pw-notes", "Synthetic password note");
    const totpId = await page.evaluate(`document.querySelector("#pw-totp")?.querySelector("option:not([value=''])")?.value`);
    assert.ok(totpId, "Imported authenticator must be available as a TOTP link");
    await browserSelect(page, "#pw-totp", totpId);
    await browserClick(page, "Lưu mật khẩu");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label="Xem chi tiết GitHub"]'))`),
      "saved synthetic password item");
    assert.equal(db.getRevision(), 4, "Password creation must update the encrypted vault revision");
    assert.equal(db.getVault().includes(syntheticPassword), false,
      "Server storage must never contain a plaintext password");
    assert.equal(networkPayloads.some((body) => body.includes(syntheticPassword)), false,
      "Network payloads must never contain a plaintext password");

    await browserClick(page, "Xem chi tiết GitHub", "button[aria-label='Xem chi tiết GitHub']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Mã 2FA liên kết")`),
      "password detail with linked authenticator");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticPasswordVisible)})`),
      false, "Password must be masked when the detail view opens");
    await browserClick(page, "Hiện Mật khẩu");
    await waitFor(() => page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticPasswordVisible)})`),
      "explicitly revealed password");
    await browserClick(page, "Ẩn Mật khẩu");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticPasswordVisible)})`),
      false, "Password must be masked again after hiding");
    await browserClick(page, "Sao chép Mật khẩu");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã sao chép Mật khẩu")`),
      "explicit password copy");
    await browserClick(page, "Mở Authenticator");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.auth-workspace'))`),
      "linked authenticator opened from the password detail");
    await browserClick(page, "Đóng chi tiết", 'button[aria-label="Đóng chi tiết"]');
    await browserClick(page, "Vault");
    await browserClick(page, "Mở mật khẩu", "button[aria-label='Mở Mật khẩu']");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticPasswordVisible)})`),
      false, "Switching tabs must not keep a revealed password in the UI");

    await browserClick(page, "Quay lại kho lưu trữ");
    await browserClick(page, "Mở API Keys", "button[aria-label='Mở API Keys & Tokens']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Thêm API Key")`),
      "API key manager");
    await browserClick(page, "Thêm API Key");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector("#ak-api-key"))`),
      "API key editor");
    await browserInput(page, "#ak-title", "ToolNet Smoke Key");
    await browserInput(page, "#ak-provider", "ToolNet API");
    await browserInput(page, "#ak-key-name", "smoke-key");
    await browserClick(page, "Tạo API secret");
    await browserSelect(page, ".generator-controls select", "token");
    await browserClick(page, "Sinh");
    syntheticApiKey = await waitFor(() => page.evaluate(`document.querySelector(".generator-output code")?.textContent || false`), "generated API token");
    syntheticApiKeyVisible = syntheticApiKey;
    assert.match(syntheticApiKey, /^[A-Za-z0-9_-]{43}$/, "32 random bytes must produce a base64url API token");
    await browserClick(page, "Dùng giá trị");
    assert.equal(await page.evaluate(`document.querySelector("#ak-api-key")?.value`), syntheticApiKey,
      "Generated API secret must be passed directly to the API Key editor");
    await browserInput(page, "#ak-api-key", syntheticApiKey);
    await browserClick(page, "Thông tin OAuth bổ sung", "label");
    await browserInput(page, "#ak-access-token", "synthetic-access-token");
    await browserInput(page, "#ak-base-url", "https://api.example.invalid/v1");
    await browserInput(page, "#ak-endpoint", "https://api.example.invalid/v1/models");
    await browserSelect(page, "#ak-environment", "production");
    await browserSelect(page, "#ak-auth-type", "bearer");
    await browserInput(page, "#ak-expiration", "2030-01-01");
    await browserInput(page, "#ak-project", "ToolNet Vault");
    await browserInput(page, "#ak-notes", "Synthetic API note");
    await browserClick(page, "Lưu API Key");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label="Xem chi tiết ToolNet Smoke Key"]'))`),
      "saved synthetic API key item");
    assert.equal(db.getRevision(), 5, "API key creation must update the encrypted vault revision");
    assert.equal(db.getVault().includes(syntheticApiKey), false,
      "Server storage must never contain a plaintext API key");
    assert.equal(networkPayloads.some((body) => body.includes(syntheticApiKey)), false,
      "Network payloads must never contain a plaintext API key");

    await browserClick(page, "Xem chi tiết ToolNet Smoke Key", "button[aria-label='Xem chi tiết ToolNet Smoke Key']");
    await browserClick(page, "Thông tin nâng cao", ".item-advanced > summary");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Copy tools")`),
      "API key detail with copy tools");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticApiKeyVisible)})`),
      false, "API key must be masked when the detail view opens");
    assert.ok(await page.evaluate(`document.body.innerText.includes("Còn hạn")`),
      "Expiration tracking must show a valid status");
    await browserClick(page, "Hiện API Key");
    await waitFor(() => page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticApiKeyVisible)})`),
      "explicitly revealed API key");
    await browserClick(page, "Ẩn API Key");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticApiKeyVisible)})`),
      false, "API key must be masked again after hiding");
    await browserClick(page, "Sao chép Authorization Header");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã sao chép Authorization Header")`),
      "authorization header copy");
    await browserClick(page, "Sao chép Environment Variable");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã sao chép Environment Variable")`),
      "environment variable copy");
    await browserClick(page, "Sao chép JSON kết nối");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã sao chép JSON kết nối")`),
      "connection JSON copy");
    await browserClick(page, "Đóng chi tiết");

    await browserClick(page, "Quay lại kho lưu trữ");
    await browserClick(page, "Mở VPS & SSH", "button[aria-label='Mở VPS & SSH']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Thêm VPS")`),
      "VPS & SSH manager");
    await browserClick(page, "Thêm VPS");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector("#ssh-host"))`),
      "VPS editor");
    await browserInput(page, "#ssh-title", "ToolNet Smoke Server");
    await browserInput(page, "#ssh-server-name", "ToolNet Smoke Server");
    await browserInput(page, "#ssh-provider", "Hetzner");
    await browserInput(page, "#ssh-region", "eu-central");
    await browserInput(page, "#ssh-os", "Ubuntu");
    await browserInput(page, "#ssh-host", "203.0.113.10");
    await browserInput(page, "#ssh-ipv4", "203.0.113.10");
    await browserInput(page, "#ssh-ipv6", "2001:db8::10");
    await browserInput(page, "#ssh-port", "2222");
    await browserInput(page, "#ssh-username", "deploy");
    await browserSelect(page, "#ssh-auth-method", "both");
    await browserInput(page, "#ssh-password", syntheticSshPassword);
    await browserInput(page, "#ssh-private-key", syntheticSshPrivateKey);
    await browserInput(page, "#ssh-public-key", syntheticSshPublicKey);
    await browserInput(page, "#ssh-passphrase", syntheticSshPassphrase);
    await browserInput(page, "#ssh-next-renewal", "2030-01-01");
    await browserInput(page, "#ssh-price", "120000");
    await browserInput(page, "#ssh-currency", "VND");
    await browserInput(page, "#ssh-project", "ToolNet Vault");
    await browserClick(page, "Lưu VPS");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label="Xem chi tiết ToolNet Smoke Server"]'))`),
      "saved synthetic VPS item");
    assert.equal(db.getRevision(), 6, "VPS creation must update the encrypted vault revision");
    for (const [secret, label] of [
      [syntheticSshPassword, "SSH password"],
      [syntheticSshPrivateKey, "SSH private key"],
      [syntheticSshPassphrase, "SSH passphrase"],
    ]) {
      assert.equal(db.getVault().includes(secret), false,
        `Server storage must never contain a plaintext ${label}`);
      assert.equal(networkPayloads.some((body) => body.includes(secret)), false,
        `Network payloads must never contain a plaintext ${label}`);
    }

    await browserClick(page, "Xem chi tiết ToolNet Smoke Server", "button[aria-label='Xem chi tiết ToolNet Smoke Server']");
    await browserClick(page, "Thông tin nâng cao", ".item-advanced > summary");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("SSH Connection Tools")`),
      "VPS detail with connection tools");
    for (const [visible, label] of [
      [syntheticSshPasswordVisible, "SSH password"],
      [syntheticSshPrivateKeyVisible, "SSH private key"],
      [syntheticSshPassphraseVisible, "SSH passphrase"],
    ]) {
      assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(visible)})`),
        false, `${label} must be masked when the detail view opens`);
    }
    assert.ok(await page.evaluate(`document.body.innerText.includes("Còn hạn")`),
      "Renewal tracking must show a valid status");
    await browserClick(page, "Hiện Password");
    await waitFor(() => page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticSshPasswordVisible)})`),
      "explicitly revealed SSH password");
    await browserClick(page, "Ẩn Password");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticSshPasswordVisible)})`),
      false, "SSH password must be masked again after hiding");
    await browserClick(page, "Hiện SSH Private Key");
    await waitFor(() => page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticSshPrivateKeyVisible)})`),
      "explicitly revealed SSH private key");
    await browserClick(page, "Ẩn SSH Private Key");
    await browserClick(page, "Sao chép SSH Command");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã sao chép SSH Command")`),
      "SSH command copy");
    await browserClick(page, "Sao chép SSH Config");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã sao chép SSH Config")`),
      "SSH config copy");
    await browserClick(page, "Tải SSH Config");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã tải SSH Config")`),
      "SSH config download");
    await browserClick(page, "Đóng chi tiết");

    await browserClick(page, "Quay lại kho lưu trữ");
    await browserClick(page, "Mở Environment Variables", "button[aria-label='Mở Environment Variables']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Thêm ENV")`),
      "Environment variables manager");
    await browserClick(page, "Thêm ENV");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector(".env-variables"))`),
      "ENV editor");
    await browserInput(page, "#env-title", "ToolNet Smoke ENV");
    await browserInput(page, "#env-project-name", "ToolNet Smoke Project");
    await browserInput(page, "#env-service-name", "backend");
    await browserInput(page, "#env-filename", ".env.production");
    await browserSelect(page, "#env-environment", "production");
    await browserClick(page, "Raw", ".credential-segment button");
    await browserInput(page, "#env-raw-editor", syntheticEnvContent);
    await browserClick(page, "Áp dụng vào bản nháp");
    await browserClick(page, "Lưu ENV");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label="Xem chi tiết ToolNet Smoke ENV"]'))`),
      "saved synthetic ENV item");
    assert.equal(db.getRevision(), 7, "ENV creation must update the encrypted vault revision");
    assert.equal(db.getVault().includes(syntheticEnvSecret), false,
      "Server storage must never contain a plaintext ENV value");
    assert.equal(networkPayloads.some((body) => body.includes(syntheticEnvSecret)), false,
      "Network payloads must never contain a plaintext ENV value");

    await browserClick(page, "Xem chi tiết ToolNet Smoke ENV", "button[aria-label='Xem chi tiết ToolNet Smoke ENV']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Variables Editor")`),
      "ENV detail with variables editor");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticEnvSecret)})`),
      false, "ENV value must be masked when the detail view opens");
    await browserClick(page, "Hiện DATABASE_TOKEN");
    await waitFor(() => page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticEnvSecret)})`),
      "explicitly revealed ENV value");
    await browserClick(page, "Ẩn DATABASE_TOKEN");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticEnvSecret)})`),
      false, "ENV value must be masked again after hiding");
    await browserClick(page, "Copy toàn bộ ENV");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã sao chép toàn bộ ENV")`),
      "full ENV copy");
    await browserClick(page, "Tải .env.example an toàn");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã tải template không chứa giá trị")`),
      "safe ENV template download");
    await browserClick(page, "Đóng chi tiết");

    await browserClick(page, "Quay lại kho lưu trữ");
    await browserClick(page, "Mở Ghi chú bảo mật", "button[aria-label='Mở Ghi chú bảo mật']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Thêm ghi chú")`), "Secure Notes module");
    await browserClick(page, "Thêm ghi chú");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector("#note-content"))`), "secure note editor");
    await browserInput(page, "#note-title", "Synthetic Smoke Deployment Note");
    await browserInput(page, "#note-category", "Development");
    await browserInput(page, "#note-project", "Synthetic ToolNet");
    await browserInput(page, "#note-tags", "smoke, synthetic");
    await browserClick(page, "Markdown", ".credential-segment button");
    await browserInput(page, "#note-content", syntheticNoteContent);
    await browserClick(page, "Lưu ghi chú");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label="Xem chi tiết Synthetic Smoke Deployment Note"]'))`), "saved synthetic secure note");
    assert.equal(db.getRevision(), 8, "Secure Note creation must update the encrypted vault revision");
    assert.equal(db.getVault().includes(syntheticNoteSecret), false, "Server storage must never contain plaintext Secure Notes");
    assert.equal(networkPayloads.some((body) => body.includes(syntheticNoteSecret)), false, "Network payloads must never contain plaintext Secure Notes");
    await browserClick(page, "Xem chi tiết Synthetic Smoke Deployment Note", "button[aria-label='Xem chi tiết Synthetic Smoke Deployment Note']");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticNoteSecret)})`), false, "Secure Note must be masked by default");
    assert.equal(await page.evaluate(`Boolean(document.querySelector(".markdown-preview"))`), false, "Markdown must not render before explicit reveal");
    await browserClick(page, "Hiện nội dung ghi chú");
    await waitFor(() => page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticNoteSecret)})`), "explicitly revealed synthetic note");
    assert.equal(await page.evaluate(`Boolean(document.querySelector(".markdown-preview script, .markdown-preview img, .markdown-preview iframe"))`), false, "Markdown renderer must not create active scripts, images or frames");
    assert.equal(await page.evaluate(`Boolean(document.querySelector('.markdown-preview a[href^="javascript:"]'))`), false, "Markdown renderer must reject unsafe URLs");
    assert.equal(await page.evaluate(`window.__noteXss === true`), false, "Markdown content must not execute JavaScript");
    await browserClick(page, "Đóng chi tiết");
    await browserClick(page, "Quay lại kho lưu trữ");
    await browserClick(page, "Mở Recovery Codes", "button[aria-label='Mở Recovery Codes']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Thêm Recovery Codes")`), "Recovery Codes module");
    await browserClick(page, "Thêm Recovery Codes");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector("#recovery-bulk"))`), "Recovery Codes editor/import");
    await browserInput(page, "#recovery-title", "Synthetic Smoke Recovery Set");
    await browserInput(page, "#recovery-category", "Security");
    await browserInput(page, "#recovery-project", "Synthetic ToolNet");
    await browserInput(page, "#recovery-tags", "smoke, synthetic");
    await browserInput(page, "#recovery-provider", "GitHub");
    await browserInput(page, "#recovery-service", "GitHub");
    await browserInput(page, "#recovery-account", "synthetic-smoke-user");
    await browserInput(page, "#recovery-username", "synthetic-smoke-user");
    await browserInput(page, "#recovery-email", "synthetic-smoke@example.invalid");
    const recoveryPasswordId = await page.evaluate(`
      [...document.querySelectorAll("#recovery-password option")]
        .find((option) => option.textContent.includes("GitHub ToolNet"))?.value
    `);
    assert.ok(recoveryPasswordId, "Synthetic password item must be available for linking");
    await browserSelect(page, "#recovery-password", recoveryPasswordId);
    assert.ok(totpId, "Synthetic TOTP item must be available for linking");
    await browserSelect(page, "#recovery-totp", totpId);
    const syntheticRecoveryBulk = syntheticRecoveryCodes.join("\n");
    await browserInput(page, "#recovery-bulk", syntheticRecoveryBulk);
    await browserClick(page, "Xem trước mã");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("4 mã đã chọn")`), "local recovery import preview");
    await browserClick(page, "Xác nhận nhập mã");
    await waitFor(() => page.evaluate(`document.querySelectorAll('.recovery-draft-entry').length === 4 && document.body.innerText.includes("4 chưa sử dụng")`), "recovery codes selected for save");
    await browserClick(page, "Lưu Recovery Codes");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label="Xem chi tiết Synthetic Smoke Recovery Set"]'))`), "saved synthetic Recovery Codes");
    assert.equal(db.getRevision(), 9, "Recovery Codes creation must update the encrypted vault revision");
    for (const code of syntheticRecoveryCodes) {
      assert.equal(db.getVault().includes(code), false, "Server storage must never contain plaintext Recovery Codes");
      assert.equal(networkPayloads.some((body) => body.includes(code)), false, "Network payloads must never contain plaintext Recovery Codes");
    }
    await browserClick(page, "Xem chi tiết Synthetic Smoke Recovery Set", "button[aria-label='Xem chi tiết Synthetic Smoke Recovery Set']");
    for (const code of syntheticRecoveryCodes) assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(code)})`), false, "Recovery Codes must be masked by default");
    await browserClick(page, "Đánh dấu đã sử dụng");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã sử dụng") &&
      [...document.querySelectorAll("button")].some((button) => button.innerText.includes("Đánh dấu chưa sử dụng"))`), "Recovery Code usage tracking");
    await browserClick(page, "Đánh dấu chưa sử dụng");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Chưa sử dụng") &&
      [...document.querySelectorAll("button")].some((button) => button.innerText.includes("Đánh dấu đã sử dụng"))`), "Recovery Code undo usage state");
    await browserClick(page, "Đóng chi tiết");
    await browserClick(page, "Quay lại kho lưu trữ");
    await browserClick(page, "Mở mật khẩu", "button[aria-label='Mở Mật khẩu']");
    await browserClick(page, "Xem chi tiết GitHub", "button[aria-label='Xem chi tiết GitHub']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Recovery Codes liên kết")`), "Password detail shortcut to linked Recovery Codes");
    await browserClick(page, "Mở Recovery Codes: Synthetic Smoke Recovery Set");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Copy mã chưa sử dụng tiếp theo")`), "linked Recovery Codes detail navigation");
    await browserClick(page, "Đóng chi tiết");
    await browserClick(page, "Quay lại kho lưu trữ");

    await browserClick(page, "Mở Kho tùy chỉnh", "button[aria-label='Mở Kho tùy chỉnh']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Thêm mục tùy chỉnh")`), "Custom Items module");
    await browserClick(page, "Thêm mục tùy chỉnh");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector("#custom-template"))`), "Custom Item editor");
    await browserInput(page, "#custom-title", "Synthetic Smoke Custom Item");
    await browserInput(page, "#custom-category", "Synthetic");
    await browserSelect(page, "#custom-template", "login");
    await browserClick(page, "Áp dụng");
    await waitFor(() => page.evaluate(`document.querySelectorAll(".custom-field-editor").length === 3`), "login field template");
    const customValueIds = await page.evaluate(`[...document.querySelectorAll(".custom-field-editor [id^='custom-value-']")].map((input) => input.id)`);
    assert.equal(customValueIds.length, 3, "Login template must expose username, password and URL fields");
    await browserInput(page, `#${customValueIds[0]}`, "synthetic-custom-user");
    await browserClick(page, "Sinh giá trị");
    const syntheticCustomSecret = await page.evaluate(`document.querySelector(".custom-field-editor textarea.secret-hidden")?.value`);
    assert.ok(syntheticCustomSecret && syntheticCustomSecret.length === 20, "Custom password field should generate a secure value");
    await browserInput(page, `#${customValueIds[2]}`, "https://custom.example.invalid/login");
    await browserClick(page, "Lưu mục");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label="Xem chi tiết Synthetic Smoke Custom Item"]'))`), "saved encrypted Custom Item");
    assert.equal(db.getRevision(), 12, "Custom Item creation must update the encrypted vault revision after Recovery Codes usage updates");
    assert.equal(db.getVault().includes(syntheticCustomSecret), false, "Server storage must never contain a plaintext Custom Item secret");
    assert.equal(networkPayloads.some((body) => body.includes(syntheticCustomSecret)), false, "Network payloads must never contain a plaintext Custom Item secret");
    await browserClick(page, "Xem chi tiết Synthetic Smoke Custom Item", "button[aria-label='Xem chi tiết Synthetic Smoke Custom Item']");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticCustomSecret)})`), false, "Custom Item password fields must be masked by default");
    await browserClick(page, "Hiện Password", "button[aria-label='Hiện Password']");
    await waitFor(() => page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticCustomSecret)})`), "explicitly revealed Custom Item password");
    await browserClick(page, "Ẩn Password", "button[aria-label='Ẩn Password']");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticCustomSecret)})`), false, "Custom Item password must be masked again after hiding");
    await browserClick(page, "Đóng chi tiết");

    await browserClick(page, "Cài đặt");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.settings-index'))`), "Settings index before Dashboard");
    await browserClick(page, "Dashboard", ".unified-settings-row");
    await waitFor(() => page.evaluate(`document.querySelectorAll('.dashboard-category').length === 8`), "unlocked local dashboard");
    assert.equal(await page.evaluate(`document.querySelector('.dashboard-total strong')?.textContent`), "8", "Dashboard must count each mixed-type item exactly once");
    assert.equal(db.getRevision(), 12, "Dashboard uses the current open Vault");
    for (const secret of [syntheticCustomSecret, syntheticEnvSecret, syntheticNoteSecret, ...syntheticRecoveryCodes]) {
      assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(secret)})`), false, "Dashboard and health must not render credential plaintext");
    }
    await browserClick(page, "Tìm kiếm toàn Vault", "button[aria-label='Tìm kiếm toàn Vault']");
    const searchInput = 'input[aria-label="Tìm kiếm trong Vault"]';
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.global-search-dialog'))`), "local Global Search dialog");
    const requestsBeforeSearch = networkPayloads.length;
    await browserInput(page, searchInput, syntheticEnvSecret);
    await waitFor(() => page.evaluate(`document.querySelectorAll('.global-search-result').length === 0`), "ENV values excluded from search");
    await browserInput(page, searchInput, "DATABASE_TOKEN");
    await waitFor(() => page.evaluate(`document.querySelectorAll('.global-search-result').length === 1`), "ENV key-only search result");
    assert.equal(networkPayloads.length, requestsBeforeSearch, "Search must not send query payloads to the server");
    await browserClick(page, "ToolNet Smoke ENV", ".global-search-result");
    await waitFor(() => page.evaluate(`document.body.innerText.includes('Variables Editor')`), "search opens exact ENV detail");
    assert.equal(await page.evaluate(`document.body.innerText.includes(${JSON.stringify(syntheticEnvSecret)})`), false, "Search navigation must keep ENV values masked");
    await browserClick(page, "Đóng chi tiết");
    await browserClick(page, "Quay lại vị trí trước");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.dashboard-total'))`), "return from global-search target");
    await page.command("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await browserClick(page, "Tìm kiếm trong Vault...", ".dashboard-mobile-search");
    await waitFor(() => page.evaluate(`document.querySelector('.global-search-dialog')?.getBoundingClientRect().width <= innerWidth`), "mobile full-screen Global Search");
    assert.equal(await page.evaluate(`document.querySelector(${JSON.stringify(searchInput)})?.value`), "", "Reopening Search clears its query");
    await browserInput(page, searchInput, "Synthetic Smoke Custom");
    await waitFor(() => page.evaluate(`document.querySelectorAll('.global-search-result').length === 1`), "mobile metadata search");
    await browserClick(page, "Hủy", ".global-search-cancel");
    await page.command("Emulation.clearDeviceMetricsOverride");
    assert.equal(db.getRevision(), 12, "Dashboard and search must be read-only");

    await browserClick(page, "Cài đặt");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.settings-index'))`), "Settings index after dashboard search");
    await browserClick(page, "Sao lưu & khôi phục", ".unified-settings-row");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Xuất bản sao mã hóa")`),
      "settings tab before backup export");
    await browserClick(page, "Xuất bản sao mã hóa", "details > summary");
    await browserClick(page, "Chuẩn bị backup mới");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Backup đã sẵn sàng")`), "backup export preparation");
    await browserClick(page, "Tải file .vault");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Đã yêu cầu tải file.")`), "backup download request acknowledgment");
    const backupPath = await waitFor(async () => {
      const files = await readdir(downloadPath);
      const backup = downloadEvents.find((event) => event.filename?.endsWith(".vault"));
      // Wait for this backup's completed event and file, rather than unrelated
      // browser downloads that may still have a .crdownload suffix.
      if (!backup || !downloadEvents.some((event) => event.guid === backup.guid && event.state === "completed")) return false;
      if (!files.includes(backup.filename) || files.includes(`${backup.filename}.crdownload`)) return false;
      return join(downloadPath, backup.filename);
    }, "synthetic encrypted backup download").catch(async (cause) => {
      throw new Error(JSON.stringify({ files: await readdir(downloadPath), downloadEvents }), { cause });
    });
    await browserClick(page, "Khôi phục bản sao", "details > summary");
    await setFile(page, 'input[accept=".vault,.json"]', backupPath);
    await waitFor(() => page.evaluate(`Boolean(document.querySelector("#backup-password"))`), "backup file selection");
    await browserInput(page, "#backup-password", "Synthetic-Smoke-Password-2026!");
    const revisionBeforePreview = db.getRevision();
    await browserClick(page, "Xem trước khôi phục", "form button[type=submit]");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Bản xem trước:")`), "authenticated backup merge preview", 60000);
    assert.equal(db.getRevision(), revisionBeforePreview, "Restore preview must not commit the encrypted envelope");
    await browserClick(page, "Xác nhận khôi phục", "form button[type=submit]");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("mục trùng")`), "backup restore and duplicate handling", 60000);

    await browserClick(page, "Vault");
    await browserClick(page, "Mở mật khẩu", "button[aria-label='Mở Mật khẩu']");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label="Xem chi tiết GitHub"]'))`),
      "password preserved through encrypted backup and restore");
    await browserClick(page, "Quay lại kho lưu trữ");
    await waitFor(() => page.evaluate(`document.querySelectorAll('.vault-item-row').length >= 7`),
      "API key, VPS, ENV and Custom Item preserved through encrypted backup and restore");
    await browserClick(page, "Mở mật khẩu", "button[aria-label='Mở Mật khẩu']");
    await browserClick(page, "Xem chi tiết GitHub", "button[aria-label='Xem chi tiết GitHub']");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.item-action-menu'))`),
      "password detail after restore");
    await browserClick(page, "Xóa vĩnh viễn", ".item-action-options button");
    await waitFor(() => page.evaluate(`!document.querySelector('button[aria-label="Xem chi tiết GitHub"]')`),
      "confirmed password deletion");
    assert.equal(db.getRevision(), 13, "Password deletion must update the encrypted vault revision after Custom Item persistence");

    await browserClick(page, "Cài đặt");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.settings-index'))`), "Settings index after password deletion");
    await browserClick(page, "Truy cập ngoại tuyến", ".unified-settings-row");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Tải bản sao")`),
      "settings tab before offline snapshot");
    await browserClick(page, "Tải bản sao");
    const pwaResult = await waitFor(() => page.evaluate(`
      document.body.innerText.includes("Đã lưu bản sao mã hóa trên thiết bị này")
        ? "success"
        : document.querySelector("[role=alert]")?.innerText || false
    `), "PWA Service Worker install and encrypted offline snapshot", 30000);
    assert.equal(pwaResult, "success", `PWA offline snapshot failed: ${pwaResult}`);
    const sw = await request(`${appUrl}/vault-sw.js`, { ...baseRequest, token: validToken });
    assert.equal(sw.status, 200, "The production Service Worker must be served");
    assert.match(sw.headers["content-security-policy"] ?? "", /script-src 'self'/,
      "Service Worker must retain its standalone CSP");

    await hideInBackground(page, browserTools, pageTarget.id);
    await browserInput(page, "#master-password", "Synthetic-Smoke-Password-2026!");
    await browserClick(page, "Mở khóa");
    await waitFor(() => page.evaluate(`Boolean(!document.querySelector("#master-password") && document.querySelector(".offline-controls"))`),
      "unlock after switching back to the settings tab", 60000);

    await browserClick(page, "2FA");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.auth-workspace'))`),
      "authenticator tab after unlock");
    await page.command("Page.setInterceptFileChooserDialog", { enabled: true });
    await browserClick(page, "Quét mã QR");
    const qrPicker = page.waitEvent("Page.fileChooserOpened");
    await browserClick(page, "Chọn ảnh QR", "label.auth-file-choice");
    await qrPicker;
    await hideInBackground(page, browserTools, pageTarget.id);
    assert.equal(await page.evaluate(`Boolean(document.querySelector("#master-password"))`), true,
      "Vault must stay locked after returning from the QR image picker");

    await browserInput(page, "#master-password", "Synthetic-Smoke-Password-2026!");
    await browserClick(page, "Mở khóa");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.auth-workspace'))`),
      "unlock before switching to the backup picker", 60000);
    await browserClick(page, "Cài đặt");
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('.settings-index'))`), "Settings index before backup picker");
    await browserClick(page, "Sao lưu & khôi phục", ".unified-settings-row");
    await waitFor(() => page.evaluate(`document.body.innerText.includes("Khôi phục bản sao")`),
      "settings tab before opening the backup picker");
    await browserClick(page, "Khôi phục bản sao", "details > summary");
    const backupPicker = page.waitEvent("Page.fileChooserOpened");
    await browserClick(page, "Chọn file backup", "label.backup-file");
    await backupPicker;
    await hideInBackground(page, browserTools, pageTarget.id);
    assert.equal(await page.evaluate(`Boolean(document.querySelector("#master-password"))`), true,
      "Vault must stay locked after returning from the backup picker");

    const noCsrf = await request(`${appUrl}/api/vault`, {
      ...baseRequest,
      token: validToken,
      method: "PUT",
      headers: {
        origin: "https://attacker.example",
        "sec-fetch-site": "cross-site",
        "content-type": "application/json",
      },
      body: JSON.stringify({ expectedRevision: db.getRevision(), envelope: JSON.parse(db.getVault()) }),
    });
    assert.equal(noCsrf.status, 403, "Cross-origin API writes must be rejected");

    const currentRevision = db.getRevision();
    const validWrite = await request(`${appUrl}/api/vault`, {
      ...baseRequest,
      token: validToken,
      method: "PUT",
      headers: {
        origin: appUrl,
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
        "x-toolnet-vault-write-protocol": "2",
      },
      body: JSON.stringify({ expectedRevision: currentRevision, envelope: JSON.parse(db.getVault()) }),
    });
    assert.equal(validWrite.status, 200, "A same-origin authenticated update must succeed");
    const protocol3BeforeRollout = await request(`${appUrl}/api/vault`, {
      ...baseRequest,
      token: validToken,
      method: "PUT",
      headers: {
        origin: appUrl,
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
        "x-toolnet-vault-write-protocol": "3",
      },
      body: JSON.stringify({ expectedRevision: validWrite.revision, envelope: JSON.parse(db.getVault()) }),
    });
    assert.equal(protocol3BeforeRollout.status, 426, "Protocol 3 must remain disabled until the server minimum is explicitly raised");
    const conflict = await request(`${appUrl}/api/vault`, {
      ...baseRequest,
      token: validToken,
      method: "PUT",
      headers: {
        origin: appUrl,
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
        "x-toolnet-vault-write-protocol": "2",
      },
      body: JSON.stringify({ expectedRevision: currentRevision, envelope: JSON.parse(db.getVault()) }),
    });
    assert.equal(conflict.status, 409, "Stale API revisions must return conflict");

    for (const [protocol, label] of [["1", "Legacy V1 client"], ["garbage", "Invalid protocol"]]) {
      const rejected = await request(`${appUrl}/api/vault`, {
        ...baseRequest,
        token: validToken,
        method: "PUT",
        headers: {
          origin: appUrl,
          "sec-fetch-site": "same-origin",
          "content-type": "application/json",
          "x-toolnet-vault-write-protocol": protocol,
        },
        body: JSON.stringify({ expectedRevision: currentRevision, envelope: JSON.parse(db.getVault()) }),
      });
      assert.equal(rejected.status, 426, `${label} must be rejected while protocol minimum is 2`);
    }
    const noProtocol = await request(`${appUrl}/api/vault`, {
      ...baseRequest,
      token: validToken,
      method: "PUT",
      headers: {
        origin: appUrl,
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
      },
      body: JSON.stringify({ expectedRevision: currentRevision, envelope: JSON.parse(db.getVault()) }),
    });
    assert.equal(noProtocol.status, 426, "Missing write protocol header must be treated as legacy V1");

    // Explicit V3 rollout in this disposable fixture only, after the default-off checks.
    const projectPort = await unusedPort();
    const projectBackend = startChild(process.execPath,
      [nextBin, "start", "--hostname", "127.0.0.1", "--port", String(projectPort)], {
        detached: true, cwd: isolatedRoot,
        env: { ...runtimeEnv, VAULT_MIN_WRITE_PROTOCOL: "4", NODE_ENV: "production", NODE_OPTIONS: `--require=${fetchHook}`, NODE_EXTRA_CA_CERTS: join(tempDir, "smoke-ca.crt"), PORT: String(projectPort) },
      });
    projectBackend.stdout.resume(); projectBackend.stderr.resume();
    await waitFor(async () => {
      if (projectBackend.exitCode !== null) throw new Error("Project fixture server exited");
      try { return (await fetch(`http://127.0.0.1:${projectPort}/`)).status === 403; } catch { return false; }
    }, "isolated project fixture server");
    proxyBackendPort = projectPort;
    const beforeProtocolChecks = db.getRevision();
    for (const protocol of ["1", "2", "3"]) {
      const rejected = await request(`${appUrl}/api/vault`, {
        ...baseRequest, token: validToken, method: "PUT",
        headers: { origin: appUrl, "sec-fetch-site": "same-origin", "content-type": "application/json", "x-toolnet-vault-write-protocol": protocol },
        body: JSON.stringify({ expectedRevision: beforeProtocolChecks, envelope: JSON.parse(db.getVault()) }),
      });
      assert.equal(rejected.status, 426, `Protocol ${protocol} cannot overwrite the smart-linking Vault`);
    }
    assert.equal(db.getRevision(), beforeProtocolChecks);
    function projectFixture(mode) {
      const result = spawnSync(process.execPath, ["--import", "tsx", "scripts/project-workspace-fixture.ts"], {
        cwd: root, encoding: "utf8", input: JSON.stringify({ mode, envelope: JSON.parse(db.getVault()) }),
      });
      assert.equal(result.status, 0, `Synthetic project fixture failed: ${result.stderr}`);
      return JSON.parse(result.stdout);
    }
    const migrationFixture = projectFixture("prepare-migration");
    db.seedEnvelope(migrationFixture.envelope);
    await page.command("Page.reload", { ignoreCache: true });
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('#master-password'))`), "pre-migration fixture locked");
    await browserInput(page, "#master-password", "Synthetic-Smoke-Password-2026!");
    await browserClick(page, "Mở khóa");
    await waitFor(() => page.evaluate(`!document.querySelector('#master-password')`), "pre-migration fixture unlock", 60000);
    await browserClick(page, "Projects", ".nav-item");
    await waitFor(() => page.evaluate(`document.body.innerText.includes('Nâng cấp Vault lên V3')`), "explicit V3 upgrade available");
    const beforeMigration = db.getRevision();
    assert.equal(projectFixture("inspect").schemaVersion, 2, "Opening Projects must not auto-migrate");
    await browserClick(page, "Nâng cấp Vault lên V3", ".primary-button");
    await waitFor(() => db.getRevision() === beforeMigration + 1, "V3 upgrade commits exactly one encrypted revision", 60000);
    await waitFor(() => page.evaluate(`Boolean(document.querySelector('button[aria-label="Tạo Project"]'))`), "Project Manager enabled after migration");
    const migratedFixture = projectFixture("inspect");
    assert.equal(migratedFixture.schemaVersion, 3, "UI migration persists V3 with the existing Master Password");
    assert.equal(migratedFixture.itemCount, migrationFixture.itemCount, "UI migration preserves every item");
    assert.deepEqual(JSON.parse(db.getVault()).kdf, migrationFixture.envelope.kdf, "UI migration preserves KDF parameters and salt");
    console.log("Explicit in-app V2 to V3 upgrade: PASS (one CAS revision, unchanged items/password/KDF)");
    db.seedEnvelope(projectFixture("prepare").envelope);
    await runProjectWorkspaceSmoke({ page, browserTools, pageTargetId: pageTarget.id, db, browserInput, browserClick, browserSelect, waitFor, hideInBackground,
      inspect: () => projectFixture("inspect"), networkPayloads, dialogs,
      causeConflict: async () => { expectingProjectConflict = true; db.seedEnvelope(JSON.parse(db.getVault())); },
    });
    await waitFor(() => expectedConflictLogs === 1, "one expected browser HTTP 409 from the intentional project conflict");
    expectingProjectConflict = false;
    page.close(); browserTools.close(); stopChild(browser);

  assert.deepEqual(browserErrors, [], "Browser console and runtime errors must be empty");
  const hydrationWarnings = browserWarnings.filter((warning) => /hydration|did not match|server html/i.test(warning));
  assert.deepEqual(hydrationWarnings, [], "React hydration must not produce warnings");
  runImportExportSmoke();
  console.log("Production HTTPS security smoke: PASS");
  console.log("Verified: synthetic RSA/JWT authentication, hostname allowlist, CSP nonce rotation, hydration, QR image import, clipboard, V1 to V2 migration, password create/detail/copy/delete with TOTP linkage, API key create/detail/copy tools/expiration with masked secrets, Web Crypto passphrase and token generation with form integration, encrypted Custom Item templates/secrets/CRUD/masking and backup restore, encrypted VPS create/detail/masked SSH secrets/renewal tracking/SSH command and config tools, encrypted ENV create/detail/masked values/copy and safe template export, Secure Notes CRUD/reveal/Markdown XSS and URL policy, Recovery Codes local bulk import/preview/masking/usage state and Password/TOTP links, local Dashboard counts/revision and masked health, metadata-only Global Search without query requests, target navigation and mobile search query cleanup, no plaintext sensitive data in storage or network payloads, backup download/restore, PWA offline snapshot, tab-switch/file-picker lock, CSRF rejection, revision conflict, import/export synthetic parser and session guards, and clean browser console.");
  console.log("Database: isolated HTTPS Hrana-compatible in-memory fixture; no production database or real 2FA data used.");
}

let tls;
let isolatedRoot;
try {
  await run();
} catch (error) {
  console.error(`Production HTTPS security smoke failed: ${error instanceof Error ? error.stack : "unknown error"}`);
  process.exitCode = 1;
} finally {
  for (const child of children.reverse()) stopChild(child);
  await new Promise((resolve) => setTimeout(resolve, 500));
  for (const server of servers.reverse()) {
    await new Promise((resolve) => server.close(() => resolve()));
  }
  if (isolatedRoot) {
    await rm(isolatedRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  await rm(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
