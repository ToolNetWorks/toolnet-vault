import type { RecoveryCode } from "@/core/vault/schema/types";
export { copyPlaintext, downloadPlaintext } from "@/modules/secure-notes/utils/secure-note-export";

export const RECOVERY_INDEPENDENT_WARNING = "Không nên lưu bộ mã khôi phục dùng để truy cập chính Cloudflare Access, tài khoản Google quản trị hoặc ToolNet Vault chỉ trong Vault. Cần giữ ít nhất một bản khôi phục độc lập bên ngoài Vault để tránh bị khóa ngoài hệ thống.";

export function recoveryExportText(codes: readonly RecoveryCode[], unusedOnly = false): string {
  return codes.filter((entry) => !unusedOnly || !entry.used).map((entry) => entry.code).join("\n");
}
