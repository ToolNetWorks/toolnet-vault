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
      version={packageInfo.version}
    />
  );
}
