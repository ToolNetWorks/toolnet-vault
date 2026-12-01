"use client";

import { createContext, useContext } from "react";
import { ItemDraftContext } from "./item-form";
import { SelectionPicker } from "./forms/selection-picker";
import { ChevronDown, Folder, Layers } from "lucide-react";

export const ProjectFormContext = createContext<string | null>(null);

export function ProjectFormNotice() {
  const project = useContext(ProjectFormContext);
  return project ? <p className="project-form-notice">Project: <strong>{project}</strong></p> : null;
}

export function ProjectField({ id, value, onChange, options = [], disabled = false }: {
  id: string; value: string; onChange: (value: string) => void; options?: readonly string[]; disabled?: boolean;
}) {
  const project = useContext(ProjectFormContext);
  const draft = useContext(ItemDraftContext);
  if (draft) return <div className="item-project-picker">
    <details className="credential-project-disclosure"><summary><Folder size={18} /><span><strong>{draft.projectIds.length ? draft.projects.filter((entry) => draft.projectIds.includes(entry.id)).map((entry) => entry.name).join(", ") : "Không thuộc Project"}</strong><small>{draft.projectIds.length > 1 ? `Chia sẻ trong ${draft.projectIds.length} Projects` : "Chọn một hoặc nhiều Projects"}</small></span><ChevronDown size={17} /></summary>
      <button type="button" className="credential-text-button" disabled={disabled || !draft.projectIds.length} onClick={() => { draft.setProjectIds([]); draft.setGroupIds?.([]); }}>Không thuộc Project</button>
      <SelectionPicker label="Project" options={draft.projects.map((entry) => ({ id: entry.id, title: entry.name, subtitle: entry.archived ? "Đã lưu trữ" : undefined }))} selected={draft.projectIds} disabled={disabled} empty="Chưa có Project. Bạn có thể thêm liên kết sau." onChange={(ids) => {
        draft.setProjectIds(ids);
        draft.setGroupIds?.((draft.groupIds ?? []).filter((groupId) => draft.groups?.find((group) => group.id === groupId)?.projectIds.some((projectId) => ids.includes(projectId))));
      }} />
    </details>
    {draft.setGroupIds && Boolean(draft.groups?.length) && <details className="credential-project-disclosure"><summary><Layers size={18} /><span><strong>{draft.groupIds?.length ? `${draft.groupIds.length} nhóm dịch vụ` : "Nhóm dịch vụ"}</strong><small>Tùy chọn · theo Project đã chọn</small></span><ChevronDown size={17} /></summary>
      <SelectionPicker label="nhóm dịch vụ" options={(draft.groups ?? []).filter((group) => group.projectIds.some((projectId) => draft.projectIds.includes(projectId))).map((group) => ({ id: group.id, title: group.name, subtitle: `${group.provider} · ${group.projectIds.length} Projects` }))} selected={draft.groupIds ?? []} disabled={disabled} empty="Chọn Project để xem các nhóm dịch vụ." onChange={(ids) => {
        const added = ids.filter((groupId) => !draft.groupIds?.includes(groupId));
        draft.setProjectIds([...new Set([...draft.projectIds, ...(draft.groups ?? []).filter((group) => added.includes(group.id)).flatMap((group) => group.projectIds)])]);
        draft.setGroupIds?.(ids);
      }} />
      <p className="form-help">Chọn nhóm dùng chung sẽ thêm mục vào các Projects của nhóm.</p>
    </details>}
  </div>;
  if (project !== null) return <ProjectFormNotice />;
  return <>
    <label htmlFor={id}>Project</label>
    <input id={id} value={value} maxLength={200} list={`${id}-options`} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    <datalist id={`${id}-options`}>{options.map((option) => <option key={option} value={option} />)}</datalist>
  </>;
}
