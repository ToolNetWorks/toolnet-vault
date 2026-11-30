"use client";

import { createContext, useContext } from "react";
import { ItemDraftContext } from "./item-form";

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
  if (draft) return <div className="item-project-picker">{project && <ProjectFormNotice />}
    {!draft.projects.length && <p className="form-help">Chưa có Project. Bạn có thể thêm liên kết sau.</p>}
    {draft.projects.map((entry) => <label className="password-check" key={entry.id}><input type="checkbox" disabled={disabled} checked={draft.projectIds.includes(entry.id)} onChange={(event) => draft.setProjectIds(event.target.checked ? [...draft.projectIds, entry.id] : draft.projectIds.filter((id) => id !== entry.id))} />{entry.name}{entry.archived ? " · Đã lưu trữ" : ""}</label>)}
  </div>;
  if (project !== null) return <ProjectFormNotice />;
  return <>
    <label htmlFor={id}>Project</label>
    <input id={id} value={value} maxLength={200} list={`${id}-options`} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    <datalist id={`${id}-options`}>{options.map((option) => <option key={option} value={option} />)}</datalist>
  </>;
}
