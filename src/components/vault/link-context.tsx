"use client";
import { createContext, useContext } from "react";
import type { useVault } from "@/core/vault/use-vault";
import type { VaultItemType } from "@/core/vault/schema/types";
import type { RelatedCreation } from "@/core/vault/services/operations";

export const LinkContext = createContext<{ vault: ReturnType<typeof useVault>; open: (id: string) => void; create: (type: VaultItemType, provider: string, options: RelatedCreation) => void; project: (id: string) => void } | null>(null);
export const useItemLinks = () => useContext(LinkContext);
export const RelatedProviderContext = createContext("");
export const useRelatedProvider = () => useContext(RelatedProviderContext);
export const CurrentProjectContext = createContext<string | undefined>(undefined);
