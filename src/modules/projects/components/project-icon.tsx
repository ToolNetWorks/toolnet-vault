import type { CSSProperties } from "react";
import { Bot, Box, BriefcaseBusiness, Cloud, Code2, Database, Film, FolderClosed, Globe, Server, Shield, Smartphone, Terminal } from "lucide-react";

export const PROJECT_ICONS = { folder: FolderClosed, code: Code2, server: Server, database: Database, bot: Bot, globe: Globe, shield: Shield, cloud: Cloud, terminal: Terminal, film: Film, smartphone: Smartphone, briefcase: BriefcaseBusiness, box: Box };
export const PROJECT_ICON_OPTIONS = [
  { value: "folder", label: "Thư mục" }, { value: "code", label: "Mã nguồn" },
  { value: "server", label: "Máy chủ" }, { value: "database", label: "Cơ sở dữ liệu" },
  { value: "bot", label: "Trợ lý" }, { value: "globe", label: "Toàn cầu" },
  { value: "shield", label: "Bảo mật" }, { value: "cloud", label: "Đám mây" },
  { value: "terminal", label: "Dòng lệnh" }, { value: "film", label: "Video" },
  { value: "smartphone", label: "Điện thoại" }, { value: "briefcase", label: "Công việc" },
] as const;
export const PROJECT_COLORS = ["", "#5b9cf5", "#58b98b", "#e8a357", "#b18cf5", "#ef767a"];
export const PROJECT_COLOR_LABELS = ["Trung tính", "Xanh dương", "Xanh lá", "Cam", "Tím", "Đỏ"];

export function ProjectIcon({ icon, color }: { icon: string; color?: string }) {
  const Icon = PROJECT_ICONS[icon as keyof typeof PROJECT_ICONS] ?? FolderClosed;
  // Validation already accepts arbitrary icon strings and six/eight-digit hex.
  // Keep unknown legacy identifiers and colors intact when editing.
  const accent = color && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(color) ? color : undefined;
  return <span className="project-icon" style={{ "--project-accent": accent } as CSSProperties}><Icon size={22} aria-hidden="true" /></span>;
}
