export const SSH_OPERATING_SYSTEMS: readonly string[] = [
  "Ubuntu",
  "Debian",
  "AlmaLinux",
  "Rocky Linux",
  "CentOS",
  "Fedora",
  "Arch Linux",
  "Alpine Linux",
  "Windows Server",
  "FreeBSD",
  "Custom OS",
];

export function isPresetOperatingSystem(
  value: string,
): boolean {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return false;
  return SSH_OPERATING_SYSTEMS.some(
    (name) => name.toLowerCase() === normalized,
  );
}

export function operatingSystemMark(
  value: string,
): string {
  const normalized = value.trim().toLowerCase();
  const preset = SSH_OPERATING_SYSTEMS.find(
    (name) => name.toLowerCase() === normalized,
  );
  if (preset) {
    return preset
      .split(/\s+/)
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }

  const letters = Array.from(value.trim()).filter(
    (character) => /\p{L}|\p{N}/u.test(character),
  );
  if (!letters.length) return "•";

  return (letters[0] + (letters[1] ?? ""))
    .toUpperCase();
}
