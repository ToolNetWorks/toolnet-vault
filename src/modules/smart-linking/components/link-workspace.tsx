"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { useVault } from "@/core/vault/use-vault";
import type { VaultItemType } from "@/core/vault/schema/types";
import type { RelatedCreation } from "@/core/vault/services/operations";
import { LinkContext, RelatedProviderContext } from "@/components/vault/link-context";
import { useCloseOnBackground } from "@/components/vault/private-item-ui";
import { ProjectItem } from "@/modules/projects/components/project-item";
import { confirmItemNavigation } from "@/components/vault/item-form";

interface Frame { id?: string; type: VaultItemType; provider?: string; related?: RelatedCreation }
export function LinkWorkspace({ vault, onProject, children }: { vault: ReturnType<typeof useVault>; onProject: (id: string) => void; children: ReactNode }) {
  const [frames, setFrames] = useState<Frame[]>([]);
  const overlay = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  useCloseOnBackground(() => setFrames([]));
  const rememberFocus = () => { if (!frames.length && document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement; };
  const open = (id: string) => { if (!vault.canUse() || !confirmItemNavigation()) return; const item = vault.getItemById(id); if (item) { rememberFocus(); setFrames((previous) => [...previous, { id, type: item.type }]); } };
  const frame = frames[frames.length - 1];
  useEffect(() => {
    if (frame) {
      const dialog = overlay.current?.querySelector<HTMLElement>('[role="dialog"]');
      if (dialog) { dialog.tabIndex = -1; dialog.focus(); }
    } else {
      if (!document.hidden && returnFocus.current?.isConnected) returnFocus.current.focus();
      returnFocus.current = null;
    }
  }, [frame]);
  const projectId = frame?.related?.projectIds[0];
  return <LinkContext.Provider value={{ vault, open, create: (type, provider, related) => { if (vault.canUse() && confirmItemNavigation()) { rememberFocus(); setFrames((previous) => [...previous, { type, provider, related }]); } }, project: (id) => { if (vault.canUse() && confirmItemNavigation()) { setFrames([]); onProject(id); } } }}>
    <div style={{ display: "contents" }} inert={Boolean(frame)} aria-hidden={frame ? true : undefined}>{children}</div>
    {frame && <div ref={overlay} style={{ display: "contents" }} onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); if (confirmItemNavigation()) setFrames((previous) => previous.slice(0, -1)); }
      if (event.key !== "Tab") return;
      const dialog = overlay.current?.querySelector<HTMLElement>('[role="dialog"]');
      const focusable = [...(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], summary, [tabindex="0"]') ?? [])].filter((element) => element.getClientRects().length);
      const first = focusable[0]; const last = focusable.at(-1);
      if (!first) { event.preventDefault(); dialog?.focus(); }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog)) { event.preventDefault(); first.focus(); }
    }}><RelatedProviderContext.Provider value={frame.provider ?? ""}><ProjectItem key={`${frames.length}:${frame.id ?? frame.type}`} vault={vault} projectId={projectId} projectName={projectId ? vault.getProjectById(projectId)?.name : undefined} type={frame.type} itemId={frame.id} related={frame.related} onOpen={(item) => open(item.id)} onClose={() => setFrames((previous) => previous.slice(0, -1))} /></RelatedProviderContext.Provider></div>}
  </LinkContext.Provider>;
}
