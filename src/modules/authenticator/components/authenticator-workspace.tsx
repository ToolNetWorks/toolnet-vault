"use client";

import { GlobalSearchButton } from "@/components/vault/global-search-button";
import "./authenticator.css";
import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, FolderClosed, KeyRound, Plus, ScanLine, Search, ShieldCheck, SlidersHorizontal, Star, Upload, X } from "lucide-react";
import type { useVault } from "@/core/vault/use-vault";
import type { TotpItem, VaultDataWithItems } from "@/core/vault/schema/types";
import { removeAccount, upsertAccount } from "@/core/vault/data";
import { changeProjectItems } from "@/core/vault/projects/workspace";
import { changeServiceItems } from "@/core/vault/services/operations";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { useItemLinks } from "@/components/vault/link-context";
import { ProjectItem } from "@/modules/projects/components/project-item";
import { ProjectFilterGroup } from "@/modules/projects/components/project-filter-group";
import type { DashboardAction } from "@/modules/dashboard/components/dashboard-workspace";
import { authenticatorProvider, filterAuthenticators, type AuthenticatorFilters } from "../utils/presentation";
import { prepareImport } from "../import/deduplicate";
import { AccountRow } from "./account-row";
import { AccountForm } from "./account-form";
import { AccountDetail } from "./account-detail";
import { ImportPanel } from "./import-panel";

type Vault = ReturnType<typeof useVault>;
export function AuthenticatorEmpty({ searching = false, onScan, onManual, onReset }: { searching?: boolean; onScan?: () => void; onManual?: () => void; onReset?: () => void }) {
  return <div className="auth-empty"><div className="auth-empty-icon"><ShieldCheck size={34} strokeWidth={1.3} /></div><h2>{searching ? "Không tìm thấy tài khoản" : "Chưa có mã xác thực"}</h2><p>{searching ? "Thử từ khóa khác hoặc điều chỉnh bộ lọc." : "Thêm tài khoản để nhận mã xác thực ngay tại đây."}</p>{searching ? <button type="button" className="secondary-button" onClick={onReset}>Xóa bộ lọc</button> : <div><button type="button" className="primary-button" disabled={!onScan} onClick={onScan}><ScanLine size={18} />Quét mã QR</button><button type="button" className="auth-text-button" disabled={!onManual} onClick={onManual}>Nhập khóa thiết lập</button></div>}</div>;
}
export function AuthenticatorWorkspace({ data, vault, initialAccountId, initialAction }: { data: VaultDataWithItems; vault: Vault; initialAccountId?: string; initialAction?: DashboardAction }) {
  const links = useItemLinks();
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<AuthenticatorFilters>({});
  const [filterSheet, setFilterSheet] = useState<"projects" | "all" | null>(null);
  const [add, setAdd] = useState(initialAction === "create");
  const [importMode, setImportMode] = useState<"scan" | "sources" | null>(initialAction === "import" ? "sources" : null);
  const [editor, setEditor] = useState<{ id?: string; editing: boolean } | null>(initialAccountId ? { id: initialAccountId, editing: false } : null);
  const [error, setError] = useState("");
  useCloseOnBackground(() => { setQuery(""); setFilters({}); setFilterSheet(null); setAdd(false); setImportMode(null); setEditor(null); });
  const accounts = useMemo(() => data.items.filter((item): item is TotpItem => item.type === "totp"), [data]);
  const filtered = useMemo(() => filterAuthenticators(data, query, filters), [data, query, filters]);
  const categories = useMemo(() => [...new Set(accounts.map((item) => item.category).filter(Boolean))].sort(), [accounts]);
  const providers = useMemo(() => [...new Set(accounts.map((item) => authenticatorProvider(item.issuer).label))].sort(), [accounts]);
  const v3 = data.version === 3;
  const project = v3 ? data.projects.find((entry) => entry.id === filters.projectId) : undefined;
  const group = v3 ? data.serviceGroups?.find((entry) => entry.id === filters.groupId) : undefined;
  const writable = !vault.busy && (!v3 || vault.v3WriteEnabled);
  // Creating inside a service group also needs its project memberships.
  const groupWritable = writable && (!group || vault.smartLinkingWriteEnabled);
  const hasFilter = Object.values(filters).some(Boolean);
  const updateFilter = (patch: Partial<AuthenticatorFilters>) => setFilters((previous) => ({ ...previous, ...patch }));
  const openManual = () => { if (vault.canUse() && groupWritable) { setAdd(false); setImportMode(null); setEditor({ editing: true }); } };
  async function perform(action: () => Promise<unknown>) {
    if (!writable || !vault.canUse()) return;
    setError("");
    try { if (!await action() && vault.canUse()) setError("Không thể lưu. Hãy mở khóa lại Vault."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu tài khoản."); }
  }
  async function saveLegacy(account: TotpItem) { await perform(async () => { const saved = await vault.commit(upsertAccount(data, account)); if (saved) setEditor(null); return saved; }); }
  async function saveImported(incoming: TotpItem[], projectIds: string[] = []) {
    if (!writable || !vault.canUse()) return false;
    if (group && !vault.smartLinkingWriteEnabled) { setError("Không thể thêm vào nhóm dịch vụ khi đồng bộ liên kết đang tắt."); return false; }
    // Revalidate against live data at confirmation; never overwrite a changed identity.
    const live = vault.data;
    if (!live) return false;
    const existing = live.items.filter((item): item is TotpItem => item.type === "totp");
    if (prepareImport(existing, incoming).accepted.length !== incoming.length) { setError("Danh sách đã thay đổi. Hãy mở lại bản xem trước."); return false; }
    let next: VaultDataWithItems = incoming.reduce((current, account) => upsertAccount(current, account), live);
    if (next.version === 3) for (const projectId of projectIds) next = changeProjectItems(next, projectId, incoming.map((item) => item.id));
    if (next.version === 3 && group) next = changeServiceItems(next, group.id, incoming.map((item) => item.id));
    const saved = await vault.commit(next);
    if (saved) setImportMode(null);
    return saved;
  }
  function remove(item: TotpItem) {
    if (!vault.canUse() || !window.confirm(`Xóa vĩnh viễn tài khoản ${item.issuer} khỏi Vault và tất cả dự án? Không thể hoàn tác.`) || !vault.canUse()) return;
    void perform(() => vault.commit(removeAccount(data, item.id)));
  }
  const active = editor?.id ? accounts.find((item) => item.id === editor.id) : undefined;
  const overlay = Boolean(add || importMode || filterSheet || editor);
  return <div className="auth-workspace">
    <div inert={overlay} aria-hidden={overlay ? true : undefined}>
      <header className="auth-heading"><h1>Mã xác thực</h1><div><GlobalSearchButton /><button type="button" className="icon-button" aria-label="Quét mã QR" disabled={!groupWritable} onClick={() => { if (vault.canUse()) setImportMode("scan"); }}><ScanLine size={22} /></button><button type="button" className="icon-button auth-add" aria-label="Thêm mã xác thực" disabled={!groupWritable} onClick={() => { if (vault.canUse()) setAdd(true); }}><Plus size={24} /></button></div></header>
      {accounts.length > 0 && <><div className="auth-search-toolbar"><label className="auth-search"><Search size={18} /><input type="search" aria-label="Tìm tài khoản" placeholder="Tìm tài khoản..." autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button type="button" className="icon-button" aria-label="Xóa tìm kiếm" onClick={() => setQuery("")}><X size={16} /></button>}</label><button type="button" className={`icon-button auth-filter-button${hasFilter ? " active" : ""}`} aria-label="Bộ lọc tài khoản" aria-haspopup="dialog" onClick={() => setFilterSheet("all")}><SlidersHorizontal size={20} /></button></div>
        <div className="auth-chips" aria-label="Lọc nhanh"><button type="button" className={!hasFilter ? "active" : ""} aria-pressed={!hasFilter} onClick={() => setFilters({})}>Tất cả</button><button type="button" className={filters.favorite ? "active" : ""} aria-pressed={Boolean(filters.favorite)} onClick={() => updateFilter({ favorite: !filters.favorite })}><Star size={13} />Yêu thích</button>{v3 && <button type="button" className={filters.projectId || filters.unassigned ? "active" : ""} aria-haspopup="dialog" onClick={() => setFilterSheet("projects")}><FolderClosed size={14} /><span>{project?.name ?? (filters.unassigned ? "Chưa thuộc dự án" : "Dự án")}</span><ChevronDown size={13} /></button>}</div>
        {(filters.provider || filters.category || filters.groupId) && <div className="auth-active-filters"><span>{[filters.provider, filters.category, v3 && data.serviceGroups?.find((entry) => entry.id === filters.groupId)?.name].filter(Boolean).join(" · ")}</span><button type="button" className="auth-text-button" onClick={() => updateFilter({ provider: "", category: "", groupId: "" })}>Xóa</button></div>}
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {!filtered.length ? <AuthenticatorEmpty searching={Boolean(accounts.length)} onScan={groupWritable ? () => { if (vault.canUse()) setImportMode("scan"); } : undefined} onManual={groupWritable ? openManual : undefined} onReset={() => { setQuery(""); setFilters({}); }} /> : <><div className="auth-list-label"><span>{filters.favorite ? "Yêu thích" : project?.name ?? "Tài khoản"}</span><span>{filtered.length}</span></div><div className="otp-list auth-account-list">{filtered.map((item) => <AccountRow key={item.id} account={item} busy={!writable} canUse={vault.canUse} projectId={filters.projectId} onDetail={() => setEditor({ id: item.id, editing: false })} onEdit={() => setEditor({ id: item.id, editing: true })} onDelete={() => remove(item)} onFavorite={(updatedAt) => void perform(() => vault.commit(upsertAccount(data, { ...item, favorite: !item.favorite, updatedAt })))} />)}</div><p className="auth-list-hint">Chạm vào mã để sao chép</p></>}
    </div>
    {add && <PrivateSheet className="auth-sheet auth-add-sheet" title="Thêm mã xác thực" onClose={() => setAdd(false)}><div className="auth-import-methods"><button type="button" className="auth-choice-row" onClick={() => { if (vault.canUse()) { setAdd(false); setImportMode("scan"); } }}><ScanLine size={22} /><span><strong>Quét mã QR</strong><small>Thêm nhanh bằng camera</small></span><ChevronRight size={17} /></button><button type="button" className="auth-choice-row" onClick={openManual}><KeyRound size={22} /><span><strong>Nhập khóa thiết lập</strong><small>Nhập thông tin từ dịch vụ của bạn</small></span><ChevronRight size={17} /></button><button type="button" className="auth-choice-row" onClick={() => { if (vault.canUse()) { setAdd(false); setImportMode("sources"); } }}><Upload size={22} /><span><strong>Nhập từ ứng dụng khác</strong><small>Google Authenticator, URI hoặc backup</small></span><ChevronRight size={17} /></button></div></PrivateSheet>}
    {importMode && <ImportPanel key={importMode} existing={accounts} busy={!groupWritable} initialMode={importMode} initialProjectIds={group?.projectIds ?? (filters.projectId ? [filters.projectId] : [])} onManual={groupWritable ? openManual : undefined} onClose={() => setImportMode(null)} onSave={saveImported} />}
    {editor && (v3 ? <ProjectItem vault={vault} type="totp" itemId={editor.id} projectId={filters.projectId} groupId={!editor.id ? filters.groupId : undefined} groupProvider={!editor.id ? group?.provider : undefined} startEditing={editor.editing} onClose={() => setEditor(null)} onOpen={(item) => links?.open(item.id)} /> : editor.editing ? <AccountForm initial={active} busy={!writable} canUse={vault.canUse} onClose={() => setEditor(null)} onSave={saveLegacy} /> : active && <AccountDetail item={active} busy={!writable} canUse={vault.canUse} onClose={() => setEditor(null)} onEdit={() => setEditor({ id: active.id, editing: true })} onDelete={() => { void perform(async () => { const saved = await vault.commit(removeAccount(data, active.id)); if (saved) setEditor(null); return saved; }); }} onFavorite={() => void perform(() => vault.commit(upsertAccount(data, { ...active, favorite: !active.favorite, updatedAt: Date.now() })))} onDuplicate={() => {}} />)}
    {filterSheet && <PrivateSheet className="auth-sheet auth-filter-sheet" title={filterSheet === "projects" ? "Lọc theo dự án" : "Bộ lọc tài khoản"} onClose={() => setFilterSheet(null)}>
      <div className="auth-filter-options project-filter-options">
        {v3 && <ProjectFilterGroup label="Lọc dự án" title="Dự án" value={filters.unassigned ? "unassigned" : filters.projectId ?? ""} options={[{ value: "", label: "Tất cả dự án" }, { value: "unassigned", label: "Chưa thuộc dự án" }, ...data.projects.map((entry) => ({ value: entry.id, label: entry.name }))]} onChange={(value) => { updateFilter({ projectId: value === "unassigned" ? "" : value, unassigned: value === "unassigned", groupId: "" }); if (filterSheet === "projects") setFilterSheet(null); }} />}
        {filterSheet === "all" && <><ProjectFilterGroup label="Lọc nhà cung cấp" title="Nhà cung cấp" value={filters.provider ?? ""} options={[{ value: "", label: "Tất cả nhà cung cấp" }, ...providers.map((value) => ({ value, label: value }))]} onChange={(provider) => updateFilter({ provider })} />{v3 && Boolean(data.serviceGroups?.length) && <ProjectFilterGroup label="Lọc nhóm dịch vụ" title="Nhóm dịch vụ" value={filters.groupId ?? ""} options={[{ value: "", label: "Tất cả nhóm dịch vụ" }, ...(data.serviceGroups ?? []).filter((group) => !filters.projectId || group.projectIds.includes(filters.projectId)).map((group) => ({ value: group.id, label: group.name }))]} onChange={(groupId) => updateFilter({ groupId })} />}{categories.length > 0 && <ProjectFilterGroup label="Lọc danh mục" title="Danh mục" value={filters.category ?? ""} options={[{ value: "", label: "Tất cả danh mục" }, ...categories.map((value) => ({ value, label: value }))]} onChange={(category) => updateFilter({ category })} />}</>}
      </div>{filterSheet === "all" && <div className="auth-filter-footer"><button type="button" className="auth-text-button" onClick={() => setFilters({})}>Đặt lại</button><button type="button" className="primary-button" onClick={() => setFilterSheet(null)}>Xong</button></div>}
    </PrivateSheet>}
  </div>;
}
