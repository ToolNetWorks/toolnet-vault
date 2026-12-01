"use client";

import { Search } from "lucide-react";

export function GlobalSearchButton() {
  return <button type="button" className="icon-button" aria-label="Tìm kiếm toàn bộ Vault" aria-haspopup="dialog" onClick={() => window.dispatchEvent(new CustomEvent("vault:search"))}><Search size={20} aria-hidden="true" /></button>;
}
