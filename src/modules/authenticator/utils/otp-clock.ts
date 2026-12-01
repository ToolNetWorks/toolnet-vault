// A single, second-aligned clock for all mounted OTP displays. No credentials.
const listeners = new Set<() => void>();
let timestamp = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
function tick() {
  if (timer !== undefined) clearTimeout(timer);
  timestamp = document.hidden ? 0 : Date.now();
  for (const listener of listeners) listener();
  timer = document.hidden || !listeners.size ? undefined : setTimeout(tick, 1000 - Date.now() % 1000 + 8);
}
export function subscribeOtpClock(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    window.addEventListener("pageshow", tick);
    tick();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined; timestamp = 0;
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
      window.removeEventListener("pageshow", tick);
    }
  };
}
export const getOtpClock = () => timestamp;
export const getServerOtpClock = () => 0;
