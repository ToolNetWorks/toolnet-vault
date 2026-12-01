import { CheckCircle2, Cloud, LockKeyhole, Mail } from "lucide-react";

import { SettingsRow } from "./settings-row";

interface Props {
  email?: string;
  preview: boolean;
  vaultOpen: boolean;
}
export function AccountSettings({
  email,
  preview,
  vaultOpen,
}: Props) {
  const accountEmail = preview ? "Chế độ xem trước" : email ?? "Chưa xác định";
  const accessStatus = preview
    ? "Không áp dụng trong chế độ xem trước"
    : "Phiên Cloudflare Access đang hoạt động";

  return (
    <div className="settings-detail-stack">
      <p className="settings-detail-intro">
        Thông tin phiên đăng nhập hiện tại. Vault không hiển thị token hoặc dữ liệu xác thực nội bộ.
      </p>
      <div className="settings-group-surface">
        <SettingsRow
          icon={Mail}
          label="Email tài khoản"
          description="Được cung cấp bởi phiên Access hiện tại"
          value={accountEmail}
        />
        <SettingsRow
          icon={Cloud}
          label="Cloudflare Access"
          description={accessStatus}
          value={preview ? "—" : "Đang hoạt động"}
        />
        <SettingsRow
          icon={CheckCircle2}
          label="Phương thức đăng nhập"
          description="Vault chỉ biết phiên đã được Access xác thực"
          value={preview ? "—" : "Cloudflare Access"}
        />
        <SettingsRow
          icon={LockKeyhole}
          label="Trạng thái Vault"
          description="Trạng thái dữ liệu cục bộ trong phiên này"
          value={vaultOpen ? "Đã mở khóa" : "Đã khóa"}
        />
      </div>
    </div>
  );
}
