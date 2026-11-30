// Isolated synthetic metadata fixture for Project UI screenshots; never included in app routes.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { FolderClosed, LockKeyhole, Settings, ShieldCheck, Vault } from "lucide-react";
import { ProjectWorkspace, type ProjectLocation } from "../src/modules/projects/components/project-workspace";
import type { useVault } from "../src/core/vault/use-vault";
import type { NewProject, Project, ProjectPatch, ServiceGroup, VaultDataV3 } from "../src/core/vault/schema/types";
import "../src/app/globals.css";

const timestamp = 1796083200000;
const projects: Project[] = [
  { id: "project-main", name: "ToolNet Service Bot", icon: "shield", color: "", description: "Synthetic project detail fixture description.", pinned: true, favorite: true, archived: false, createdAt: timestamp, updatedAt: timestamp },
  { id: "project-shared", name: "ToolNet Operations", icon: "server", color: "", description: "", pinned: false, favorite: false, archived: false, createdAt: timestamp, updatedAt: timestamp - 1 },
];
const common = { category: "", project: "", tags: [] as string[], favorite: false, createdAt: timestamp, updatedAt: timestamp };
const items: VaultDataV3["items"] = [
  { ...common, id: "item-github", type: "password", title: "GitHub Account", serviceName: "GitHub", websiteUrl: "", username: "fixture@example.test", email: "", password: "", notes: "" },
  { ...common, id: "item-github-pat", type: "api_key", title: "Personal Access Token", provider: "GitHub", keyName: "PAT", apiKey: "", environment: "production" },
  { ...common, id: "item-neon-account", type: "password", title: "Neon Production Account", serviceName: "Neon", websiteUrl: "", username: "", email: "", password: "", notes: "" },
  { ...common, id: "item-neon-env", type: "environment", title: "DATABASE_URL", projectName: "ToolNet Service Bot", environment: "production", filename: ".env.production", rawContent: "NODE_ENV=production", notes: "", serviceName: "Neon" },
  { ...common, id: "item-neon-api", type: "api_key", title: "Neon API Key", provider: "Neon", keyName: "Project key", apiKey: "", environment: "production" },
  { ...common, id: "item-neon-dev", type: "password", title: "Neon Development Account", serviceName: "Neon", websiteUrl: "", username: "", email: "", password: "", notes: "" },
  { ...common, id: "item-cloudflare", type: "password", title: "Cloudflare Account", serviceName: "Cloudflare", websiteUrl: "", username: "", email: "", password: "", notes: "" },
  { ...common, id: "item-cloudflare-token", type: "api_key", title: "Cloudflare API Token", provider: "Cloudflare", keyName: "Deploy token", apiKey: "", environment: "production" },
  { ...common, id: "item-cloudflare-otp", type: "totp", title: "Cloudflare Authenticator", issuer: "Cloudflare", account: "fixture@example.test", secret: "", algorithm: "SHA-1", digits: 6, period: 30 },
  { ...common, id: "item-vps", type: "ssh", title: "VPS Singapore", serverName: "VPS Singapore", host: "192.0.2.21", port: 22, username: "fixture", password: "", privateKey: "", publicKey: "", passphrase: "", provider: "Ubuntu", region: "Singapore", notes: "" },
  { ...common, id: "item-note", type: "secure_note", title: "Deployment runbook", content: "Synthetic note contents stay private in lists.", format: "plaintext" },
  { ...common, id: "item-long", type: "password", title: "A very long credential name to verify truncation on narrow phone screens", serviceName: "Custom Provider", websiteUrl: "", username: "", email: "", password: "", notes: "" },
];
const groups: ServiceGroup[] = [
  { id: "group-github-personal", name: "GitHub Personal", provider: "GitHub", projectIds: ["project-main"], createdAt: timestamp, updatedAt: timestamp },
  { id: "group-neon-production", name: "Neon Production", provider: "Neon", projectIds: ["project-main"], createdAt: timestamp, updatedAt: timestamp },
  { id: "group-neon-development", name: "Neon Development", provider: "Neon", projectIds: ["project-main"], createdAt: timestamp, updatedAt: timestamp },
  { id: "group-cloudflare", name: "Cloudflare Production", provider: "Cloudflare", projectIds: ["project-main"], createdAt: timestamp, updatedAt: timestamp },
  { id: "group-vps", name: "VPS Singapore", provider: "Ubuntu", projectIds: ["project-main"], createdAt: timestamp, updatedAt: timestamp },
];
const membershipIds = items.filter((item) => item.id !== "item-note").map((item) => item.id);
const initial: VaultDataV3 = {
  version: 3,
  projects,
  items,
  memberships: [...membershipIds.map((itemId) => ({ itemId, projectId: "project-main" })), { itemId: "item-github", projectId: "project-shared" }],
  relationships: [],
  serviceGroups: groups,
  serviceMemberships: [
    ...["item-github", "item-github-pat"].map((itemId) => ({ itemId, groupId: "group-github-personal" })),
    ...["item-neon-account", "item-neon-env", "item-neon-api"].map((itemId) => ({ itemId, groupId: "group-neon-production" })),
    { itemId: "item-neon-dev", groupId: "group-neon-development" },
    ...["item-cloudflare", "item-cloudflare-token", "item-cloudflare-otp"].map((itemId) => ({ itemId, groupId: "group-cloudflare" })),
    { itemId: "item-vps", groupId: "group-vps" },
  ],
};

function Fixture() {
  const params = new URLSearchParams(location.search);
  const emptyIndex = params.has("empty");
  const projectDetail = params.get("detail") === "empty" ? "project-main" : params.get("detail");
  const [data, setData] = useState<VaultDataV3>(emptyIndex ? { version: 3, projects: [], items: [], memberships: [], relationships: [], serviceGroups: [], serviceMemberships: [] } : params.get("detail") === "empty" ? { ...initial, items: [], memberships: [], serviceMemberships: [] } : initial);
  const [where, setWhere] = useState<ProjectLocation>({ projectId: projectDetail, unassigned: false });
  const updateProject = async (id: string, patch: ProjectPatch) => { setData((current) => ({ ...current, projects: current.projects.map((project) => project.id === id ? { ...project, ...patch } : project) })); return true; };
  const getItemProjects = (id: string) => data.projects.filter((project) => data.memberships.some((membership) => membership.itemId === id && membership.projectId === project.id));
  const changeProjectItems = async (projectId: string, add: readonly string[], remove: readonly string[] = []) => {
    setData((current) => ({ ...current, memberships: [...current.memberships.filter((entry) => entry.projectId !== projectId || !remove.includes(entry.itemId)), ...add.filter((id) => !current.memberships.some((entry) => entry.projectId === projectId && entry.itemId === id)).map((itemId) => ({ projectId, itemId }))] })); return true;
  };
  const changeServiceItems = async (groupId: string, add: readonly string[], remove: readonly string[] = []) => {
    setData((current) => {
      const group = current.serviceGroups?.find((entry) => entry.id === groupId);
      if (!group) return current;
      let memberships = current.memberships;
      for (const projectId of group.projectIds) memberships = [...memberships.filter((entry) => entry.projectId !== projectId || !remove.includes(entry.itemId)), ...add.filter((id) => !memberships.some((entry) => entry.projectId === projectId && entry.itemId === id)).map((itemId) => ({ projectId, itemId }))];
      return { ...current, memberships, serviceMemberships: [...(current.serviceMemberships ?? []).filter((entry) => entry.groupId !== groupId || !remove.includes(entry.itemId)), ...add.filter((id) => !current.serviceMemberships?.some((entry) => entry.groupId === groupId && entry.itemId === id)).map((itemId) => ({ groupId, itemId }))] };
    }); return true;
  };
  const saveServiceGroup = async (input: Pick<ServiceGroup, "name" | "provider" | "projectIds">, id?: string) => {
    const existing = data.serviceGroups?.find((group) => group.id === id);
    const group: ServiceGroup = { ...input, id: existing?.id ?? crypto.randomUUID(), createdAt: existing?.createdAt ?? timestamp, updatedAt: timestamp };
    setData((current) => ({ ...current, serviceGroups: [...(current.serviceGroups ?? []).filter((entry) => entry.id !== group.id), group] })); return true;
  };
  const vault = {
    data, busy: false, v3WriteEnabled: true, smartLinkingWriteEnabled: true, canUse: () => true,
    createProject: async (input: NewProject) => { setData((current) => ({ ...current, projects: [...current.projects, { ...input, id: crypto.randomUUID(), createdAt: timestamp, updatedAt: timestamp }] })); return true; },
    updateProject, archiveProject: (id: string, archived: boolean) => updateProject(id, { archived }),
    deleteProject: async (id: string) => { setData((current) => ({ ...current, projects: current.projects.filter((project) => project.id !== id), memberships: current.memberships.filter((entry) => entry.projectId !== id) })); return true; },
    getProjects: () => data.projects, getItemProjects, getItemById: (id: string) => data.items.find((item) => item.id === id),
    getTotpItems: () => data.items.filter((item) => item.type === "totp"), getItemsByType: (type: string) => data.items.filter((item) => item.type === type),
    changeProjectItems, changeServiceItems, saveServiceGroup,
    deleteServiceGroup: async (id: string) => { setData((current) => ({ ...current, serviceGroups: current.serviceGroups?.filter((entry) => entry.id !== id), serviceMemberships: current.serviceMemberships?.filter((entry) => entry.groupId !== id) })); return true; },
    toggleFavorite: async (id: string) => { setData((current) => ({ ...current, items: current.items.map((item) => item.id === id ? { ...item, favorite: !item.favorite } : item) })); return true; },
    commit: async (next: VaultDataV3) => { setData(next); return true; },
  } as unknown as ReturnType<typeof useVault>;
  const nav = [{ label: "Projects", icon: FolderClosed }, { label: "2FA", icon: ShieldCheck }, { label: "Vault", icon: Vault }, { label: "Cài đặt", icon: Settings }];
  return <div className="app-shell">
    <aside className="sidebar"><div className="brand"><div className="brand-icon"><Vault size={24} /></div><div><strong>ToolNet</strong><span>Vault</span></div><span className="brand-chevron">PERSONAL</span></div><nav className="navigation"><span className="nav-heading">WORKSPACE</span>{nav.map((entry, index) => <button key={entry.label} className={`nav-item${index === 0 ? " active" : ""}`}><entry.icon size={19} /><span>{entry.label}</span></button>)}</nav><div className="sidebar-footer"><LockKeyhole size={18} /><span>Fixture only</span></div></aside>
    <main className="workspace"><header className="topbar"><span>Projects</span><span className="access-status">Synthetic fixture</span></header><section className="content"><ProjectWorkspace vault={vault} location={where} onLocation={setWhere} onBack={() => setWhere({ projectId: null, unassigned: false })} /></section></main>
    <nav className="mobile-navigation">{nav.map((entry, index) => <button key={entry.label} className={index === 0 ? "active" : ""}><entry.icon size={22} /><span>{entry.label}</span></button>)}</nav>
  </div>;
}

createRoot(document.getElementById("root")!).render(<Fixture />);
