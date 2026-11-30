import { Box, BriefcaseBusiness, Code2, FolderClosed, Globe, Server } from "lucide-react";

export const PROJECT_ICONS = { folder: FolderClosed, code: Code2, globe: Globe, server: Server, briefcase: BriefcaseBusiness, box: Box };
export const PROJECT_COLORS = ["", "#737373", "#a3a3a3", "#525252", "#78716c", "#71717a"];

export function ProjectIcon({ icon, color }: { icon: string; color?: string }) {
  const Icon = PROJECT_ICONS[icon as keyof typeof PROJECT_ICONS] ?? FolderClosed;
  return <span className="project-icon" style={{ borderColor: color || undefined }}><Icon size={20} aria-hidden="true" /></span>;
}
