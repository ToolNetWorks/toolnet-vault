// Isolated visual fixture: synthetic metadata only, never imported by the app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { FolderClosed, LockKeyhole, Settings, ShieldCheck, Vault } from "lucide-react";
import { ProjectWorkspace, type ProjectLocation } from "../src/modules/projects/components/project-workspace";
import type { useVault } from "../src/core/vault/use-vault";
import type { NewProject, ProjectPatch, VaultDataV3 } from "../src/core/vault/schema/types";
import "../src/app/globals.css";

const empty = new URLSearchParams(location.search).has("empty");
const timestamp = 1796083200000;
const projects = [
  { name: "ToolNet Vault", icon: "shield", color: "#5b9cf5", pinned: true },
  { name: "Studio sáng tạo", icon: "film", color: "#b18cf5", pinned: true },
  { name: "Hạ tầng & triển khai", icon: "server", color: "#58b98b", pinned: false },
  { name: "Ứng dụng di động", icon: "smartphone", color: "#e8a357", pinned: false },
  { name: "Một dự án có tên rất dài để kiểm tra bố cục trên iPhone", icon: "code", color: "", pinned: false },
].map((project, index) => ({ ...project, id: `project-${index}`, description: "Mô tả dự án mẫu dùng để kiểm tra giao diện.", favorite: index === 0, archived: false, createdAt: timestamp, updatedAt: timestamp - index }));
const items: VaultDataV3["items"] = ["GitHub", "Cloudflare", "Vercel", "GitHub", "Cloudflare", "Vercel"].map((serviceName, index) => ({ id: `item-${index}`, type: "password", title: `Tài khoản mẫu ${index}`, serviceName, websiteUrl: "", username: "", email: "", password: "", notes: "", category: "", project: "", tags: [], favorite: false, createdAt: timestamp, updatedAt: timestamp }));

function Fixture() {
  const [data, setData] = useState<VaultDataV3>({ version: 3, projects: empty ? [] : projects, items: empty ? [] : items, memberships: empty ? [] : items.slice(0, 5).map((item, index) => ({ itemId: item.id, projectId: `project-${index < 3 ? 0 : index - 2}` })), relationships: [] });
  const [where, setWhere] = useState<ProjectLocation>({ projectId: null, unassigned: false });
  const update = async (id: string, patch: ProjectPatch) => { setData((current) => ({ ...current, projects: current.projects.map((project) => project.id === id ? { ...project, ...patch } : project) })); return true; };
  const vault = {
    data, busy: false, v3WriteEnabled: true, canUse: () => true,
    createProject: async (input: NewProject) => { setData((current) => ({ ...current, projects: [...current.projects, { ...input, id: crypto.randomUUID(), createdAt: timestamp, updatedAt: timestamp }] })); return true; },
    updateProject: update, archiveProject: (id: string, archived: boolean) => update(id, { archived }),
    deleteProject: async (id: string) => { setData((current) => ({ ...current, projects: current.projects.filter((project) => project.id !== id) })); return true; },
    getItemProjects: () => [],
  } as unknown as ReturnType<typeof useVault>;
  const nav = [{ label: "Projects", icon: FolderClosed }, { label: "2FA", icon: ShieldCheck }, { label: "Vault", icon: Vault }, { label: "Cài đặt", icon: Settings }];
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-icon"><Vault size={24} /></div><div><strong>ToolNet</strong><span>Vault</span></div><span className="brand-chevron">PERSONAL</span></div><nav className="navigation"><span className="nav-heading">WORKSPACE</span>{nav.map((entry, index) => <button key={entry.label} className={`nav-item${index === 0 ? " active" : ""}`}><entry.icon size={19} /><span>{entry.label}</span></button>)}</nav><div className="sidebar-footer"><LockKeyhole size={18} /><span>Vault mẫu</span></div></aside>
    <main className="workspace"><header className="topbar"><span>Projects</span><span className="access-status">Access verified</span></header><section className="content"><ProjectWorkspace vault={vault} location={where} onLocation={setWhere} onBack={() => setWhere({ projectId: null, unassigned: false })} /></section></main>
    <nav className="mobile-navigation">{nav.map((entry, index) => <button key={entry.label} className={index === 0 ? "active" : ""}><entry.icon size={22} /><span>{entry.label}</span></button>)}</nav>
  </div>;
}

createRoot(document.getElementById("root")!).render(<Fixture />);
