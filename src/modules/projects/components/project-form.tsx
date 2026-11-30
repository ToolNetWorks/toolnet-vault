"use client";

import { useState, type FormEvent } from "react";
import type { NewProject, Project } from "@/core/vault/schema/types";
import { validateProject } from "@/core/vault/projects/validation";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { PROJECT_COLORS, PROJECT_ICONS } from "./project-icon";

export function ProjectForm({ initial, busy, canUse, onClose, onSave }: {
  initial?: Project; busy: boolean; canUse: () => boolean; onClose: () => void; onSave: (input: NewProject) => Promise<void>;
}) {
  const [form, setForm] = useState<NewProject>({ name: initial?.name ?? "", description: initial?.description ?? "", icon: initial?.icon ?? "folder", color: initial?.color ?? "", repositoryUrl: initial?.repositoryUrl ?? "", websiteUrl: initial?.websiteUrl ?? "", pinned: initial?.pinned ?? false, favorite: initial?.favorite ?? false, archived: initial?.archived ?? false });
  const [error, setError] = useState("");
  useCloseOnBackground(onClose);
  const change = (patch: Partial<NewProject>) => { if (canUse()) setForm((value) => ({ ...value, ...patch })); };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !canUse()) return;
    setError("");
    try {
      const input = { ...form, name: form.name.trim(), repositoryUrl: form.repositoryUrl?.trim(), websiteUrl: form.websiteUrl?.trim() };
      validateProject({ ...input, id: "draft", createdAt: 0, updatedAt: 0 });
      await onSave(input);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu Project."); }
  }
  return <PrivateSheet title={initial ? "Chỉnh sửa Project" : "Tạo Project"} onClose={onClose} error={error}>
    <form className="vault-form" autoComplete="off" onSubmit={submit}>
      <fieldset className="private-form-fields" disabled={busy}>
        <label htmlFor="project-name">Tên Project</label>
        <input id="project-name" required maxLength={200} value={form.name} onChange={(event) => change({ name: event.target.value })} />
        <details className="advanced-settings"><summary>Thông tin thêm (tùy chọn)</summary><div className="advanced-fields">
          <label htmlFor="project-description">Mô tả</label><textarea id="project-description" rows={3} maxLength={4000} value={form.description} onChange={(event) => change({ description: event.target.value })} />
          <label htmlFor="project-icon">Biểu tượng</label><select id="project-icon" value={form.icon} onChange={(event) => change({ icon: event.target.value })}>{Object.keys(PROJECT_ICONS).map((icon) => <option key={icon} value={icon}>{icon}</option>)}</select>
          <label htmlFor="project-color">Màu nhận diện</label><select id="project-color" value={form.color} onChange={(event) => change({ color: event.target.value })}>{PROJECT_COLORS.map((color, index) => <option key={color} value={color}>{index === 0 ? "Mặc định" : `Xám ${index}`}</option>)}</select>
          <label htmlFor="project-repository">Repository URL</label><input id="project-repository" type="url" inputMode="url" autoCapitalize="none" maxLength={2048} value={form.repositoryUrl} onChange={(event) => change({ repositoryUrl: event.target.value })} />
          <label htmlFor="project-website">Website URL</label><input id="project-website" type="url" inputMode="url" autoCapitalize="none" maxLength={2048} value={form.websiteUrl} onChange={(event) => change({ websiteUrl: event.target.value })} />
          <label className="password-check"><input type="checkbox" checked={form.pinned} onChange={(event) => change({ pinned: event.target.checked })} />Ghim Project</label>
          <label className="password-check"><input type="checkbox" checked={form.favorite} onChange={(event) => change({ favorite: event.target.checked })} />Yêu thích</label>
        </div></details>
      </fieldset>
      <div className="form-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Hủy</button><button type="submit" className="primary-button" disabled={busy}>Lưu Project</button></div>
    </form>
  </PrivateSheet>;
}
