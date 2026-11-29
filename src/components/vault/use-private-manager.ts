"use client";

import { useEffect, useState } from "react";
import type { useVault } from "@/core/vault/use-vault";
import type { CustomItem, NewVaultItem, RecoveryCodesItem, SecureNoteItem } from "@/core/vault/schema/types";
import { useCloseOnBackground } from "./private-item-ui";

export type PrivateVault = ReturnType<typeof useVault>;
export type PrivateItem = SecureNoteItem | RecoveryCodesItem | CustomItem;
export type PrivateInput<T extends PrivateItem> = T extends PrivateItem ? Omit<T, "id" | "createdAt" | "updatedAt"> : never;

export function toPrivateInput<T extends PrivateItem>(item: T): PrivateInput<T> {
  const { id, createdAt, updatedAt, ...input } = item;
  void id; void createdAt; void updatedAt;
  return input as PrivateInput<T>;
}

export function usePrivateManager(vault: PrivateVault, initialId?: string, initialCreate = false) {
  const [editor, setEditor] = useState<"new" | PrivateItem | null>(initialCreate ? "new" : null);
  const [detailId, setDetailId] = useState<string | null>(initialId ?? null);
  const [error, setError] = useState("");
  const [upgrading, setUpgrading] = useState(false);
  useEffect(() => {
    if (vault.mode !== "open") {
      queueMicrotask(() => {
        if (vault.mode === "open") return;
        setEditor(null);
        setDetailId(null);
        setError("");
      });
    }
  }, [vault.mode]);
  useCloseOnBackground(() => { setEditor(null); setDetailId(null); setError(""); });

  async function perform(action: () => Promise<unknown>): Promise<boolean> {
    if (vault.busy || !vault.canUse()) return false;
    setError("");
    try {
      if (await action()) return true;
      setError("Không thể lưu. Vault có thể đã thay đổi trên thiết bị khác; hãy mở khóa lại để tải revision mới.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể thực hiện thao tác.");
    }
    return false;
  }

  async function save(input: NewVaultItem): Promise<void> {
    const ok = await perform(() => editor && editor !== "new" ? vault.updateItem(editor.id, input) : vault.createItem(input));
    if (ok) setEditor(null);
    if (!ok) throw new Error("Không thể lưu. Vault có thể đã thay đổi; mở khóa lại để tải revision mới.");
  }

  async function upgrade() {
    if (upgrading || !vault.canUse()) return;
    setUpgrading(true);
    await perform(() => vault.migrateToV2());
    setUpgrading(false);
  }

  return { editor, setEditor, detailId, setDetailId, error, upgrading, perform, save, upgrade };
}
