export const AUTO_LOCK_OPTIONS = [
  0,
  60,
  300,
  900,
  1800,
  3600,
] as const;

export type AutoLockSeconds =
  (typeof AUTO_LOCK_OPTIONS)[number];

const AUTO_LOCK_KEY = "toolnet-vault-auto-lock";
const APP_SWITCH_KEY = "toolnet-vault-lock-on-switch";

const listeners = new Set<() => void>();

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

export function parseAutoLockSeconds(
  value: unknown,
): AutoLockSeconds {
  const seconds = Number(value);
  if (
    AUTO_LOCK_OPTIONS.includes(
      seconds as AutoLockSeconds,
    )
  ) {
    return seconds as AutoLockSeconds;
  }
  return 300;
}

export function parseLockOnAppSwitch(
  value: unknown,
): boolean {
  if (value === null || value === undefined) {
    return true;
  }
  return value === "true" || value === true;
}

let autoLockSeconds = parseAutoLockSeconds(
  read(AUTO_LOCK_KEY),
);

let lockOnAppSwitch = parseLockOnAppSwitch(
  read(APP_SWITCH_KEY),
);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notify() {
  listeners.forEach((listener) => listener());
}

export const subscribeAutoLock = subscribe;
export const subscribeAppSwitch = subscribe;

export function getAutoLockSnapshot(): AutoLockSeconds {
  return autoLockSeconds;
}

export function getAutoLockServerSnapshot(): AutoLockSeconds {
  return 300;
}

export function getAppSwitchSnapshot(): boolean {
  return lockOnAppSwitch;
}

export function getAppSwitchServerSnapshot(): boolean {
  return true;
}

export function setAutoLockSeconds(value: unknown): void {
  const next = parseAutoLockSeconds(value);
  if (next === autoLockSeconds) return;
  autoLockSeconds = next;
  write(AUTO_LOCK_KEY, String(next));
  notify();
}

export function setLockOnAppSwitch(
  value: unknown,
): void {
  const next = parseLockOnAppSwitch(value);
  if (next === lockOnAppSwitch) return;
  lockOnAppSwitch = next;
  write(APP_SWITCH_KEY, String(next));
  notify();
}
