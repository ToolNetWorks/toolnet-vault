export type SshProviderGroup =
  | "Cloud"
  | "VPS & Hosting"
  | "Khác";

export interface SshProviderPreset {
  name: string;
  group: SshProviderGroup;
  mark: string;
}

export const SSH_PROVIDER_GROUPS: readonly SshProviderGroup[] = [
  "Cloud",
  "VPS & Hosting",
  "Khác",
];

export const SSH_PROVIDER_PRESETS: readonly SshProviderPreset[] = [
  { name: "AWS EC2", group: "Cloud", mark: "AW" },
  { name: "Google Cloud", group: "Cloud", mark: "GC" },
  { name: "Microsoft Azure", group: "Cloud", mark: "AZ" },
  { name: "Oracle Cloud", group: "Cloud", mark: "OC" },
  { name: "Alibaba Cloud", group: "Cloud", mark: "AC" },
  { name: "Tencent Cloud", group: "Cloud", mark: "TC" },
  { name: "DigitalOcean", group: "VPS & Hosting", mark: "DO" },
  { name: "Vultr", group: "VPS & Hosting", mark: "VU" },
  { name: "Linode", group: "VPS & Hosting", mark: "LI" },
  { name: "Hetzner", group: "VPS & Hosting", mark: "HE" },
  { name: "OVHcloud", group: "VPS & Hosting", mark: "OV" },
  { name: "Contabo", group: "VPS & Hosting", mark: "CO" },
  { name: "Hostinger", group: "VPS & Hosting", mark: "HO" },
  { name: "VPS Việt Nam", group: "VPS & Hosting", mark: "VN" },
  { name: "Dedicated Server", group: "Khác", mark: "DS" },
  { name: "Self-hosted", group: "Khác", mark: "SH" },
  { name: "Custom Provider", group: "Khác", mark: "CP" },
];

export function isPresetProvider(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return false;
  return SSH_PROVIDER_PRESETS.some(
    (preset) =>
      preset.name.toLowerCase() === normalized,
  );
}

export function providerMark(value: string): string {
  const normalized = value.trim().toLowerCase();
  const preset = SSH_PROVIDER_PRESETS.find(
    (entry) =>
      entry.name.toLowerCase() === normalized,
  );
  if (preset) return preset.mark;

  const letters = Array.from(value.trim()).filter(
    (character) => /\p{L}|\p{N}/u.test(character),
  );
  if (!letters.length) return "•";

  return (letters[0] + (letters[1] ?? ""))
    .toUpperCase();
}
