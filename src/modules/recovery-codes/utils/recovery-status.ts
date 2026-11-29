import type { RecoveryCode } from "@/core/vault/schema/types";

export function recoveryStatus(codes: readonly RecoveryCode[]) {
  const remaining = codes.filter((code) => !code.used).length;
  return { total: codes.length, remaining, used: codes.length - remaining,
    level: remaining === 0 ? "empty" : remaining <= 3 ? "low" : "enough",
    label: remaining === 0 ? "Đã dùng hết mã" : remaining <= 3 ? "Còn ít mã" : "Còn đủ mã" };
}

export function nextUnusedCode(codes: readonly RecoveryCode[]): RecoveryCode | undefined {
  return codes.find((code) => !code.used);
}
