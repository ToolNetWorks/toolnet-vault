import { headers } from "next/headers";
import { notFound } from "next/navigation";

import {
  verifyCloudflareAccess,
} from "@/core/auth/cloudflare";

import {
  VaultShell,
} from "@/components/layout/vault-shell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const requestHeaders = await headers();

  const user = await verifyCloudflareAccess(
    requestHeaders,
  );

  if (!user) {
    notFound();
  }

  return <VaultShell email={user.email} />;
}
