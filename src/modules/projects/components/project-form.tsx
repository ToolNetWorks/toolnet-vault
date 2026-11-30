"use client";

import { useState, type FormEvent } from "react";
import { Check, ChevronDown, Pencil } from "lucide-react";
import type { NewProject, Project } from "@/core/vault/schema/types";
import { validateProject } from "@/core/vault/projects/validation";
import { PrivateSheet, useCloseOnBackground } from "@/components/vault/private-item-ui";
import { PROJECT_COLORS, PROJECT_COLOR_LABELS, PROJECT_ICONS, PROJECT_ICON_OPTIONS, ProjectIcon } from "./project-icon";
import { ProjectSwitch } from "./project-switch";

export function ProjectForm({ initial, busy, canUse, onClose, onSave }: {
  initial?: Project; busy: boolean; canUse: () => boolean; onClose: () => void; onSave: (input: NewProject) => Promise<void>;
}) {
  const [form, setForm] = useState<NewProject>({ name: initial?.name ?? "", description: initial?.description ?? "", icon: initial?.icon ?? "folder", color: initial?.color ?? "", repositoryUrl: initial?.repositoryUrl ?? "", websiteUrl: initial?.websiteUrl ?? "", pinned: initial?.pinned ?? false, favorite: initial?.favorite ?? false, archived: initial?.archived ?? false });
  const [error, setError] = useState("");
  const [iconsOpen, setIconsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const disabled = busy || saving;
  useCloseOnBackground(onClose);
  const change = (patch: Partial<NewProject>) => { if (canUse()) setForm((value) => ({ ...value, ...patch })); };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled || !canUse()) return;
    setError("");
    setSaving(true);
    try {
      const input = { ...form, name: form.name.trim(), repositoryUrl: form.repositoryUrl?.trim(), websiteUrl: form.websiteUrl?.trim() };
      validateProject({ ...input, id: "draft", createdAt: 0, updatedAt: 0 });
      await onSave(input);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Không thể lưu dự án."); }
    finally { setSaving(false); }
  }
  const title = initial ? "Sửa dự án" : "Dự án mới";
  return <PrivateSheet title={title} onClose={onClose} className="project-sheet" navigation={<header className="project-sheet-header">
    <button type="button" className="project-text-button" disabled={saving} onClick={onClose}>Hủy</button><h2>{title}</h2>
    <button type="submit" form="project-editor" className="project-save-button" disabled={disabled || !form.name.trim()}>{saving ? "Đang lưu…" : "Lưu"}</button>
  </header>}>
    <form id="project-editor" className="project-editor" autoComplete="off" onSubmit={submit}>
      <fieldset className="project-editor-fields" disabled={disabled}>
        <div className="project-identity"><button type="button" className="project-icon-trigger" aria-label="Chọn biểu tượng" aria-expanded={iconsOpen} aria-controls="project-icon-picker" onClick={() => setIconsOpen(!iconsOpen)}><ProjectIcon icon={form.icon} color={form.color} /><span className="project-icon-edit"><Pencil size={12} /></span></button><span>Chạm để đổi biểu tượng</span></div>
        {iconsOpen && <div id="project-icon-picker" className="project-icon-picker" role="group" aria-label="Biểu tượng dự án">{PROJECT_ICON_OPTIONS.map(({ value, label }) => {
          const Icon = PROJECT_ICONS[value];
          return <button key={value} type="button" aria-label={label} aria-pressed={form.icon === value} onClick={() => { change({ icon: value }); setIconsOpen(false); }}><Icon size={24} /><span>{label}</span></button>;
        })}</div>}
        <div className="project-field"><label htmlFor="project-name">Tên dự án</label><input id="project-name" required maxLength={200} placeholder="Ví dụ: Ứng dụng của tôi" value={form.name} onChange={(event) => change({ name: event.target.value })} /></div>
        <div className="project-field"><label htmlFor="project-description">Mô tả <span>Tùy chọn</span></label><textarea id="project-description" rows={2} maxLength={4000} placeholder="Một vài điều về dự án…" value={form.description} onChange={(event) => change({ description: event.target.value })} /></div>
        <div className="project-color-field" role="group" aria-label="Màu nhận diện"><span>Màu nhận diện</span><div className="project-color-picker">{PROJECT_COLORS.map((color, index) => <button type="button" key={color} aria-label={PROJECT_COLOR_LABELS[index]} aria-pressed={(form.color || "") === color} onClick={() => change({ color })}><span style={{ backgroundColor: color || "var(--muted)" }}>{(form.color || "") === color && <Check size={16} strokeWidth={3} />}</span></button>)}</div></div>
        <details className="project-additional"><summary>Thông tin bổ sung<ChevronDown size={17} /></summary><div className="project-additional-fields">
          <div className="project-field"><label htmlFor="project-repository">Kho mã nguồn <span>Tùy chọn</span></label><input id="project-repository" type="url" inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={2048} placeholder="https://github.com/…" value={form.repositoryUrl} onChange={(event) => change({ repositoryUrl: event.target.value })} /></div>
          <div className="project-field"><label htmlFor="project-website">Trang web <span>Tùy chọn</span></label><input id="project-website" type="url" inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={2048} placeholder="https://…" value={form.websiteUrl} onChange={(event) => change({ websiteUrl: event.target.value })} /></div>
          <ProjectSwitch label="Yêu thích" checked={form.favorite} onChange={(favorite) => change({ favorite })} />
        </div></details>
        <ProjectSwitch label="Ghim dự án" checked={form.pinned} onChange={(pinned) => change({ pinned })} />
        {error && <p className="form-error" role="alert">{error}</p>}
      </fieldset>
    </form>
  </PrivateSheet>;
}
