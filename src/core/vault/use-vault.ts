"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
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
  validateVaultData,
} from "./data";

import type { VaultData } from "./data";
import { createBackup, validateBackup, type VaultBackup } from "@/core/backup/format";
import { mergeBackupData } from "@/core/backup/merge";
import { rekeyVault } from "@/core/crypto/rekey";
import { deleteOfflineSnapshot } from "@/core/storage/offline-snapshot";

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
}

export function useVault(
  preview: boolean,
  autoLockSeconds = 300,
) {
  const storage = getVaultStorage(preview);

  const [mode, setMode] =
    useState<VaultMode>("loading");

  const [data, setData] =
    useState<VaultData | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const active = useRef<ActiveVault | null>(null);
  const running = useRef(false);
  const exists = useRef(false);
  const generation = useRef(0);
  const lastActivity = useRef(0);

  const timeout =
    Number.isInteger(autoLockSeconds) &&
    autoLockSeconds >= 30 &&
    autoLockSeconds <= 3600
      ? autoLockSeconds * 1000
      : 300000;

  const lock = useCallback(() => {
    generation.current += 1;

    active.current = null;
    running.current = false;
    lastActivity.current = 0;

    setData(null);
    setBusy(false);
    setError("");

    setMode(
      exists.current ? "locked" : "setup",
    );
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
      active.current = null;
      running.current = false;
    };
  }, [preview, storage]);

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

      if (operation !== generation.current) {
        return;
      }

      validateVaultData(session.data);

      exists.current = true;

      active.current = {
        session,
        revision,
      };

      lastActivity.current = Date.now();

      setData(session.data);
      setMode("open");
    } catch (cause) {
      if (operation !== generation.current) {
        return;
      }

      setError(
        cause instanceof Error
          ? cause.message
          : "Không thể mở Vault.",
      );
    } finally {
      if (operation === generation.current) {
        running.current = false;
        setBusy(false);
      }
    }
  };

  const canUse = useCallback((): boolean => {
    if (!active.current) return false;
    if (document.hidden) {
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
  }, [lock, timeout]);

  const commit = async (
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

    try {
      validateVaultData(next);

      const encrypted = await sealVault(
        current.session,
        next,
      );

      if (operation !== generation.current) {
        return false;
      }

      const revision = await storage.save(
        encrypted,
        current.revision,
      );

      if (operation !== generation.current) {
        return false;
      }

      active.current = {
        session: {
          ...current.session,
          data: next,
        },
        revision,
      };

      setData(next);

      return true;
    } catch {
      if (operation === generation.current) {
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
  };

  async function securityOperation<T>(
    action: (
      current: ActiveVault,
      check: () => void,
      markWrite: () => void,
    ) => Promise<T>,
  ): Promise<T> {
    if (running.current || !canUse()) {
      throw new Error("Vault đang bận hoặc đã khóa.");
    }
    const current = active.current;
    if (!current) throw new Error("Vault chưa mở khóa.");
    const operation = ++generation.current;
    let writeStarted = false;
    running.current = true;
    setBusy(true);
    setError("");
    function check(): void {
      if (operation !== generation.current || !canUse()) {
        throw new Error("Phiên Vault đã kết thúc.");
      }
    }
    function markWrite(): void {
      check();
      writeStarted = true;
    }
    try {
      return await action(current, check, markWrite);
    } catch (cause) {
      if (writeStarted && operation === generation.current) {
        lock();
        setError("Trạng thái lưu chưa xác định. Hãy mở khóa lại để tải dữ liệu mới nhất.");
      }
      throw cause;
    } finally {
      if (operation === generation.current) {
        running.current = false;
        setBusy(false);
      }
    }
  }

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

  const restoreBackup = async (backup: VaultBackup, password: string) => {
    return securityOperation(async (current, check, markWrite) => {
      validateBackup(backup);
      const imported = await unlockVault(password, backup.envelope);
      check();
      validateVaultData(imported.data);
      validateVaultData(current.session.data);
      const result = mergeBackupData(current.session.data, imported.data);
      if (result.added > 0) {
        const encrypted = await sealVault(current.session, result.data);
        markWrite();
        const revision = await storage.save(encrypted, current.revision);
        check();
        active.current = {
          session: { ...current.session, data: result.data },
          revision,
        };
        setData(result.data);
      }
      return { added: result.added, duplicates: result.duplicates, conflicts: result.conflicts };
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
      const rotated = await rekeyVault(verified.data, newPassword);
      check();
      if (!preview) {
        await deleteOfflineSnapshot();
        check();
      }
      markWrite();
      await storage.save(rotated.envelope, current.revision);
      check();
      // Clear the decrypted session and all security forms after a successful write.
      lock();
      setError("Đã đổi Master Password. Hãy mở khóa lại bằng mật khẩu mới.");
      return true;
    });
  };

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
  }, [lock]);

  return {
    mode,
    data,
    busy,
    error,
    authenticate,
    commit,
    exportBackup,
    restoreBackup,
    changeMasterPassword,
    canUse,
    lock,
  };
}
