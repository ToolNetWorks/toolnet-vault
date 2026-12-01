// Synthetic, isolated Settings fixture. Never imported by an application route.
import { createRoot } from "react-dom/client";
import { AppShell } from "../src/components/layout/app-shell";
import { setActiveVaultTab } from "../src/components/layout/default-tab-preferences";
import "../src/app/globals.css";
import "../src/components/vault/forms/credential-experience.css";

setActiveVaultTab("settings");
createRoot(document.getElementById("root")!).render(
  <AppShell preview={false} version="1.1.0" email="fixture@example.test" />,
);
