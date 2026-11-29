"use client";

import {
  useState,
  type FormEvent,
} from "react";

import {
  Eye,
  EyeOff,
  Save,
  X,
} from "lucide-react";

import {
  validateVaultItem,
} from "@/core/vault/data";

import type {
  SshAuthMethod,
  SshArchitecture,
  SshBillingCycle,
} from "@/core/vault/schema/types";

import {
  MAX_PORT,
} from "@/core/vault/schema/limits";

import {
  safeWebUrl,
  SUGGESTED_CATEGORIES,
} from "@/modules/passwords/utils/password-display";

import {
  SshKeyImport,
} from "./ssh-key-import";

import {
  SSH_ARCHITECTURES,
  SSH_AUTH_METHODS,
  SSH_BILLING_CYCLES,
  authMethodLabel,
  billingCycleLabel,
  emptySshInput,
  type SshItemInput,
} from "../utils/ssh-display";

import {
  SSH_CURRENCIES,
} from "../utils/ssh-cost";

import {
  SSH_OPERATING_SYSTEMS,
} from "../utils/ssh-operating-systems";

import {
  SSH_PROVIDER_GROUPS,
  SSH_PROVIDER_PRESETS,
} from "../utils/ssh-providers";

interface Props {
  initial?: SshItemInput;
  projects: string[];
  busy: boolean;
  onClose: () => void;
  onSave: (input: SshItemInput) => Promise<void>;
}

export function SshForm({
  initial,
  projects,
  busy,
  onClose,
  onSave,
}: Props) {
  const [form, setForm] =
    useState<SshItemInput>(
      initial ?? emptySshInput(),
    );
  const [tags, setTags] = useState(
    initial?.tags.join(", ") ?? "",
  );
  const [port, setPort] = useState(
    String(initial?.port ?? 22),
  );
  const [price, setPrice] = useState(
    initial?.price === undefined
      ? ""
      : String(initial.price),
  );
  const [visibleSecrets, setVisibleSecrets] =
    useState(false);
  const [error, setError] = useState("");

  function set<K extends keyof SshItemInput>(
    field: K,
    value: SshItemInput[K],
  ): void {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function secretClass(): string {
    return visibleSecrets
      ? "secret-visible"
      : "secret-hidden";
  }

  async function submit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (busy) return;

    setError("");

    const parsedPort = Number(port);
    if (
      !Number.isInteger(parsedPort) ||
      parsedPort < 1 ||
      parsedPort > MAX_PORT
    ) {
      setError(
        "Cổng SSH phải là số nguyên từ 1 đến 65535.",
      );
      return;
    }

    if (
      form.dashboardUrl &&
      !safeWebUrl(form.dashboardUrl)
    ) {
      setError(
        "Dashboard URL chỉ hỗ trợ http/https không kèm userinfo.",
      );
      return;
    }

    let parsedPrice: number | undefined;
    if (price.trim()) {
      parsedPrice = Number(price);
      if (
        !Number.isFinite(parsedPrice) ||
        parsedPrice < 0
      ) {
        setError("Giá thuê không hợp lệ.");
        return;
      }
    }

    const input: SshItemInput = {
      ...form,
      port: parsedPort,
      price: parsedPrice,
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    };

    try {
      validateVaultItem({
        ...input,
        id: "draft",
        createdAt: 0,
        updatedAt: 0,
      });

      await onSave(input);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Không thể lưu VPS.",
      );
    }
  }

  return (
    <div
      className="pw-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="pw-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ssh-form-title"
      >
        <div className="editor-heading">
          <h2 id="ssh-form-title">
            {initial
              ? "Chỉnh sửa VPS"
              : "Thêm VPS"}
          </h2>

          <button
            type="button"
            className="icon-button"
            aria-label="Đóng"
            disabled={busy}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <form
          className="vault-form password-form ssh-form"
          autoComplete="off"
          onSubmit={submit}
        >
          <section className="ssh-form-section">
            <h3>Thông tin máy chủ</h3>

            <label htmlFor="ssh-title">Tên hiển thị</label>
            <input
              id="ssh-title"
              value={form.title}
              placeholder="Production API server"
              required
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("title", event.target.value)
              }
            />

            <label htmlFor="ssh-server-name">
              Tên VPS
            </label>
            <input
              id="ssh-server-name"
              value={form.serverName}
              placeholder="web-01"
              required
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("serverName", event.target.value)
              }
            />

            <label htmlFor="ssh-provider">Provider</label>
            <input
              id="ssh-provider"
              list="ssh-provider-form-options"
              value={form.provider}
              placeholder="Hetzner hoặc tên tùy chỉnh"
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("provider", event.target.value)
              }
            />

            <datalist id="ssh-provider-form-options">
              {SSH_PROVIDER_GROUPS.map((group) => (
                <optgroup key={group} label={group}>
                  {SSH_PROVIDER_PRESETS.filter(
                    (preset) => preset.group === group,
                  ).map((preset) => (
                    <option
                      key={preset.name}
                      value={preset.name}
                    />
                  ))}
                </optgroup>
              ))}
            </datalist>

            <label htmlFor="ssh-region">Region</label>
            <input
              id="ssh-region"
              value={form.region}
              placeholder="eu-central"
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("region", event.target.value)
              }
            />

            <label htmlFor="ssh-host">
              Hostname hoặc IP
            </label>
            <input
              id="ssh-host"
              value={form.host}
              placeholder="203.0.113.10 hoặc [2001:db8::1]"
              required
              maxLength={2048}
              disabled={busy}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) =>
                set("host", event.target.value)
              }
            />

            <div className="ssh-form-grid">
              <div>
                <label htmlFor="ssh-hostname">
                  Hostname
                </label>
                <input
                  id="ssh-hostname"
                  value={form.hostname ?? ""}
                  disabled={busy}
                  onChange={(event) =>
                    set("hostname", event.target.value)
                  }
                />
              </div>

              <div>
                <label htmlFor="ssh-ipv4">IPv4</label>
                <input
                  id="ssh-ipv4"
                  value={form.ipv4 ?? ""}
                  disabled={busy}
                  onChange={(event) =>
                    set("ipv4", event.target.value)
                  }
                />
              </div>

              <div>
                <label htmlFor="ssh-ipv6">IPv6</label>
                <input
                  id="ssh-ipv6"
                  value={form.ipv6 ?? ""}
                  disabled={busy}
                  onChange={(event) =>
                    set("ipv6", event.target.value)
                  }
                />
              </div>

              <div>
                <label htmlFor="ssh-port">
                  SSH Port
                </label>
                <input
                  id="ssh-port"
                  type="text"
                  inputMode="numeric"
                  value={port}
                  disabled={busy}
                  onChange={(event) =>
                    setPort(event.target.value)
                  }
                />
              </div>
            </div>

            <label htmlFor="ssh-os">
              Operating System
            </label>
            <input
              id="ssh-os"
              list="ssh-os-form-options"
              value={form.operatingSystem ?? ""}
              placeholder="Ubuntu hoặc tên tùy chỉnh"
              disabled={busy}
              onChange={(event) =>
                set("operatingSystem", event.target.value)
              }
            />

            <datalist id="ssh-os-form-options">
              {SSH_OPERATING_SYSTEMS.map((os) => (
                <option key={os} value={os} />
              ))}
            </datalist>

            <label htmlFor="ssh-os-version">
              OS Version
            </label>
            <input
              id="ssh-os-version"
              value={form.osVersion ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("osVersion", event.target.value)
              }
            />
          </section>

          <section className="ssh-form-section">
            <h3>SSH Connection & Keys</h3>

            <label htmlFor="ssh-username">
              Username
            </label>
            <input
              id="ssh-username"
              value={form.username}
              placeholder="root"
              required
              maxLength={200}
              disabled={busy}
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) =>
                set("username", event.target.value)
              }
            />

            <label htmlFor="ssh-auth-method">
              Authentication Method
            </label>
            <select
              id="ssh-auth-method"
              value={
                form.authMethod ?? "password"
              }
              disabled={busy}
              onChange={(event) =>
                set(
                  "authMethod",
                  event.target.value as SshAuthMethod,
                )
              }
            >
              {SSH_AUTH_METHODS.map((method) => (
                <option key={method} value={method}>
                  {authMethodLabel(method)}
                </option>
              ))}
            </select>

            <label htmlFor="ssh-password">Password</label>
            <div className="password-field secret-textarea">
              <textarea
                id="ssh-password"
                rows={visibleSecrets ? 4 : 1}
                value={form.password}
                disabled={busy}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className={secretClass()}
                onChange={(event) =>
                  set("password", event.target.value)
                }
              />

              <button
                type="button"
                className="icon-button"
                aria-label={
                  visibleSecrets
                    ? "Ẩn secret"
                    : "Hiện secret"
                }
                disabled={busy}
                onClick={() =>
                  setVisibleSecrets(!visibleSecrets)
                }
              >
                {visibleSecrets
                  ? <EyeOff size={18} />
                  : <Eye size={18} />}
              </button>
            </div>

            <label htmlFor="ssh-private-key">
              SSH Private Key
            </label>
            <div className="password-field secret-textarea">
              <textarea
                id="ssh-private-key"
                rows={visibleSecrets ? 6 : 1}
                value={form.privateKey}
                disabled={busy}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className={secretClass()}
                onChange={(event) =>
                  set("privateKey", event.target.value)
                }
              />
            </div>
            <SshKeyImport
              kind="private"
              id="ssh-private-key-import"
              value={form.privateKey}
              busy={busy}
              onValueChange={(value) =>
                set("privateKey", value)
              }
            />

            <label htmlFor="ssh-public-key">
              SSH Public Key
            </label>
            <textarea
              id="ssh-public-key"
              rows={3}
              value={form.publicKey ?? ""}
              disabled={busy}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) =>
                set("publicKey", event.target.value)
              }
            />
            <SshKeyImport
              kind="public"
              id="ssh-public-key-import"
              value={form.publicKey ?? ""}
              busy={busy}
              onValueChange={(value) =>
                set("publicKey", value)
              }
            />

            <label htmlFor="ssh-passphrase">
              Passphrase
            </label>
            <div className="password-field secret-textarea">
              <textarea
                id="ssh-passphrase"
                rows={visibleSecrets ? 3 : 1}
                value={form.passphrase}
                disabled={busy}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className={secretClass()}
                onChange={(event) =>
                  set("passphrase", event.target.value)
                }
              />
            </div>

            <label htmlFor="ssh-key-label">
              Key Label
            </label>
            <input
              id="ssh-key-label"
              value={form.keyLabel ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("keyLabel", event.target.value)
              }
            />

            <label htmlFor="ssh-known-host">
              Known Host Fingerprint
            </label>
            <input
              id="ssh-known-host"
              value={form.knownHostFingerprint ?? ""}
              disabled={busy}
              onChange={(event) =>
                set(
                  "knownHostFingerprint",
                  event.target.value,
                )
              }
            />
          </section>

          <section className="ssh-form-section">
            <h3>Billing & Renewal</h3>

            <div className="ssh-form-grid">
              <div>
                <label htmlFor="ssh-registered">
                  Ngày đăng ký
                </label>
                <input
                  id="ssh-registered"
                  type="date"
                  value={form.registeredAt ?? ""}
                  disabled={busy}
                  onChange={(event) =>
                    set("registeredAt", event.target.value)
                  }
                />
              </div>

              <div>
                <label htmlFor="ssh-expires">
                  Ngày hết hạn
                </label>
                <input
                  id="ssh-expires"
                  type="date"
                  value={form.expiresAt ?? ""}
                  disabled={busy}
                  onChange={(event) =>
                    set("expiresAt", event.target.value)
                  }
                />
              </div>

              <div>
                <label htmlFor="ssh-next-renewal">
                  Ngày gia hạn tiếp theo
                </label>
                <input
                  id="ssh-next-renewal"
                  type="date"
                  value={form.nextRenewalAt ?? ""}
                  disabled={busy}
                  onChange={(event) =>
                    set(
                      "nextRenewalAt",
                      event.target.value,
                    )
                  }
                />
              </div>

              <div>
                <label htmlFor="ssh-price">
                  Giá thuê
                </label>
                <input
                  id="ssh-price"
                  type="text"
                  inputMode="decimal"
                  value={price}
                  disabled={busy}
                  onChange={(event) =>
                    setPrice(event.target.value)
                  }
                />
              </div>

              <div>
                <label htmlFor="ssh-currency">
                  Đơn vị tiền tệ
                </label>
                <input
                  id="ssh-currency"
                  list="ssh-currency-options"
                  value={form.currency ?? ""}
                  disabled={busy}
                  onChange={(event) =>
                    set(
                      "currency",
                      event.target.value.toUpperCase(),
                    )
                  }
                />

                <datalist id="ssh-currency-options">
                  {SSH_CURRENCIES.map((currency) => (
                    <option
                      key={currency}
                      value={currency}
                    />
                  ))}
                </datalist>
              </div>

              <div>
                <label htmlFor="ssh-billing-cycle">
                  Chu kỳ thanh toán
                </label>
                <select
                  id="ssh-billing-cycle"
                  value={
                    form.billingCycle ?? "monthly"
                  }
                  disabled={busy}
                  onChange={(event) =>
                    set(
                      "billingCycle",
                      event.target.value as SshBillingCycle,
                    )
                  }
                >
                  {SSH_BILLING_CYCLES.map((cycle) => (
                    <option key={cycle} value={cycle}>
                      {billingCycleLabel(cycle)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="password-check">
              <input
                id="ssh-auto-renew"
                type="checkbox"
                checked={form.autoRenew ?? false}
                disabled={busy}
                onChange={(event) =>
                  set("autoRenew", event.target.checked)
                }
              />
              Auto-renew
            </label>

            <label htmlFor="ssh-billing-notes">
              Billing Notes
            </label>
            <textarea
              id="ssh-billing-notes"
              rows={3}
              value={form.billingNotes ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("billingNotes", event.target.value)
              }
            />
          </section>

          <section className="ssh-form-section">
            <h3>Project & Notes</h3>

            <label htmlFor="ssh-project">Project</label>
            <input
              id="ssh-project"
              list="ssh-project-form-options"
              value={form.project}
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("project", event.target.value)
              }
            />

            <datalist id="ssh-project-form-options">
              {projects.map((project) => (
                <option key={project} value={project} />
              ))}
            </datalist>

            <label htmlFor="ssh-category">Danh mục</label>
            <input
              id="ssh-category"
              list="ssh-category-form-options"
              value={form.category}
              maxLength={200}
              disabled={busy}
              onChange={(event) =>
                set("category", event.target.value)
              }
            />

            <datalist id="ssh-category-form-options">
              {SUGGESTED_CATEGORIES.map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>

            <label htmlFor="ssh-tags">
              Tags (phân cách bằng dấu phẩy)
            </label>
            <input
              id="ssh-tags"
              value={tags}
              maxLength={1200}
              disabled={busy}
              onChange={(event) =>
                setTags(event.target.value)
              }
            />

            <label htmlFor="ssh-server-status">
              Trạng thái máy chủ (do người dùng khai báo)
            </label>
            <input
              id="ssh-server-status"
              value={form.serverStatus ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("serverStatus", event.target.value)
              }
            />

            <label htmlFor="ssh-dashboard">
              Dashboard URL
            </label>
            <input
              id="ssh-dashboard"
              type="url"
              value={form.dashboardUrl ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("dashboardUrl", event.target.value)
              }
            />

            <label htmlFor="ssh-notes">
              Secure Notes
            </label>
            <textarea
              id="ssh-notes"
              rows={3}
              value={form.notes}
              disabled={busy}
              onChange={(event) =>
                set("notes", event.target.value)
              }
            />

            <label className="password-check">
              <input
                id="ssh-favorite"
                type="checkbox"
                checked={form.favorite}
                disabled={busy}
                onChange={(event) =>
                  set("favorite", event.target.checked)
                }
              />
              Yêu thích
            </label>
          </section>

          <details className="ssh-advanced">
            <summary>Thông tin nâng cao</summary>

            <label htmlFor="ssh-cpu">CPU / vCPU</label>
            <input
              id="ssh-cpu"
              value={form.cpu ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("cpu", event.target.value)
              }
            />

            <label htmlFor="ssh-ram">RAM</label>
            <input
              id="ssh-ram"
              value={form.ram ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("ram", event.target.value)
              }
            />

            <label htmlFor="ssh-storage">
              SSD / NVMe
            </label>
            <input
              id="ssh-storage"
              value={form.storage ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("storage", event.target.value)
              }
            />

            <label htmlFor="ssh-bandwidth">
              Bandwidth
            </label>
            <input
              id="ssh-bandwidth"
              value={form.bandwidth ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("bandwidth", event.target.value)
              }
            />

            <label htmlFor="ssh-traffic">
              Traffic Limit
            </label>
            <input
              id="ssh-traffic"
              value={form.trafficLimit ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("trafficLimit", event.target.value)
              }
            />

            <label htmlFor="ssh-architecture">
              Architecture
            </label>
            <select
              id="ssh-architecture"
              value={
                form.architecture ?? "x86_64"
              }
              disabled={busy}
              onChange={(event) =>
                set(
                  "architecture",
                  event.target.value as SshArchitecture,
                )
              }
            >
              {SSH_ARCHITECTURES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>

            <label htmlFor="ssh-instance-type">
              Instance Type
            </label>
            <input
              id="ssh-instance-type"
              value={form.instanceType ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("instanceType", event.target.value)
              }
            />

            <label htmlFor="ssh-server-id">
              Server ID
            </label>
            <input
              id="ssh-server-id"
              value={form.serverId ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("serverId", event.target.value)
              }
            />

            <label htmlFor="ssh-datacenter">
              Datacenter
            </label>
            <input
              id="ssh-datacenter"
              value={form.datacenter ?? ""}
              disabled={busy}
              onChange={(event) =>
                set("datacenter", event.target.value)
              }
            />
          </details>

          {error && (
            <p className="form-error" role="alert">{error}</p>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={onClose}
            >
              Hủy
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={busy}
            >
              <Save size={17} />
              Lưu VPS
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
