/** A pending clipboard write may finish after a lock; never report success for that session. */
export async function copyCredential(value: string, canUse: () => boolean, generation?: () => number): Promise<boolean> {
  if (!value || !canUse()) return false;
  const started = generation?.();
  try {
    await navigator.clipboard.writeText(value);
    return canUse() && (!generation || generation() === started);
  } catch { return false; }
}
