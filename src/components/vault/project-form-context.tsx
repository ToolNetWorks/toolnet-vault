"use client";

import { createContext, useContext } from "react";

export const ProjectFormContext = createContext<string | null>(null);

export function ProjectFormNotice() {
  const project = useContext(ProjectFormContext);
  return project ? <p className="project-form-notice">Project: <strong>{project}</strong></p> : null;
}

export function ProjectField({ id, value, onChange, options = [], disabled = false }: {
  id: string; value: string; onChange: (value: string) => void; options?: readonly string[]; disabled?: boolean;
}) {
  const project = useContext(ProjectFormContext);
  if (project !== null) return <ProjectFormNotice />;
  return <>
    <label htmlFor={id}>Project</label>
    <input id={id} value={value} maxLength={200} list={`${id}-options`} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    <datalist id={`${id}-options`}>{options.map((option) => <option key={option} value={option} />)}</datalist>
  </>;
}
