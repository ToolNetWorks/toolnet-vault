import { notFound } from "next/navigation";

import {
  VaultShell,
} from "@/components/layout/vault-shell";

export const dynamic = "force-dynamic";

export default function PreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  if (process.env.VAULT_UI_PREVIEW !== "true") {
    notFound();
  }

  return <VaultShell preview />;
}
