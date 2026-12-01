import { ExternalLink, GitBranch, Info, ShieldCheck } from "lucide-react";

import { SettingsRow } from "./settings-row";

interface Props {
  version: string;
}

const repositoryUrl = "https://github.com/ToolNetWorks/toolnet-vault";

export function AppInfoSettings({ version }: Props) {
  return (
    <div className="settings-detail-stack">
      <div className="about-hero">
        <span className="about-logo"><Info size={22} aria-hidden="true" /></span>
        <div><h2>ToolNet Vault</h2><p>Kho lưu trữ cá nhân mã hóa phía trình duyệt.</p></div>
      </div>
      <div className="settings-group-surface">
        <SettingsRow icon={Info} label="Phiên bản" value={`v${version}`} />
        <a className="settings-row unified-settings-row" href={repositoryUrl} rel="noreferrer" target="_blank">
          <span className="settings-row-icon"><GitBranch size={18} aria-hidden="true" /></span>
          <span className="settings-row-copy"><strong>GitHub Repository</strong><small>Mã nguồn và tài liệu phát hành</small></span>
          <ExternalLink size={17} aria-hidden="true" />
        </a>
        <SettingsRow icon={ShieldCheck} label="Mã hóa dữ liệu" description="Khóa được tạo trên thiết bị; máy chủ chỉ nhận dữ liệu đã mã hóa" value="Phía trình duyệt" />
      </div>
      <section className="settings-note-block">
        <h2>Giới hạn bảo mật quan trọng</h2>
        <p>Master Password không thể khôi phục. Quick Unlock chỉ là cấu hình cục bộ theo trình duyệt và không thay thế Cloudflare Access.</p>
        <p>Offline snapshot và file backup không thể bị thu hồi từ xa. Ứng dụng chưa được kiểm toán độc lập.</p>
      </section>
      <a className="text-button" href={`${repositoryUrl}/releases`} rel="noreferrer" target="_blank">Release Notes <ExternalLink size={15} aria-hidden="true" /></a>
    </div>
  );
}
