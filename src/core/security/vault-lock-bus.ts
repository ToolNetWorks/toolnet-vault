/**
 * Cross-tab lock signalling. Carries no vault data — only a "lock now" signal.
 * BroadcastChannel is used where available, with a non-sensitive localStorage
 * sentinel as a fallback for older Safari/PWA contexts.
 */

type Listener = () => void;

const CHANNEL_NAME = "toolnet-vault-lock";
const STORAGE_KEY = "toolnet-vault-lock-signal";

const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;
let initialized = false;
let receiving = false;

function notify(): void {
  listeners.forEach((listener) => listener());
}

function ensureInitialized(): void {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  try {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = () => {
      receiving = true;
      try {
        notify();
      } finally {
        receiving = false;
      }
    };
  } catch {
    channel = null;
  }

  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    receiving = true;
    try {
      notify();
    } finally {
      receiving = false;
    }
  });
}

export function subscribeVaultLock(listener: Listener): () => void {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function broadcastVaultLock(): void {
  if (receiving || typeof window === "undefined") return;
  ensureInitialized();
  try {
    channel?.postMessage("lock");
  } catch {
    // Channel may be closed; the storage fallback still applies.
  }
  try {
    const signal = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    window.localStorage.setItem(STORAGE_KEY, signal);
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be disabled; other tabs will rely on the channel.
  }
}
