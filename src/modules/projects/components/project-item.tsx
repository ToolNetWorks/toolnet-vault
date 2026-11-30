"use client";

import { useState } from "react";
import type { useVault } from "@/core/vault/use-vault";
import type { NewVaultItem, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { PrivateSheet, DeleteConfirmation, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { ProjectFormContext } from "@/components/vault/project-form-context";
import { CurrentProjectContext } from "@/components/vault/link-context";
import { LinkedItemsPanel } from "@/modules/smart-linking/components/linked-items-panel";
import type { RelatedCreation } from "@/core/vault/services/operations";
import { SecretField } from "@/components/vault/secret-field";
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

type Vault = ReturnType<typeof useVault>;

function inputOf<T extends VaultItem>(item: T): Omit<T, "id" | "createdAt" | "updatedAt"> {
  const { id, createdAt, updatedAt, ...input } = item;
  void id; void createdAt; void updatedAt;
  return input;
}

/** Adapts the existing eight forms/details to the same session and return context. */
export function ProjectItem({ vault, projectId, projectName, type, itemId, onClose, onOpen, related }: {
  vault: Vault; projectId?: string; projectName?: string; type: VaultItemType; itemId?: string;
  onClose: () => void; onOpen: (item: VaultItem) => void;
  related?: RelatedCreation;
}) {
  const [editing, setEditing] = useState(!itemId);
  const [error, setError] = useState("");
  const [now] = useState(() => Date.now());
  const item = itemId ? vault.getItemById(itemId) : undefined;
  useCloseOnBackground(onClose);

  async function perform(action: () => Promise<unknown>): Promise<boolean> {
    if (vault.busy || !vault.v3WriteEnabled || !vault.canUse()) return false;
    setError("");
    try {
      if (await action()) return true;
      setError("Không thể lưu. Hãy mở khóa lại để tải dữ liệu mới nhất.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu mục."); }
    return false;
  }

  async function save(input: NewVaultItem) {
    const clean = { ...input, project: "" };
    const ok = await perform(() => item ? vault.updateItem(item.id, clean) : related ? vault.createRelatedItem(clean, related) : vault.createItem(clean, projectId));
    if (!ok) throw new Error("Không thể lưu mục. Hãy thử lại sau khi mở khóa Vault.");
    onClose();
  }

  async function remove() {
    if (!item || !vault.canUse()) return;
    if (!["secure_note", "recovery_codes", "custom", "totp"].includes(item.type) &&
      !window.confirm("Xóa mục gốc khỏi Vault và tất cả Project?")) return;
    if (await perform(() => vault.deleteItem(item.id))) onClose();
  }

  const formProps = { busy: vault.busy || !vault.v3WriteEnabled, canUse: vault.canUse, onClose, onSave: save };
  const detailProps = {
    busy: vault.busy || !vault.v3WriteEnabled, canUse: vault.canUse, onClose,
    onEdit: () => { if (vault.canUse()) setEditing(true); },
    onDelete: () => { void remove(); },
    onFavorite: () => { if (item) void perform(() => vault.toggleFavorite(item.id)); },
    onDuplicate: () => { if (item) void perform(() => vault.createItem({ ...inputOf(item), ...(item.type === "totp" ? {} : { title: `${item.title} (bản sao)` }) } as NewVaultItem, projectId)); },
  };
  const openId = (id?: string) => { const linked = id ? vault.getItemById(id) : undefined; if (linked && vault.canUse()) onOpen(linked); };
  if (itemId && !item) return <PrivateSheet title="Mục không còn tồn tại" onClose={onClose}><p>Mục đã bị xóa khỏi Vault.</p></PrivateSheet>;

  let content;
  if (editing) {
    switch (type) {
      case "totp": content = <PrivateSheet title={item ? "Chỉnh sửa Authenticator" : "Thêm Authenticator"} onClose={onClose}><AccountForm initial={item?.type === "totp" ? item : undefined} {...formProps} /></PrivateSheet>; break;
      case "password": content = <PasswordForm initial={item?.type === type ? inputOf(item) : undefined} projects={[]} totpAccounts={vault.getTotpItems()} {...formProps} />; break;
      case "api_key": content = <ApiKeyForm initial={item?.type === type ? inputOf(item) : undefined} projects={[]} {...formProps} />; break;
      case "ssh": content = <SshForm initial={item?.type === type ? inputOf(item) : undefined} projects={[]} {...formProps} />; break;
      case "environment": content = <EnvironmentForm initial={item?.type === type ? inputOf(item) : undefined} items={vault.getItemsByType("environment")} {...formProps} />; break;
      case "secure_note": content = <SecureNoteForm initial={item?.type === type ? inputOf(item) : undefined} {...formProps} />; break;
      case "recovery_codes": content = <RecoveryForm initial={item?.type === type ? inputOf(item) : undefined} passwords={vault.getItemsByType("password")} totps={vault.getTotpItems()} {...formProps} />; break;
      case "custom": content = <CustomItemForm initial={item?.type === type ? inputOf(item) : undefined} {...formProps} />; break;
    }
  } else if (item) {
    switch (item.type) {
      case "totp": content = <PrivateSheet title={item.issuer} onClose={onClose} error={error}>
        <p>{item.account}</p><div className="detail-actions"><button className="secondary-button" disabled={vault.busy} onClick={detailProps.onEdit}>Chỉnh sửa</button><button className="secondary-button" disabled={vault.busy} aria-pressed={item.favorite} onClick={detailProps.onFavorite}>Yêu thích</button><DeleteConfirmation busy={vault.busy} canUse={vault.canUse} onDelete={detailProps.onDelete} /></div>
        <SecretField label="Secret Key" value={item.secret} canUse={vault.canUse} />
        <LinkedItemsPanel itemId={item.id} />
      </PrivateSheet>; break;
      case "password": content = <PasswordDetail item={item} {...detailProps} totpAccount={vault.getTotpItems().find((totp) => totp.id === item.totpId)} onOpenAuthenticator={openId} linkedRecovery={vault.getItemsByType("recovery_codes").filter((recovery) => recovery.passwordId === item.id)} onOpenRecovery={openId} />; break;
      case "api_key": content = <ApiKeyDetail item={item} {...detailProps} status={expirationStatus(item.expirationDate, now)} />; break;
      case "ssh": content = <SshDetail item={item} {...detailProps} status={renewalStatus(renewalDate(item), now)} />; break;
      case "environment": content = <EnvironmentDetail item={item} {...detailProps} items={vault.getItemsByType("environment")} onSave={(rawContent) => perform(() => vault.updateItem(item.id, { rawContent }))} />; break;
      case "secure_note": content = <SecureNoteDetail item={item} {...detailProps} onPin={() => { void perform(() => vault.updateItem(item.id, { pinned: !item.pinned })); }} error={error} />; break;
      case "recovery_codes": content = <RecoveryDetail item={item} {...detailProps} password={vault.getItemsByType("password").find((password) => password.id === item.passwordId)} totp={vault.getTotpItems().find((totp) => totp.id === item.totpId)} onSaveCodes={(codes) => perform(() => vault.updateItem(item.id, { codes }))} onOpenPassword={openId} onOpenAuthenticator={openId} error={error} />; break;
      case "custom": content = <CustomItemDetail item={item} {...detailProps} error={error} />; break;
    }
  }
  return <CurrentProjectContext.Provider value={projectId}><ProjectFormContext.Provider value={projectName ?? ""}>{error && <p className="form-error" role="alert">{error}</p>}{content}</ProjectFormContext.Provider></CurrentProjectContext.Provider>;
}
