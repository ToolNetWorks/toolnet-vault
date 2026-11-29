import { AppShell } from "./app-shell";

import packageInfo from "../../../package.json";

interface VaultShellProps {
  email?: string;
  preview?: boolean;
}

export function VaultShell({
  email,
  preview = false,
}: VaultShellProps) {
  return (
    <AppShell
      email={email}
      preview={preview}
      autoLockSeconds={Number(
        process.env.VAULT_AUTO_LOCK_SECONDS ?? "300"
      )}
      accessTeamDomain={
        process.env.CLOUDFLARE_ACCESS_TEAM_DOMAIN ?? ""
      }
      version={packageInfo.version}
    />
  );
}
