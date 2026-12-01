"use client";

import { useRef, useState } from "react";
import type { useVault } from "@/core/vault/use-vault";
import type { NewVaultItem, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { ProjectFormContext } from "@/components/vault/project-form-context";
import { CurrentProjectContext, RelatedProviderContext, useRelatedProvider } from "@/components/vault/link-context";
import { QuickTemplateContext, type QuickTemplate } from "@/components/vault/quick-create";
import type { RelatedCreation } from "@/core/vault/services/operations";
import { AccountDetail } from "@/modules/authenticator/components/account-detail";
import { AccountForm } from "@/modules/authenticator/components/account-form";
import { PasswordForm } from "@/modules/passwords/components/password-form";
import { PasswordDetail } from "@/modules/passwords/components/password-detail";
import { ApiKeyForm } from "@/modules/api-keys/components/api-key-form";
import { ApiKeyDetail } from "@/modules/api-keys/components/api-key-detail";
import { SshForm } from "@/modules/ssh/components/ssh-form";
import { SshDetail } from "@/modules/ssh/components/ssh-detail";
import { EnvironmentForm } from "@/modules/environment/components/environment-form";
import { EnvironmentDetail } from "@/modules/environment/components/environment-detail";
import { SecureNoteForm } from "@/modules/secure-notes/components/secure-note-form";
import { SecureNoteDetail } from "@/modules/secure-notes/components/secure-note-detail";
import { RecoveryForm } from "@/modules/recovery-codes/components/recovery-form";
import { RecoveryDetail } from "@/modules/recovery-codes/components/recovery-detail";
import { CustomItemForm } from "@/modules/custom-items/components/custom-item-form";
import { CustomItemDetail } from "@/modules/custom-items/components/custom-item-detail";
import { expirationStatus } from "@/modules/api-keys/utils/api-key-expiration";
import { renewalDate, renewalStatus } from "@/modules/ssh/utils/ssh-renewal";
import { ItemDraftContext } from "@/components/vault/item-form";
import { itemFormCandidate } from "@/components/vault/item-form-save";

type Vault = ReturnType<typeof useVault>;

function inputOf<T extends VaultItem>(item: T): Omit<T, "id" | "createdAt" | "updatedAt"> {
  const { id, createdAt, updatedAt, ...input } = item;
  void id; void createdAt; void updatedAt;
  return input;
}

/** Adapts the existing eight forms/details to the same session and return context. */
export function ProjectItem({ vault, projectId, projectName, type, itemId, onClose, onOpen, related, template, groupId, groupProvider, startEditing = false, initialGenerator = false }: {
  vault: Vault; projectId?: string; projectName?: string; type: VaultItemType; itemId?: string;
  onClose: () => void; onOpen: (item: VaultItem) => void;
  related?: RelatedCreation;
  template?: QuickTemplate; groupId?: string; groupProvider?: string; startEditing?: boolean; initialGenerator?: boolean;
}) {
  const relatedProvider = useRelatedProvider();
  const [editing, setEditing] = useState(!itemId || startEditing);
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now());
  const item = itemId ? vault.getItemById(itemId) : undefined;
  const [projectIds, setProjectIds] = useState<string[]>(() => itemId ? vault.getItemProjects(itemId).map((project) => project.id) : groupId && vault.data?.version === 3 ? [...(vault.data.serviceGroups?.find((group) => group.id === groupId)?.projectIds ?? (projectId ? [projectId] : []))] : [...new Set([
    ...(related?.projectIds ?? (projectId ? [projectId] : [])),
    ...(vault.data?.version === 3 && related?.groupId ? vault.data.serviceGroups?.find((group) => group.id === related.groupId)?.projectIds ?? [] : []),
  ])]);
  const [linkedIds, setLinkedIds] = useState<string[]>([]);
  const [groupIds, setGroupIds] = useState<string[]>(() => itemId && vault.data?.version === 3 ? vault.data.serviceMemberships?.filter((link) => link.itemId === itemId).map((link) => link.groupId) ?? [] : [groupId ?? related?.groupId].filter((id): id is string => Boolean(id)));
  const pending = useRef(false);
  useCloseOnBackground(onClose);

  async function perform(action: () => Promise<unknown>): Promise<boolean> {
    if (pending.current || vault.busy || !vault.v3WriteEnabled || !vault.canUse()) return false;
    pending.current = true;
    const generation = vault.getSessionGeneration();
    setError("");
    try {
      const result = await action();
      if (!vault.canUse() || vault.getSessionGeneration() !== generation) return false;
      if (result) return true;
      setError("Không thể lưu. Hãy mở khóa lại để tải dữ liệu mới nhất.");
    } catch (cause) { if (vault.canUse() && vault.getSessionGeneration() === generation) setError(cause instanceof Error ? cause.message : "Không thể lưu mục."); }
    finally { pending.current = false; }
    return false;
  }

  async function save(input: NewVaultItem) {
    const ok = await perform(() => {
      if (vault.data?.version !== 3) return Promise.resolve(false);
      return vault.commit(itemFormCandidate(vault.data, input, { itemId: item?.id, projectIds, linkedIds, related, groupId, groupIds }));
    });
    if (!ok) throw new Error("Không thể lưu mục. Hãy thử lại sau khi mở khóa Vault.");
    onClose();
  }

  async function remove() {
    if (!item || !vault.canUse()) return;
    if (item.type === "totp" && (!window.confirm("Xóa mục gốc khỏi Vault và tất cả Project?") || !vault.canUse())) return;
    if (await perform(() => vault.deleteItem(item.id))) onClose();
  }

  const formProps = { busy: vault.busy || !vault.v3WriteEnabled, canUse: vault.canUse, onClose, onSave: save };
  const detailProps = {
    busy: vault.busy || !vault.v3WriteEnabled, canUse: vault.canUse, onClose,
    onEdit: () => { if (vault.canUse()) { setProjectIds(item ? vault.getItemProjects(item.id).map((project) => project.id) : []); setGroupIds(vault.data?.version === 3 ? vault.data.serviceMemberships?.filter((link) => link.itemId === itemId).map((link) => link.groupId) ?? [] : []); setLinkedIds([]); setEditing(true); } },
    onDelete: () => { void remove(); },
    onFavorite: () => { if (item) void perform(() => vault.toggleFavorite(item.id)); },
    onDuplicate: () => { if (item) void perform(() => vault.createItem({ ...inputOf(item), ...(item.type === "totp" ? {} : { title: `${item.title} (bản sao)` }) } as NewVaultItem, projectId)); },
  };
  const openId = (id?: string) => { const linked = id ? vault.getItemById(id) : undefined; if (linked && vault.canUse()) onOpen(linked); };
  if (itemId && !item) return <PrivateSheet title="Mục không còn tồn tại" onClose={onClose}><p>Mục đã bị xóa khỏi Vault.</p></PrivateSheet>;

  let content;
  if (editing) {
    switch (type) {
      case "totp": content = <AccountForm initial={item?.type === "totp" ? item : undefined} {...formProps} />; break;
      case "password": content = <PasswordForm initial={item?.type === type ? inputOf(item) : undefined} projects={[]} totpAccounts={vault.getTotpItems()} initialGenerator={initialGenerator} {...formProps} />; break;
      case "api_key": content = <ApiKeyForm initial={item?.type === type ? inputOf(item) : undefined} projects={[]} {...formProps} />; break;
      case "ssh": content = <SshForm initial={item?.type === type ? inputOf(item) : undefined} projects={[]} {...formProps} />; break;
      case "environment": content = <EnvironmentForm initial={item?.type === type ? inputOf(item) : undefined} items={vault.getItemsByType("environment")} {...formProps} />; break;
      case "secure_note": content = <SecureNoteForm initial={item?.type === type ? inputOf(item) : undefined} {...formProps} />; break;
      case "recovery_codes": content = <RecoveryForm initial={item?.type === type ? inputOf(item) : undefined} passwords={vault.getItemsByType("password")} totps={vault.getTotpItems()} {...formProps} />; break;
      case "custom": content = <CustomItemForm initial={item?.type === type ? inputOf(item) : undefined} {...formProps} />; break;
    }
  } else if (item) {
    switch (item.type) {
      case "totp": content = <AccountDetail item={item} {...detailProps} />; break;
      case "password": content = <PasswordDetail item={item} {...detailProps} totpAccount={vault.getTotpItems().find((totp) => totp.id === item.totpId)} onOpenAuthenticator={openId} linkedRecovery={vault.getItemsByType("recovery_codes").filter((recovery) => recovery.passwordId === item.id)} onOpenRecovery={openId} />; break;
      case "api_key": content = <ApiKeyDetail item={item} {...detailProps} status={expirationStatus(item.expirationDate, now)} />; break;
      case "ssh": content = <SshDetail item={item} {...detailProps} status={renewalStatus(renewalDate(item), now)} />; break;
      case "environment": content = <EnvironmentDetail item={item} {...detailProps} items={vault.getItemsByType("environment")} onSave={(rawContent) => perform(() => vault.updateItem(item.id, { rawContent }))} />; break;
      case "secure_note": content = <SecureNoteDetail item={item} {...detailProps} onPin={() => { void perform(() => vault.updateItem(item.id, { pinned: !item.pinned })); }} error={error} />; break;
      case "recovery_codes": content = <RecoveryDetail item={item} {...detailProps} password={vault.getItemsByType("password").find((password) => password.id === item.passwordId)} totp={vault.getTotpItems().find((totp) => totp.id === item.totpId)} onSaveCodes={(codes) => perform(() => vault.updateItem(item.id, { codes }))} onOpenPassword={openId} onOpenAuthenticator={openId} error={error} />; break;
      case "custom": content = <CustomItemDetail item={item} {...detailProps} error={error} />; break;
    }
  }
  const shared = Boolean(item && vault.getItemProjects(item.id).length > 1);
  return <RelatedProviderContext.Provider value={groupProvider ?? template?.provider ?? relatedProvider}><QuickTemplateContext.Provider value={template}><CurrentProjectContext.Provider value={projectId}><ProjectFormContext.Provider value={projectName ?? ""}><ItemDraftContext.Provider value={{ projects: vault.getProjects(), projectIds, setProjectIds, groups: vault.data?.version === 3 ? vault.data.serviceGroups : [], groupIds, setGroupIds, items: (vault.data?.items ?? []).filter((entry) => entry.id !== itemId), links: vault.data?.version === 3 ? vault.data.relationships.filter((link) => link.sourceId === itemId || link.targetId === itemId) : [], linkedIds, setLinkedIds, shared }}>{!editing && error && <p className="form-error" role="alert">{error}</p>}{content}</ItemDraftContext.Provider></ProjectFormContext.Provider></CurrentProjectContext.Provider></QuickTemplateContext.Provider></RelatedProviderContext.Provider>;
}
