// QA entry point only. No application route imports this synthetic fixture.
import { Profiler } from "react";
import { createRoot } from "react-dom/client";
import { AppShell } from "../src/components/layout/app-shell";
import { setActiveVaultTab } from "../src/components/layout/default-tab-preferences";
import type { VaultTab } from "../src/components/layout/tabs";
import "../src/app/globals.css";
import "../src/components/vault/forms/credential-experience.css";

const tab = new URLSearchParams(location.search).get("tab");
const tabs: VaultTab[] = ["projects", "authenticator", "storage", "settings"];
setActiveVaultTab(tabs.find((value) => value === tab) ?? "projects");
const commits: { phase: string; actualDuration: number }[] = [];
Object.assign(window, { __qaCommits: commits });
createRoot(document.getElementById("root")!).render(
  <Profiler id="release" onRender={(_id, phase, actualDuration) => {
    commits.push({ phase, actualDuration });
  }}>
    <AppShell preview={false} version="1.2.0" email="fixture@example.test" />
  </Profiler>,
);
