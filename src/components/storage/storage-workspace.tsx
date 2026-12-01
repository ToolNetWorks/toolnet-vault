"use client";

import type { useVault } from "@/core/vault/use-vault";
import type { VaultDataWithItems } from "@/core/vault/schema/types";
import type { NavigationTarget } from "@/components/layout/vault-navigation";
import type { ProjectLocation } from "@/modules/projects/components/project-workspace";
import { LegacyStorageWorkspace } from "./legacy-storage-workspace";
import { StorageWorkspaceV3 } from "./storage-workspace-v3";

export interface StorageWorkspaceProps {
  data: VaultDataWithItems;
  vault?: ReturnType<typeof useVault>;
  preview?: boolean;
  onOpenAuthenticator?: (id?: string, create?: boolean) => void;
  navigationTarget?: NavigationTarget | null;
  onReturnFromTarget?: () => void;
  projectLocation?: ProjectLocation | null;
  onProjectLocation?: (location: ProjectLocation | null) => void;
  projectsHome?: boolean;
  onOpenProject?: (projectId: string) => void;
}

export function StorageWorkspace(props: StorageWorkspaceProps) {
  if (props.data.version === 3 && props.vault && !props.preview) {
    return <StorageWorkspaceV3
      data={props.data}
      vault={props.vault}
      onOpenAuthenticator={props.onOpenAuthenticator}
      navigationTarget={props.navigationTarget}
      onReturnFromTarget={props.onReturnFromTarget}
      onOpenProject={props.onOpenProject}
    />;
  }
  return <LegacyStorageWorkspace
    data={props.data}
    vault={props.vault}
    preview={props.preview}
    onOpenAuthenticator={props.onOpenAuthenticator}
    navigationTarget={props.navigationTarget}
    onReturnFromTarget={props.onReturnFromTarget}
    projectLocation={props.projectLocation}
    onProjectLocation={props.onProjectLocation}
    projectsHome={props.projectsHome}
  />;
}
