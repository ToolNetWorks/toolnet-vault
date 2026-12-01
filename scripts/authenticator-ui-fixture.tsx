// The real AppShell with a synthetic Vault controller; no production route.
import { createRoot } from "react-dom/client";
import { AppShell } from "../src/components/layout/app-shell";
import { setActiveVaultTab } from "../src/components/layout/default-tab-preferences";
import "../src/app/globals.css";

setActiveVaultTab("authenticator");
createRoot(document.getElementById("root")!).render(<AppShell preview={false} accessTeamDomain="" version="1.1.0" email="fixture@example.test" />);
