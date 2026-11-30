import {
  readOfflineSnapshot,
  deleteOfflineSnapshot,
} from "../core/storage/offline-snapshot";
import { unlockVault } from "../core/crypto/master-key";
import {
  validateVaultData,
  normalizeVaultData,
} from "../core/vault/data";
import {
  getTotpItems,
} from "../core/vault/selectors/selectors";
import { generateTotp } from "../modules/authenticator/totp";
import type { AuthenticatorAccount } from "../modules/authenticator/types";

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error("Missing UI element");
  return node as T;
}

const unlockPanel = element("unlock-panel");
const accountsPanel = element("accounts-panel");
const form = element<HTMLFormElement>("unlock-form");
const password = element<HTMLInputElement>("password");
const unlockButton = element<HTMLButtonElement>("unlock-button");
const search = element<HTMLInputElement>("search");
const accounts = element("accounts");
const error = element("error");
const info = element("snapshot-info");
const copyStatus = element("copy-status");
const deleteButton = element<HTMLButtonElement>("delete-snapshot");
const deleteStatus = element("delete-status");

interface AccountView {
  account: AuthenticatorAccount;
  root: HTMLElement;
  code: HTMLElement;
  timer: HTMLElement;
  copy: HTMLButtonElement;
  step: number;
  value: string;
}

let views: AccountView[] = [];
let opened = false;
let busy = false;
let deleting = false;
let generation = 0;
let lastActivity = 0;
const AUTO_LOCK_MS = 300000;

function lock(): void {
  generation += 1;
  opened = false;
  busy = false;
  lastActivity = 0;
  // Clear detached views too, including those held by an in-flight OTP task.
  for (const view of views) {
    view.value = "";
    view.code.textContent = "";
    view.copy.disabled = true;
  }
  views = [];
  accounts.replaceChildren();
  password.value = "";
  search.value = "";
  info.textContent = "";
  error.textContent = "";
  copyStatus.textContent = "";
  unlockButton.disabled = deleting;
  unlockButton.textContent = "Mở khóa";
  accountsPanel.hidden = true;
  unlockPanel.hidden = false;
}

function canUse(): boolean {
  if (!opened) return false;
  const elapsed = Date.now() - lastActivity;
  if (document.hidden || elapsed < 0 || elapsed >= AUTO_LOCK_MS) {
    lock();
    return false;
  }
  return true;
}

async function copyCode(view: AccountView): Promise<void> {
  if (!canUse() || !view.value) return;
  const step = Math.floor(Date.now() / 1000 / view.account.period);
  if (step !== view.step) return;

  const operation = generation;
  try {
    await navigator.clipboard.writeText(view.value);
    if (operation === generation && canUse()) {
      copyStatus.textContent = "Đã sao chép OTP.";
    }
  } catch {
    if (operation === generation && canUse()) {
      copyStatus.textContent = "Không thể sao chép. Hãy đọc mã trên màn hình.";
    }
  }
}

function createAccountView(account: AuthenticatorAccount): AccountView {
  const root = document.createElement("article");
  root.className = "otp-row";
  const title = document.createElement("strong");
  title.textContent = account.issuer;
  const subtitle = document.createElement("small");
  subtitle.textContent = account.account;
  const line = document.createElement("div");
  line.className = "otp-line";
  const code = document.createElement("span");
  code.className = "otp-code";
  code.textContent = "--- ---";
  const timer = document.createElement("span");
  timer.className = "otp-time";
  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = "Sao chép";
  copy.disabled = true;
  copy.setAttribute("aria-label", `Sao chép OTP ${account.issuer}`);
  const view: AccountView = {
    account, root, code, timer, copy, step: -1, value: "",
  };
  copy.addEventListener("click", () => { void copyCode(view); });
  line.append(code, timer, copy);
  root.append(title, subtitle, line);
  accounts.append(root);
  return view;
}

function renderAccounts(items: AuthenticatorAccount[]): void {
  accounts.replaceChildren();
  views = [...items]
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) ||
      a.issuer.localeCompare(b.issuer))
    .map(createAccountView);
  if (!views.length) accounts.textContent = "Chưa có tài khoản.";
}

async function updateAccount(
  view: AccountView,
  timestamp: number,
  operation: number,
): Promise<void> {
  const { period, digits } = view.account;
  const seconds = Math.floor(timestamp / 1000);
  const step = Math.floor(seconds / period);
  view.timer.textContent = `${period - (seconds % period)}s`;
  if (step === view.step) return;
  view.step = step;
  view.value = "";
  view.copy.disabled = true;
  view.code.textContent = "—";
  try {
    const result = await generateTotp(view.account, timestamp);
    if (
      operation !== generation ||
      !canUse() ||
      view.step !== step ||
      Math.floor(Date.now() / 1000 / period) !== step
    ) return;

    view.value = result.code;
    const half = digits / 2;
    view.code.textContent = result.code.slice(0, half) + " " + result.code.slice(half);
    view.copy.disabled = false;
  } catch {
    if (operation === generation && canUse() && view.step === step) {
      view.code.textContent = "Lỗi OTP";
    }
  }
}

function tick(): void {
  if (!canUse()) return;
  const timestamp = Date.now();
  for (const view of views) {
    void updateAccount(view, timestamp, generation);
  }
}

async function unlock(masterPassword: string): Promise<void> {
  if (busy || deleting || opened || document.hidden || !masterPassword) return;
  const operation = ++generation;
  busy = true;
  error.textContent = "";
  deleteStatus.textContent = "";
  unlockButton.disabled = true;
  unlockButton.textContent = "Đang mở khóa...";
  try {
    const snapshot = await readOfflineSnapshot();
    if (operation !== generation) return;
    if (!snapshot) {
      throw new Error(
        "Chưa có bản sao ngoại tuyến. Hãy kết nối Internet và tải bản sao trong Vault.",
      );
    }
    const session = await unlockVault(masterPassword, snapshot.vault.envelope);
    if (operation !== generation || document.hidden) return;
    validateVaultData(session.data);
    const data = typeof session.data === "object" && session.data !== null &&
      (session.data as { version?: unknown }).version === 3
      ? session.data as import("@/core/vault/schema/types").VaultDataV3
      : normalizeVaultData(session.data);
    opened = true;
    lastActivity = Date.now();
    info.textContent = "Bản sao ngày " +
      new Date(snapshot.savedAt).toLocaleString("vi-VN") +
      " · Revision " + snapshot.vault.revision +
      " · Chỉ hiển thị Authenticator; bản sao mã hóa chứa toàn bộ dữ liệu Vault.";
    renderAccounts(getTotpItems(data));
    unlockPanel.hidden = true;
    accountsPanel.hidden = false;
    tick();
  } catch (cause) {
    if (operation !== generation) return;
    error.textContent = cause instanceof Error ? cause.message : "Không thể mở Vault.";
  } finally {
    if (operation === generation) {
      busy = false;
      unlockButton.disabled = false;
      unlockButton.textContent = "Mở khóa";
    }
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = password.value;
  password.value = "";
  void unlock(value);
});
element("lock-button").addEventListener("click", lock);
deleteButton.addEventListener("click", () => {
  if (deleting || !window.confirm(
    "Xóa bản sao ngoại tuyến khỏi thiết bị này? Dữ liệu Turso không bị ảnh hưởng.",
  )) return;
  deleting = true;
  lock();
  deleteButton.disabled = true;
  void deleteOfflineSnapshot()
    .then(() => { deleteStatus.textContent = "Đã xóa bản sao ngoại tuyến."; })
    .catch(() => { deleteStatus.textContent = "Không thể xóa bản sao ngoại tuyến."; })
    .finally(() => {
      deleting = false;
      deleteButton.disabled = false;
      unlockButton.disabled = false;
    });
});
search.addEventListener("input", () => {
  if (!canUse()) return;
  const keyword = search.value.trim().toLowerCase();
  for (const view of views) {
    view.root.hidden = ![
      view.account.issuer, view.account.account, view.account.category,
    ].some((value) => value.toLowerCase().includes(keyword));
  }
});
function activity(): void {
  if (canUse()) lastActivity = Date.now();
}
window.addEventListener("pointerdown", activity);
window.addEventListener("keydown", activity);
window.addEventListener("pagehide", lock);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) lock();
});
window.setInterval(tick, 250);
