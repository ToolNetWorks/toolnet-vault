import { generateTotp } from "../totp";
import type { TotpOptions } from "../types";
import { otpStep } from "./presentation";

export type CopyOtpResult = "copied" | "locked" | "clipboard-error" | "expired";
/** Check the live session and time step on both sides of each asynchronous operation. */
export async function copyCurrentOtp(options: TotpOptions, guard: { canUse: () => boolean; generation: () => number; sample?: { code: string; step: number } }, dependencies = { now: Date.now, generate: generateTotp, write: (code: string) => navigator.clipboard.writeText(code) }): Promise<CopyOtpResult> {
  const generation = guard.generation();
  const valid = () => guard.canUse() && guard.generation() === generation;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!valid()) return "locked";
    const now = dependencies.now();
    const step = otpStep(now, options.period);
    if (attempt === 0 && guard.sample?.step === step) {
      // Invoke clipboard synchronously from the click handler while transient
      // user activation is still available.
      try { await dependencies.write(guard.sample.code); } catch { return valid() ? "clipboard-error" : "locked"; }
      if (!valid()) return "locked";
      if (step === otpStep(dependencies.now(), options.period)) return "copied";
      continue;
    }
    const result = await dependencies.generate(options, now);
    if (!valid()) return "locked";
    if (step !== otpStep(dependencies.now(), options.period)) continue;
    try { await dependencies.write(result.code); } catch { return valid() ? "clipboard-error" : "locked"; }
    if (!valid()) return "locked";
    if (step === otpStep(dependencies.now(), options.period)) return "copied";
    // A boundary crossed while the OS accepted the write: replace with the new cycle.
  }
  return "expired";
}
