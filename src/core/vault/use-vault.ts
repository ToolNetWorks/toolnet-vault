"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from "react";

import {
  createVault,
  unlockVault,
  sealVault,
} from "@/core/crypto/master-key";

import type {
  UnlockedVault,
} from "@/core/crypto/types";

import {
  getVaultStorage,
} from "@/core/storage/vault-storage";

import {
  broadcastVaultLock,
  subscribeVaultLock,
} from "@/core/security/vault-lock-bus";

import {
  validateVaultData,
  validateV2Data,
  validateV3Data,
  normalizeVaultData,
  resolveStoredData,
  schemaVersionOf,
  canWriteSchemaV2,
  canWriteSchemaV3,
  migrateVaultDataToV3,
} from "./data";

import type {
  VaultData,
  VaultDataV2,
  VaultDataV3,
  VaultDataWithItems,
} from "./data";

import type {
  SchemaVersion,
} from "./schema/version";

import {
  canPersistSchemaV2,
  canPersistSchemaV3,
  canPersistSmartLinking,
} from "./schema/version";

import {
  createVaultController,
} from "./controller";
import { createBackup, validateBackup, type VaultBackup } from "@/core/backup/format";
import { mergeBackupData } from "@/core/backup/merge";
import { selectBackupProject, selectBackupSubset } from "@/core/backup/select";
import { rekeyVault } from "@/core/crypto/rekey";
import { deleteOfflineSnapshot } from "@/core/storage/offline-snapshot";

import {
  getAutoLockServerSnapshot,
  getAutoLockSnapshot,
  getAppSwitchServerSnapshot,
  getAppSwitchSnapshot,
  setAutoLockSeconds as persistAutoLockSeconds,
  setLockOnAppSwitch as persistLockOnAppSwitch,
  subscribeAppSwitch,
  subscribeAutoLock,
  type AutoLockSeconds,
} from "@/core/settings/session-preferences";

import {
  deleteQuickUnlock,
  readQuickUnlock,
  registerQuickUnlock as createQuickUnlock,
  unlockWithQuickUnlock,
} from "@/core/webauthn/quick-unlock";

import {
  matchesVaultSalt,
} from "@/core/webauthn/prf-crypto";

type VaultMode =
  | "loading"
  | "preview"
  | "setup"
  | "locked"
  | "open"
  | "error";

interface ActiveVault {
  session: UnlockedVault;
  revision: number;
  schemaVersion: SchemaVersion;
}

export function useVault(
  preview: boolean,
) {
  const storage = getVaultStorage(preview);

  const [mode, setMode] =
    useState<VaultMode>("loading");

  const [data, setData] =
    useState<VaultDataWithItems | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [schemaVersion, setSchemaVersion] =
    useState<SchemaVersion>(1);
  const [revision, setRevision] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncStatus, setSyncStatus] = useState<"synced" | "saving" | "offline" | "conflict" | "error" | "unknown">("unknown");
  const [isOnline, setIsOnline] = useState(true);
  const [quickUnlockReady, setQuickUnlockReady] =
    useState(false);
  const [quickUnlockCreatedAt, setQuickUnlockCreatedAt] =
    useState<number | null>(null);

  const lockSeconds = useSyncExternalStore(
    subscribeAutoLock,
    getAutoLockSnapshot,
    getAutoLockServerSnapshot,
  );

  const lockOnAppSwitch = useSyncExternalStore(
    subscribeAppSwitch,
    getAppSwitchSnapshot,
    getAppSwitchServerSnapshot,
  );

  const timeout =
    lockSeconds === 0
      ? Number.MAX_SAFE_INTEGER
      : lockSeconds * 1000;

  const lockOnHide =
    lockOnAppSwitch || lockSeconds === 0;

  const active = useRef<ActiveVault | null>(null);
  const running = useRef(false);
  const exists = useRef(false);
  const generation = useRef(0);
  const sessionGeneration = useRef(0);
  const lastActivity = useRef(0);

  useEffect(() => {
    const updateConnection = () => setIsOnline(navigator.onLine);
    updateConnection();
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  const lock = useCallback(() => {
    generation.current += 1;
    sessionGeneration.current += 1;

    active.current = null;
    running.current = false;
    lastActivity.current = 0;

    setData(null);
    setBusy(false);
    setError("");

    setMode(
      exists.current ? "locked" : "setup",
    );

    // Propagate the lock to other tabs of the same origin. No vault data or
    // credential is included in the signal.
    broadcastVaultLock();
  }, []);

  useEffect(() => subscribeVaultLock(() => lock()), [lock]);

  const forgetQuickUnlock = useCallback(async () => {
    try {
      await deleteQuickUnlock();
    } catch {
      return;
    }
    setQuickUnlockReady(false);
    setQuickUnlockCreatedAt(null);
  }, []);

  useEffect(() => {
    let cancelled = false;

    void Promise.resolve().then(async () => {
      if (cancelled) return;

      const localHost = [
        "localhost",
        "127.0.0.1",
        "[::1]",
      ].includes(window.location.hostname);

      if (preview && !localHost) {
        setMode("preview");
        return;
      }

      if (
        !window.isSecureContext ||
        !globalThis.crypto?.subtle
      ) {
        setError(
          "Vault yêu cầu kết nối HTTPS hoặc localhost.",
        );

        setMode("error");
        return;
      }

      try {
        const stored = await storage.read();

        if (cancelled) return;

        exists.current = Boolean(stored);

        setMode(stored ? "locked" : "setup");

        try {
          const quick = await readQuickUnlock();

          if (
            quick &&
            (!stored ||
              !matchesVaultSalt(
                quick,
                stored.envelope,
              ))
          ) {
            await forgetQuickUnlock();
            return;
          }

          setQuickUnlockReady(Boolean(quick));
          setQuickUnlockCreatedAt(quick?.createdAt ?? null);
        } catch {
          setQuickUnlockReady(false);
          setQuickUnlockCreatedAt(null);
        }
      } catch {
        if (cancelled) return;

        setError(
          "Không thể đọc dữ liệu Vault. Hãy kiểm tra kết nối và phiên đăng nhập.",
        );

        setMode("error");
      }
    });

    return () => {
      cancelled = true;
      generation.current += 1;
      sessionGeneration.current += 1;
      active.current = null;
      running.current = false;
    };
  }, [preview, storage, forgetQuickUnlock]);

  function activate(
    session: UnlockedVault,
    revision: number,
    operation: number,
    syncedAt?: number,
  ): void {
    if (operation !== generation.current) return;

    validateVaultData(session.data);

    const storedVersion = schemaVersionOf(
      session.data,
    );

    const normalized = storedVersion === 3
      ? session.data
      : normalizeVaultData(session.data);

    if (storedVersion === 3) validateV3Data(normalized);
    else validateV2Data(normalized);

    exists.current = true;

    active.current = {
      session: { ...session, data: normalized },
      revision,
      schemaVersion: storedVersion,
    };
    sessionGeneration.current += 1;

    lastActivity.current = Date.now();

    setSchemaVersion(storedVersion);
    setRevision(revision);
    setLastSyncedAt(syncedAt ?? null);
    setSyncStatus("synced");
    setData(normalized as VaultDataWithItems);
    setMode("open");
  }

  const authenticate = async (
    password: string,
  ): Promise<void> => {
    if (running.current || document.hidden) return;

    if (mode !== "setup" && mode !== "locked") {
      return;
    }

    const operation = ++generation.current;

    running.current = true;
    setBusy(true);
    setError("");

    try {
      const stored = await storage.read();

      if (operation !== generation.current) {
        return;
      }

      let session: UnlockedVault;
      let revision: number;

      if (stored) {
        exists.current = true;

        if (mode === "setup") {
          setMode("locked");
          setError(
            "Vault đã tồn tại. Vui lòng mở khóa.",
          );

          return;
        }

        session = await unlockVault(
          password,
          stored.envelope,
        );

        revision = stored.revision;
      } else {
        if (mode === "locked") {
          throw new Error(
            "Không tìm thấy dữ liệu Vault.",
          );
        }

        const created = await createVault(password);

        if (operation !== generation.current) {
          return;
        }

        revision = await storage.save(
          created.envelope,
          0,
        );

        session = created.session;
      }

      activate(session, revision, operation, stored?.updatedAt ?? Date.now());
      if (stored) {
        setLastSyncedAt(stored.updatedAt ?? null);
        setSyncStatus("synced");
      }
    } catch (cause) {
      if (operation !== generation.current) {
        return;
      }

      setError(
        cause instanceof Error
          ? cause.message
          : "Không thể mở Vault.",
      );
      setSyncStatus(!navigator.onLine ? "offline" : "error");
    } finally {
      if (operation === generation.current) {
        running.current = false;
        setBusy(false);
      }
    }
  };

  const registerQuickUnlock = async (
    password: string,
  ): Promise<boolean> => {
    return securityOperation(async (current, check) => {
      const stored = await storage.read();
      check();

      if (!stored || stored.revision !== current.revision) {
        throw new Error(
          "Vault đã thay đổi. Hãy mở khóa lại.",
        );
      }

      const verified = await unlockVault(
        password,
        stored.envelope,
      );
      check();
      validateVaultData(verified.data);

      try {
        const record = await createQuickUnlock({
          password,
          kdfSalt: stored.envelope.kdf.salt,
          rpId: window.location.hostname,
        });
        check();
        setQuickUnlockCreatedAt(record.createdAt);
      } catch (cause) {
        // A ceremony can finish after a lock. Never leave a local wrapped-key
        // record behind when the complete operation did not finish.
        try {
          await deleteQuickUnlock();
        } catch {
          // Preserve the original registration/session error.
        }
        throw cause;
      }

      setQuickUnlockReady(true);
      return true;
    });
  };

  const quickUnlock = async (): Promise<void> => {
    if (
      running.current ||
      document.hidden ||
      mode !== "locked"
    ) {
      return;
    }

    const operation = ++generation.current;

    running.current = true;
    setBusy(true);
    setError("");

    try {
      const record = await readQuickUnlock();

      if (!record) {
        setQuickUnlockReady(false);
        throw new Error(
          "Chưa đăng ký mở khóa nhanh.",
        );
      }

      const stored = await storage.read();

      if (operation !== generation.current) {
        return;
      }

      if (!stored) {
        await forgetQuickUnlock();
        throw new Error(
          "Không tìm thấy dữ liệu Vault.",
        );
      }

      if (!matchesVaultSalt(record, stored.envelope)) {
        await forgetQuickUnlock();
        throw new Error(
          "Thông tin mở khóa nhanh đã hết hạn. Hãy đăng ký lại.",
        );
      }

      const session = await unlockWithQuickUnlock(
        record,
        stored.envelope,
        window.location.hostname,
      );

      activate(session, stored.revision, operation, stored.updatedAt);
    } catch (cause) {
      if (operation !== generation.current) {
        return;
      }

      setError(
        cause instanceof Error && (cause.name === "NotAllowedError" || cause.name === "AbortError")
          ? "Xác thực đã bị hủy. Hãy dùng Master Password hoặc thử lại khi sẵn sàng."
          : cause instanceof Error
          ? cause.message
          : "Không thể mở khóa nhanh.",
      );
    } finally {
      if (operation === generation.current) {
        running.current = false;
        setBusy(false);
      }
    }
  };

  const revokeQuickUnlock = async (): Promise<void> => {
    await deleteQuickUnlock();
    setQuickUnlockReady(false);
    setQuickUnlockCreatedAt(null);
  };

  const updateAutoLockSeconds = useCallback(
    (value: AutoLockSeconds) => {
      persistAutoLockSeconds(value);
    },
    [],
  );

  const updateLockOnAppSwitch = useCallback(
    (value: boolean) => {
      persistLockOnAppSwitch(value);
    },
    [],
  );

  const canUse = useCallback((): boolean => {
    if (!active.current) return false;
    if (document.hidden && lockOnAppSwitch) {
      lock();
      return false;
    }

    const elapsed =
      Date.now() - lastActivity.current;

    if (elapsed < 0 || elapsed >= timeout) {
      lock();
      return false;
    }

    return true;
  }, [lock, timeout, lockOnAppSwitch]);

  const securityOperation = useCallback(
    async <T,>(
      action: (
        current: ActiveVault,
        check: () => void,
        markWrite: () => void,
      ) => Promise<T>,
    ): Promise<T> => {
      if (running.current || !canUse()) {
        throw new Error("Vault đang bận hoặc đã khóa.");
      }
      const current = active.current;
      if (!current) {
        throw new Error("Vault chưa mở khóa.");
      }
      const operation = ++generation.current;
      let writeStarted = false;
      running.current = true;
      setBusy(true);
      setError("");

      function check(): void {
        if (
          operation !== generation.current ||
          !canUse()
        ) {
          throw new Error(
            "Phiên Vault đã kết thúc.",
          );
        }
      }

      function markWrite(): void {
        check();
        writeStarted = true;
        setSyncStatus("saving");
      }

      try {
        return await action(
          current,
          check,
          markWrite,
        );
      } catch (cause) {
        if (
          writeStarted &&
          operation === generation.current
        ) {
          setSyncStatus(!navigator.onLine ? "offline" : cause instanceof Error && cause.message.includes("thiết bị khác") ? "conflict" : "error");
          lock();
          setError(
            "Trạng thái lưu chưa xác định. Hãy mở khóa lại để tải dữ liệu mới nhất.",
          );
        }
        throw cause;
      } finally {
        if (operation === generation.current) {
          running.current = false;
          setBusy(false);
        }
      }
    },
    [lock, canUse],
  );

  const commit = useCallback(async (
    next: VaultData,
  ): Promise<boolean> => {
    if (running.current || !canUse()) {
      return false;
    }

    const current = active.current;

    if (!current) return false;

    const operation = ++generation.current;

    running.current = true;
    setBusy(true);
    setError("");
    setSyncStatus("saving");

    try {
      validateVaultData(next);
      const previousData = current.session.data;
      validateVaultData(previousData);
      if (previousData.version === 3 && previousData.serviceGroups !== undefined && (next.version !== 3 || next.serviceGroups === undefined)) throw new Error("Không thể bỏ metadata nhóm dịch vụ khỏi Vault.");

      if (next.version === 3 && !canWriteSchemaV3(next)) {
        throw new Error("Ghi schema V3 chưa được kích hoạt cho bản dựng này.");
      }

      const normalized = next.version === 3
        ? next
        : normalizeVaultData(next);

      if (normalized.version === 3) validateV3Data(normalized);
      else validateV2Data(normalized);

      const stored = resolveStoredData(
        normalized,
        current.schemaVersion,
      );

      const encrypted = await sealVault(
        current.session,
        stored,
      );

      if (operation !== generation.current) {
        return false;
      }

      const revision = await storage.save(
        encrypted,
        current.revision,
        current.schemaVersion,
      );

      if (operation !== generation.current) {
        return false;
      }

      active.current = {
        session: {
          ...current.session,
          data: normalized,
        },
        revision,
        schemaVersion: current.schemaVersion,
      };

      setRevision(revision);
      setLastSyncedAt(Date.now());
      setSyncStatus("synced");

       setData(normalized);

      return true;
    } catch (cause) {
      if (operation === generation.current) {
        setSyncStatus(!navigator.onLine ? "offline" : cause instanceof Error && cause.message.includes("thiết bị khác") ? "conflict" : "error");
        lock();

        setError(
          "Không thể lưu dữ liệu. Hãy mở khóa lại để đọc phiên bản mới nhất.",
        );
      }

      return false;
    } finally {
      if (operation === generation.current) {
        running.current = false;
        setBusy(false);
      }
    }
  }, [canUse, storage, lock]);

  const exportBackup = async () => {
    return securityOperation(async (current, check) => {
      const stored = await storage.read();
      check();
      if (!stored || stored.revision !== current.revision) {
        throw new Error("Vault đã thay đổi. Hãy khóa và mở lại trước khi backup.");
      }
      return createBackup(stored.envelope);
    });
  };

  /**
   * Encrypted backup of a selected subset. Reuses the current unlocked session
   * and the exact existing envelope format; links to items outside the subset
   * are removed so no extra credential is included silently.
   */
  const exportBackupSubset = async (ids: string[]) => {
    return securityOperation(async (current, check) => {
      const source = current.session.data as VaultDataV2 | VaultDataV3;
      const subset = selectBackupSubset(source, ids);
      const stored = resolveStoredData(subset, current.schemaVersion);
      validateVaultData(stored);
      const encrypted = await sealVault(current.session, stored);
      check();
      return createBackup(encrypted);
    });
  };

  const exportBackupProject = async (projectId: string) => {
    return securityOperation(async (current, check) => {
      const source = current.session.data;
      if (typeof source !== "object" || source === null ||
          (source as { version?: unknown }).version !== 3) {
        throw new Error("Backup Project yêu cầu schema V3.");
      }
      const data = source as VaultDataV3;
      const subset = selectBackupProject(data, projectId);
      const stored = resolveStoredData(subset, current.schemaVersion);
      const encrypted = await sealVault(current.session, stored);
      check();
      return createBackup(encrypted);
    });
  };

  const restoreBackup = async (backup: VaultBackup, password: string) => {
    return securityOperation(async (current, check, markWrite) => {
      validateBackup(backup);
      const imported = await unlockVault(password, backup.envelope);
      check();
      validateVaultData(imported.data);
      validateVaultData(current.session.data);
      const result = mergeBackupData(
        current.session.data as VaultData,
        imported.data as VaultData,
      );
      if (result.added > 0 || result.changed) {
        const merged = result.data;
        if (merged.version === 3 && !canWriteSchemaV3(merged)) throw new Error("Ghi Project/nhóm dịch vụ chưa được kích hoạt.");
        if (merged.version === 3) validateV3Data(merged);
        else validateV2Data(merged);
        const stored = resolveStoredData(
          merged,
          current.schemaVersion,
        );
        const encrypted = await sealVault(
          current.session,
          stored,
        );
        markWrite();
         const revision = await storage.save(encrypted, current.revision, merged.version);
        check();
        active.current = {
           session: { ...current.session, data: merged },
          revision,
           schemaVersion: merged.version,
        };
        setRevision(revision);
        setLastSyncedAt(Date.now());
        setSyncStatus("synced");
          setData(merged);
          setSchemaVersion(merged.version);
      }
      return { added: result.added, duplicates: result.duplicates, conflicts: result.conflicts };
    });
  };

  const previewRestoreBackup = async (backup: VaultBackup, password: string) => {
    return securityOperation(async (current, check) => {
      validateBackup(backup);
      const imported = await unlockVault(password, backup.envelope);
      check();
      validateVaultData(imported.data);
      validateVaultData(current.session.data);
      const result = mergeBackupData(
        current.session.data as VaultData,
        imported.data as VaultData,
      );
      check();
      return {
        added: result.added,
        duplicates: result.duplicates,
        conflicts: result.conflicts,
        changed: Boolean(result.changed),
      };
    });
  };

  const changeMasterPassword = async (oldPassword: string, newPassword: string) => {
    if (oldPassword === newPassword) {
      throw new Error("Mật khẩu mới phải khác mật khẩu hiện tại.");
    }
    return securityOperation(async (current, check, markWrite) => {
      const stored = await storage.read();
      check();
      if (!stored || stored.revision !== current.revision) {
        throw new Error("Vault đã thay đổi. Hãy mở khóa lại.");
      }
      const verified = await unlockVault(oldPassword, stored.envelope);
      check();
      validateVaultData(verified.data);
      if (typeof verified.data === "object" && verified.data !== null && (verified.data as VaultData).version === 3 && !canWriteSchemaV3(verified.data)) throw new Error("Ghi Project/nhóm dịch vụ chưa được kích hoạt.");
      const rotated = await rekeyVault(verified.data, newPassword);
      check();
      markWrite();
       await storage.save(rotated.envelope, current.revision, current.schemaVersion);
      // Only discard the offline copy after the new envelope is durably saved.
      // On a failed save the old encrypted snapshot remains recoverable.
      if (!preview) {
        await deleteOfflineSnapshot();
      }
      check();
      await forgetQuickUnlock();
      check();
      lock();
      setError("Đã đổi Master Password. Hãy mở khóa lại bằng mật khẩu mới.");
      return true;
    });
  };

  const migrateToV2 = useCallback(
    async (): Promise<boolean> =>
      securityOperation(
        async (current, check, markWrite) => {
          if (!canWriteSchemaV2(current.session.data)) {
            throw new Error(
              "Ghi schema V2 chưa được kích hoạt cho bản dựng này.",
            );
          }

          const stored = await storage.read();
          check();

          if (
            !stored ||
            stored.revision !== current.revision
          ) {
            throw new Error(
              "Vault đã thay đổi. Hãy mở khóa lại trước khi di chuyển.",
            );
          }

          const normalized = normalizeVaultData(
            current.session.data,
          );

          validateV2Data(normalized);

          const encrypted = await sealVault(
            current.session,
            normalized,
          );

          markWrite();

          const revision = await storage.save(
            encrypted,
            current.revision,
            2,
          );

          check();

          active.current = {
            session: {
              ...current.session,
              data: normalized,
            },
            revision,
            schemaVersion: 2,
          };

          setRevision(revision);
          setLastSyncedAt(Date.now());
          setSyncStatus("synced");
          setSchemaVersion(2);
          setData(normalized);

          return true;
        },
      ),
    [securityOperation, storage],
  );

  const migrateToV3 = useCallback(
    async (): Promise<boolean> =>
      securityOperation(
        async (current, check, markWrite) => {
          if (!canPersistSchemaV3() || current.schemaVersion === 3) {
            throw new Error("Ghi schema V3 chưa được kích hoạt cho bản dựng này.");
          }

          const stored = await storage.read();
          check();
          if (!stored || stored.revision !== current.revision) {
            throw new Error("Vault đã thay đổi. Hãy mở khóa lại trước khi di chuyển.");
          }

          const migrated = migrateVaultDataToV3(current.session.data);
          if (!canWriteSchemaV3(migrated)) {
            throw new Error("Dữ liệu không đủ điều kiện ghi schema V3.");
          }
          const encrypted = await sealVault(current.session, migrated);
          markWrite();
          const revision = await storage.save(encrypted, current.revision, 3);
          check();

          active.current = {
            session: { ...current.session, data: migrated },
            revision,
            schemaVersion: 3,
          };
          setRevision(revision);
          setLastSyncedAt(Date.now());
          setSyncStatus("synced");
          setSchemaVersion(3);
          setData(migrated);
          return true;
        },
      ),
    [securityOperation, storage],
  );

  const readData = useCallback(
    (): VaultDataWithItems | null =>
      (active.current?.session.data as
        | VaultDataWithItems
        | undefined) ?? null,
    [],
  );

  const isBusy = useCallback(
    (): boolean => running.current,
    [],
  );

  // Read-only guard for async UI work; never exposes session keys or plaintext.
  const getSessionGeneration = useCallback(() => sessionGeneration.current, []);

  const controller = useMemo(
    () =>
      createVaultController(() => ({
        read: readData,
        write: (data: VaultData) => commit(data),
        canUse: () => canUse(),
        isBusy: () => isBusy(),
        migrateToV2: () => migrateToV2(),
        migrateToV3: () => migrateToV3(),
      })),
    [
      readData,
      commit,
      canUse,
      isBusy,
      migrateToV2,
      migrateToV3,
    ],
  );

  useEffect(() => {
    if (mode !== "open") return;

    const check = () => {
      canUse();
    };

    const activity = () => {
      if (canUse()) {
        lastActivity.current = Date.now();
      }
    };

    window.addEventListener("pointerdown", activity);
    window.addEventListener("keydown", activity);
    window.addEventListener("focus", check);

    document.addEventListener(
      "visibilitychange",
      check,
    );

    const timer = window.setInterval(
      check,
      1000,
    );

    return () => {
      window.clearInterval(timer);

      window.removeEventListener(
        "pointerdown",
        activity,
      );

      window.removeEventListener(
        "keydown",
        activity,
      );

      window.removeEventListener("focus", check);

      document.removeEventListener(
        "visibilitychange",
        check,
      );
    };
  }, [mode, canUse]);

  useEffect(() => {
    const onPageHide = () => {
      if (!lockOnHide) return;
      if (active.current || running.current) {
        lock();
      }
    };

    const onVisibilityHide = () => {
      if (document.hidden) onPageHide();
    };

    window.addEventListener(
      "pagehide",
      onPageHide,
    );
    document.addEventListener("visibilitychange", onVisibilityHide);

    return () => {
      window.removeEventListener(
        "pagehide",
        onPageHide,
      );
      document.removeEventListener("visibilitychange", onVisibilityHide);
    };
  }, [lock, lockOnHide]);

  return {
    ...controller,
    schemaVersion,
    revision,
    lastSyncedAt,
    syncStatus,
    syncStatusLabel: !isOnline ? "Ngoại tuyến" : syncStatus === "synced" ? "Đã đồng bộ" : syncStatus === "saving" ? "Đang lưu" : syncStatus === "offline" ? "Ngoại tuyến" : syncStatus === "conflict" ? "Xung đột revision" : syncStatus === "error" ? "Lỗi kết nối" : "Chưa xác định",
    v2WriteEnabled: canPersistSchemaV2(),
    v3WriteEnabled: canPersistSchemaV3(),
    smartLinkingWriteEnabled: canPersistSmartLinking(),
    mode,
    data,
    busy,
    error,
    authenticate,
    quickUnlock,
    registerQuickUnlock,
    revokeQuickUnlock,
    quickUnlockReady,
    quickUnlockCreatedAt,
    autoLockSeconds: lockSeconds,
    lockOnAppSwitch,
    updateAutoLockSeconds,
    updateLockOnAppSwitch,
    commit,
    exportBackup,
    exportBackupSubset,
    exportBackupProject,
    restoreBackup,
    previewRestoreBackup,
    changeMasterPassword,
    canUse,
    getSessionGeneration,
    lock,
  };
}
