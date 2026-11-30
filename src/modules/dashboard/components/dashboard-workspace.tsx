"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowLeftRight, ArrowRight, Braces, Check, Clock3, Code2, Database, FileText,
  Fingerprint, FolderClosed, KeyRound, LifeBuoy, LockKeyhole, Plus,
  Search, Server, ShieldCheck, Smartphone, Star, StickyNote, TriangleAlert,
  Upload, Vault, type LucideIcon,
} from "lucide-react";
import type { VaultDataWithItems, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import type { useVault } from "@/core/vault/use-vault";
import type { VaultTab } from "@/components/layout/tabs";
import { readOfflineSnapshot } from "@/core/storage/offline-snapshot";
import { itemDisplayMetadata, itemTypeLabel } from "@/modules/global-search/components/global-search";
import { calculateStorageUsage, getVaultStatistics } from "../utils/vault-statistics";
import { analyzeSecurityHealth } from "../utils/security-health";
import { canQuickCreate } from "@/components/layout/vault-navigation";
import { requestImportExport } from "@/modules/import-export/utils/import-export-shortcut";

type VaultController = ReturnType<typeof useVault>;
export type DashboardAction = "create" | "import" | "generate";

let currentTime = 0;

function subscribeToClock(listener: () => void): () => void {
  const update = () => {
    currentTime = Date.now();
    listener();
  };
  const interval = window.setInterval(update, 60_000);
  update();
  return () => window.clearInterval(interval);
}

function getCurrentTime(): number { return currentTime; }
function getServerTime(): number { return 0; }

interface Props {
  data: VaultDataWithItems;
  vault: VaultController;
  preview: boolean;
  onNavigate: (tab: VaultTab, module?: VaultItemType, itemId?: string, action?: DashboardAction) => void;
  onSearch: () => void;
  initialView?: "all" | "health";
}

const CATEGORY_LIST: Array<{ type: VaultItemType; label: string; icon: LucideIcon; tab: VaultTab }> = [
  { type: "totp", label: "Authenticator", icon: ShieldCheck, tab: "authenticator" },
  { type: "password", label: "Mật khẩu", icon: KeyRound, tab: "storage" },
  { type: "api_key", label: "API Keys & Tokens", icon: Code2, tab: "storage" },
  { type: "ssh", label: "VPS & SSH", icon: Server, tab: "storage" },
  { type: "environment", label: "Environment Variables", icon: Braces, tab: "storage" },
  { type: "secure_note", label: "Ghi chú bảo mật", icon: StickyNote, tab: "storage" },
  { type: "recovery_codes", label: "Recovery Codes", icon: LifeBuoy, tab: "storage" },
  { type: "custom", label: "Kho tùy chỉnh", icon: FolderClosed, tab: "storage" },
];

const ACTIONS: Array<{ title: string; icon: LucideIcon; type: VaultItemType; action: DashboardAction }> = [
  { title: "Thêm Authenticator", icon: Plus, type: "totp", action: "create" },
  { title: "Quét QR", icon: Smartphone, type: "totp", action: "import" },
  { title: "Thêm Password", icon: KeyRound, type: "password", action: "create" },
  { title: "Thêm API Key", icon: Code2, type: "api_key", action: "create" },
  { title: "Thêm VPS", icon: Server, type: "ssh", action: "create" },
  { title: "Import ENV", icon: Upload, type: "environment", action: "import" },
  { title: "Tạo Secure Note", icon: StickyNote, type: "secure_note", action: "create" },
  { title: "Thêm Recovery Codes", icon: LifeBuoy, type: "recovery_codes", action: "create" },
  { title: "Tạo Custom Item", icon: FolderClosed, type: "custom", action: "create" },
];

export function DashboardWorkspace({ data, vault, preview, onNavigate, onSearch, initialView = "all" }: Props) {
  const now = useSyncExternalStore(subscribeToClock, getCurrentTime, getServerTime);
  const [snapshot, setSnapshot] = useState<{ savedAt: number; revision: number } | null>(null);
  const statistics = useMemo(() => getVaultStatistics(data), [data]);
  const usage = useMemo(() => calculateStorageUsage(data), [data]);
  const health = useMemo(() => analyzeSecurityHealth(data, now), [data, now]);
  const alerts = health.weakPasswords.length + health.unknownPasswords.length + health.duplicatePasswords.length + health.expiredApiKeys.length + health.expiringApiKeys.length + health.expiredServers.length + health.expiringServers.length + health.lowRecoveryCodes.length + health.exhaustedRecoveryCodes.length + health.danglingLinks.length;

  useEffect(() => {
    let cancelled = false;
    void readOfflineSnapshot().then((value) => {
      if (!cancelled) setSnapshot(value ? { savedAt: value.savedAt, revision: value.vault.revision } : null);
    }).catch(() => { if (!cancelled) setSnapshot(null); });
    return () => { cancelled = true; };
  }, []);

  function openItem(item: VaultItem) {
    if (!vault.canUse()) return;
    onNavigate(item.type === "totp" ? "authenticator" : "storage", item.type, item.id);
  }

  async function toggleFavorite(item: VaultItem) {
    if (vault.busy || !vault.canUse()) return;
    await vault.toggleFavorite(item.id);
  }

  function navigateAction(type: VaultItemType, action: DashboardAction) {
    if (!vault.canUse()) return;
    onNavigate(type === "totp" ? "authenticator" : "storage", type, undefined, action);
  }

  return (
    <div className="dashboard-workspace" data-initial-view={initialView}>
      {initialView === "all" && <>
      <header className="dashboard-header">
        <div className="dashboard-brand">
          <span className="dashboard-brand-icon"><Vault size={20} /></span>
          <div><h1>ToolNet Vault</h1><p>Không gian bảo mật cá nhân</p></div>
        </div>
        <div className="dashboard-header-actions">
          <span className="vault-open-status"><span className="status-dot" />Vault đã mở</span>
          <button type="button" className="secondary-button" onClick={onSearch} aria-label="Tìm kiếm toàn Vault">
            <Search size={17} /> <span>Tìm kiếm</span><kbd>⌘K</kbd>
          </button>
          <button type="button" className="primary-button" disabled={vault.busy} onClick={() => document.getElementById("dashboard-actions-title")?.scrollIntoView({ behavior: "smooth", block: "center" })} aria-label="Mở thao tác nhanh" title="Chọn thao tác nhanh bên dưới">
            <Plus size={17} /> Quick Add
          </button>
          <button type="button" className="secondary-button" aria-label="Khóa Vault" onClick={vault.lock}><LockKeyhole size={17} /></button>
        </div>
      </header>

      <button className="dashboard-mobile-search" type="button" onClick={onSearch}>
        <Search size={17} /><span>Tìm kiếm trong Vault...</span>
      </button>

      <section className="dashboard-total" aria-label="Tổng quan Vault">
        <div><span>Tổng số mục</span><strong>{statistics.total}</strong><small>{statistics.favorites} mục yêu thích</small></div>
        <div className="dashboard-total-icon"><Database size={21} /><span>{vault.revision ? `Revision ${vault.revision}` : "Vault đang hoạt động"}</span></div>
      </section>

      <section className="dashboard-section" aria-labelledby="dashboard-categories-title">
        <div className="dashboard-section-heading"><div><h2 id="dashboard-categories-title">Kho lưu trữ</h2><p>Thống kê trực tiếp từ Vault đã mở khóa.</p></div><button type="button" className="text-button" onClick={() => onNavigate("storage")}>Xem kho lưu trữ <ArrowRight size={15} /></button></div>
        <div className="dashboard-category-grid">
          {CATEGORY_LIST.map((category) => <button key={category.type} type="button" className="dashboard-category" onClick={() => onNavigate(category.tab, category.type)}>
            <category.icon size={19} aria-hidden="true" /><span>{category.label}</span><strong>{statistics.byType[category.type]}</strong>
          </button>)}
        </div>
      </section>

      <section className="dashboard-section" aria-labelledby="dashboard-actions-title">
        <div className="dashboard-section-heading"><div><h2 id="dashboard-actions-title">Thao tác nhanh</h2><p>Mở biểu mẫu và luồng import hiện có.</p></div></div>
        <div className="dashboard-actions-grid">
          {ACTIONS.map((action) => {
            const allowed = canQuickCreate(action.type, vault.schemaVersion, vault.v2WriteEnabled, vault.v3WriteEnabled);
            const disabled = vault.busy || !allowed;
            const blockedReason = vault.schemaVersion === 3 ? "Ghi Schema V3 chưa được bật cho bản dựng này." : vault.schemaVersion !== 2 ? "Cần nâng cấp Schema V2 tường minh trước khi tạo mục." : "Ghi Schema V2 chưa được bật cho bản dựng này.";
            return <button key={action.title} className="dashboard-action" type="button" disabled={disabled} title={disabled && !vault.busy ? blockedReason : undefined} onClick={() => navigateAction(action.type, action.action)}>
              <action.icon size={17} /><span>{action.title}</span>
            </button>;
          })}
          <button className="dashboard-action" type="button" disabled={vault.busy || !canQuickCreate("password", vault.schemaVersion, vault.v2WriteEnabled, vault.v3WriteEnabled)} title={vault.schemaVersion === 3 ? !vault.v3WriteEnabled ? "Ghi Schema V3 chưa được bật cho bản dựng này." : undefined : vault.schemaVersion !== 2 ? "Cần nâng cấp Schema V2 tường minh trước khi tạo mục." : !vault.v2WriteEnabled ? "Ghi Schema V2 chưa được bật cho bản dựng này." : undefined} onClick={() => navigateAction("password", "generate")}><Fingerprint size={17} /><span>Tạo mật khẩu</span></button>
          <button className="dashboard-action" type="button" disabled={vault.busy || !vault.canUse()} onClick={() => { requestImportExport("import"); onNavigate("settings"); }}><ArrowLeftRight size={17} /><span>Nhập/Xuất dữ liệu</span></button>
          <button className="dashboard-action" type="button" onClick={() => onNavigate("settings")}><Database size={17} /><span>Sao lưu Vault</span></button>
          <button className="dashboard-action" type="button" onClick={vault.lock}><LockKeyhole size={17} /><span>Khóa Vault</span></button>
        </div>
        {(vault.schemaVersion === 3 ? !vault.v3WriteEnabled : vault.schemaVersion !== 2 || !vault.v2WriteEnabled) && <p className="dashboard-inline-note"><LockKeyhole size={14} /> Các thao tác tạo mục yêu cầu schema tương thích và cờ ghi phù hợp; Dashboard không tự động nâng cấp Vault.</p>}
      </section>

      </>}
      <section className="dashboard-section" aria-labelledby="dashboard-health-title">
        <div className="dashboard-section-heading"><div><h2 id="dashboard-health-title">Bảo mật</h2><p>Kiểm tra cục bộ trên metadata và credential đã giải mã.</p></div><span className="dashboard-badge">{alerts} cần xem</span></div>
        {alerts === 0 ? <div className="dashboard-notice"><Check size={17} /> Chưa phát hiện cảnh báo theo các quy tắc cục bộ hiện có. Đây không phải chứng nhận an toàn.</div> : <div className="dashboard-health-list">
          {health.weakPasswords.map((item) => <button key={`weak-${item.id}`} type="button" onClick={() => onNavigate("storage", "password", item.id)}><TriangleAlert size={16} /><span><strong>Mật khẩu cần xem</strong><small>{item.title} · {item.reasons.join(", ")}</small></span></button>)}
          {health.unknownPasswords.map((id) => { const item = data.items.find((candidate) => candidate.id === id); return item && <HealthItem key={`unknown-password-${id}`} title="Mật khẩu trống hoặc không khả dụng" item={item} onOpen={openItem} />; })}
          {health.duplicatePasswords.map((group) => <button key={`duplicate-${group.itemIds.join(":")}`} type="button" onClick={() => { const item = data.items.find((candidate) => candidate.id === group.itemIds[0]); if (item) openItem(item); }}><TriangleAlert size={16} /><span><strong>Mật khẩu trùng lặp · {group.itemIds.length} tài khoản</strong><small>{group.titles.join(", ")}</small></span></button>)}
          {health.expiredApiKeys.map((item) => <HealthItem key={`api-expired-${item.id}`} title="API Key hết hạn" itemId={item.id} data={data} onOpen={openItem} />)}
          {health.expiringApiKeys.map((item) => <HealthItem key={`api-expiring-${item.id}`} title="API Key sắp hết hạn" itemId={item.id} data={data} onOpen={openItem} />)}
          {health.expiredServers.map((item) => <HealthItem key={`ssh-expired-${item.id}`} title="VPS quá ngày gia hạn" itemId={item.id} data={data} onOpen={openItem} />)}
          {health.expiringServers.map((item) => <HealthItem key={`ssh-expiring-${item.id}`} title="VPS sắp gia hạn" itemId={item.id} data={data} onOpen={openItem} />)}
          {health.lowRecoveryCodes.map((item) => <HealthItem key={`recovery-low-${item.id}`} title={`Recovery Codes sắp hết (${item.status})`} itemId={item.id} data={data} onOpen={openItem} />)}
          {health.exhaustedRecoveryCodes.map((item) => <HealthItem key={`recovery-empty-${item.id}`} title="Recovery Codes đã dùng hết" itemId={item.id} data={data} onOpen={openItem} />)}
          {health.danglingLinks.map((link) => <button key={`link-${link.id}-${link.linkedId}`} type="button" onClick={() => { const item = data.items.find((candidate) => candidate.id === link.id); if (item) openItem(item); }}><TriangleAlert size={16} /><span><strong>Liên kết {link.linkType === "password" ? "Password" : "Authenticator"} không còn tồn tại</strong><small>{link.title}</small></span></button>)}
        </div>}
        <div className="dashboard-costs"><h3>Chi phí VPS ước tính</h3>{health.monthlyCostByCurrency.length ? health.monthlyCostByCurrency.map(({ currency, amount }) => <p key={currency}>{currency}: {formatMoney(amount, currency)} / tháng · {formatMoney(amount * 12, currency)} / năm</p>) : <p className="muted">Chưa đủ dữ liệu chi phí có đơn vị tiền tệ và chu kỳ hỗ trợ.</p>}</div>
        <p className="dashboard-inline-note">Mật khẩu được đánh giá bằng heuristic cục bộ, không tra cứu rò rỉ. Trùng lặp so sánh chính xác; plaintext không hiển thị trong cảnh báo.</p>
      </section>

      {initialView === "all" && <>
      <section className="dashboard-section" aria-labelledby="dashboard-favorites-title">
        <div className="dashboard-section-heading"><div><h2 id="dashboard-favorites-title">Yêu thích</h2><p>Mục đánh dấu từ tất cả nhóm dữ liệu.</p></div><button type="button" className="text-button" onClick={() => onNavigate("storage")}>Xem tất cả <ArrowRight size={15} /></button></div>
        {statistics.favorites === 0 ? <p className="dashboard-empty-line">Chưa có mục yêu thích.</p> : <div className="dashboard-item-list">{data.items.filter((item) => item.favorite).slice(0, 8).map((item) => <DashboardItemRow key={`favorite-${item.id}`} item={item} onOpen={openItem} onFavorite={() => void toggleFavorite(item)} />)}</div>}
      </section>

      <section className="dashboard-section" aria-labelledby="dashboard-recent-title">
        <div className="dashboard-section-heading"><div><h2 id="dashboard-recent-title">Cập nhật gần đây</h2><p>Dựa trên updatedAt, không phải lịch sử truy cập.</p></div></div>
        {statistics.recent.length === 0 ? <p className="dashboard-empty-line">Vault chưa có mục nào.</p> : <div className="dashboard-item-list">{statistics.recent.slice(0, 8).map((item) => <DashboardItemRow key={`recent-${item.id}`} item={item} onOpen={openItem} onFavorite={() => void toggleFavorite(item)} />)}</div>}
      </section>

      <section className="dashboard-section dashboard-status-grid" aria-label="Trạng thái Vault">
        <div className="dashboard-status-panel"><h2><Database size={17} /> Dung lượng</h2><strong>{formatBytes(usage.plaintextJsonBytes)} / {formatBytes(usage.plaintextLimitBytes)}</strong><div className="usage-track"><span style={{ width: `${Math.min(100, usage.usageRatio * 100)}%` }} /></div><p>{usage.itemCount} / {usage.itemLimit} mục · JSON plaintext trong bộ nhớ, không phải dung lượng Turso.</p>{usage.usageRatio >= 0.8 && <p className="dashboard-warning">Gần giới hạn dữ liệu Vault.</p>}</div>
        <div className="dashboard-status-panel"><h2><Check size={17} /> Đồng bộ</h2><strong>{vault.syncStatusLabel}</strong><p>Revision hiện tại: {vault.revision ?? "Chưa xác định"}</p>{vault.lastSyncedAt ? <p>Đồng bộ gần nhất: {new Date(vault.lastSyncedAt).toLocaleString("vi-VN")}</p> : <p>Chưa ghi nhận thời điểm đồng bộ thành công.</p>}</div>
        <div className="dashboard-status-panel"><h2><FileText size={17} /> Backup</h2><strong>Chưa có metadata theo dõi backup</strong><p>Việc yêu cầu tải file không xác nhận file đã lưu hoặc restore đã kiểm thử.</p><button type="button" className="text-button" onClick={() => onNavigate("settings")}>Mở sao lưu <ArrowRight size={14} /></button></div>
        <div className="dashboard-status-panel"><h2><Smartphone size={17} /> Ngoại tuyến</h2><strong>{snapshot ? "Đã có snapshot mã hóa trên thiết bị" : "Chưa có snapshot được ghi nhận"}</strong>{snapshot && <><p>{new Date(snapshot.savedAt).toLocaleString("vi-VN")} · Revision {snapshot.revision}</p><p>{vault.revision && snapshot.revision < vault.revision ? "Snapshot cũ hơn revision đang mở." : "Chỉ Authenticator dùng được ngoại tuyến."}</p></>}<button type="button" className="text-button" onClick={() => onNavigate("settings")}>{snapshot ? "Cập nhật trong Cài đặt" : "Mở Cài đặt ngoại tuyến"} <ArrowRight size={14} /></button></div>
      </section>
      <p className="dashboard-version-note">Schema {vault.schemaVersion} · Schema V2 Write {vault.v2WriteEnabled ? "được bật cho bản dựng này" : "chưa được bật"} · phiên Access hiện được xác thực.</p>
      </>}

      <span className="visually-hidden" aria-live="polite">{preview ? "Chế độ xem trước" : "Vault đã mở khóa"}</span>
    </div>
  );
}

function DashboardItemRow({ item, onOpen, onFavorite }: { item: VaultItem; onOpen: (item: VaultItem) => void; onFavorite: () => void }) {
  return <div className="dashboard-item-row"><button type="button" className="dashboard-item-open" onClick={() => onOpen(item)}><span className="dashboard-item-icon"><ItemIcon type={item.type} /></span><span className="dashboard-item-info"><strong>{item.title || (item.type === "totp" ? item.issuer : item.type)}</strong><small>{itemTypeLabel(item.type)}{itemDisplayMetadata(item) ? ` · ${itemDisplayMetadata(item)}` : ""}</small></span><small className="dashboard-item-date"><Clock3 size={13} />{new Date(item.updatedAt).toISOString().slice(0, 10)}</small></button><button type="button" className="icon-button" aria-label={`${item.favorite ? "Bỏ yêu thích" : "Thêm yêu thích"} ${item.title || item.id}`} onClick={onFavorite}><Star size={16} fill={item.favorite ? "currentColor" : "none"} /></button></div>;
}

function HealthItem({ title, itemId, data, item, onOpen }: { title: string; itemId?: string; data?: VaultDataWithItems; item?: VaultItem; onOpen: (item: VaultItem) => void }) {
  const target = item ?? data?.items.find((candidate) => candidate.id === itemId);
  if (!target) return null;
  const targetTitle = target.type === "totp" ? target.issuer : target.title;
  return <button type="button" onClick={() => onOpen(target)}><TriangleAlert size={16} /><span><strong>{title}</strong><small>{targetTitle}</small></span></button>;
}

function ItemIcon({ type }: { type: VaultItemType }) {
  const Icon = CATEGORY_LIST.find((category) => category.type === type)?.icon ?? KeyRound;
  return <Icon size={17} aria-hidden="true" />;
}

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  return `${(value / 1024).toFixed(1)} KiB`;
}

function formatMoney(amount: number, currency: string): string {
  try { return new Intl.NumberFormat("vi-VN", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount); }
  catch { return `${amount.toFixed(2)} ${currency}`; }
}
