"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Search, Star, X } from "lucide-react";
import type { VaultDataWithItems, VaultItem, VaultItemType } from "@/core/vault/schema/types";
import { buildSearchIndex, searchIndex, type SearchEntry, type SearchFilters } from "../utils/search-engine";

const TYPES: Array<{ value: VaultItemType | "all"; label: string }> = [
  { value: "all", label: "Tất cả" }, { value: "totp", label: "Authenticator" },
  { value: "password", label: "Mật khẩu" }, { value: "api_key", label: "API Keys" },
  { value: "ssh", label: "VPS & SSH" }, { value: "environment", label: "Environment" },
  { value: "secure_note", label: "Ghi chú" }, { value: "recovery_codes", label: "Recovery Codes" },
  { value: "custom", label: "Tùy chỉnh" },
];

const TYPE_LABEL: Record<VaultItemType, string> = {
  totp: "Authenticator", password: "Mật khẩu", api_key: "API Key", ssh: "VPS & SSH",
  environment: "Environment", secure_note: "Ghi chú bảo mật", recovery_codes: "Recovery Codes", custom: "Tùy chỉnh",
};

export function GlobalSearch({
  data, open, onClose, onOpenItem, projects, categories, tags,
}: {
  data: VaultDataWithItems;
  open: boolean;
  onClose: () => void;
  onOpenItem: (item: VaultItem) => void;
  projects: string[];
  categories: string[];
  tags: string[];
}) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<SearchFilters>({ type: "all" });
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const index = useMemo(() => buildSearchIndex(data), [data]);
  const itemById = useMemo(() => new Map(data.items.map((item) => [item.id, item])), [data]);
  const results = useMemo(() => searchIndex(index, query, filters), [filters, index, query]);

  useEffect(() => {
    inputRef.current?.focus();
    const overlay = inputRef.current?.closest<HTMLElement>(".global-search-overlay");
    const resize = () => {
      overlay?.style.setProperty("--search-height", `${window.visualViewport?.height ?? innerHeight}px`);
      overlay?.style.setProperty("--search-top", `${window.visualViewport?.offsetTop ?? 0}px`);
    };
    resize();
    window.visualViewport?.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("scroll", resize);
    return () => {
      window.visualViewport?.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("scroll", resize);
    };
  }, []);

  useEffect(() => {
    document.getElementById(`vault-search-option-${activeIndex}`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, query, filters]);

  if (!open) return null;

  function choose(result?: SearchEntry) {
    if (!result) return;
    const item = itemById.get(result.id);
    if (!item) return;
    onOpenItem(item);
    setQuery("");
    onClose();
  }

  function updateQuery(value: string) {
    setQuery(value);
    setActiveIndex(0);
  }

  function updateFilters(update: (current: SearchFilters) => SearchFilters) {
    setFilters(update);
    setActiveIndex(0);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      setQuery("");
      onClose();
      return;
    }
    if (event.key === "Tab") {
      const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]',
      )).filter((element) => element.getAttribute("aria-hidden") !== "true");
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && event.target === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && event.target === last) {
        event.preventDefault();
        first?.focus();
      }
      return;
    }
    if (event.target !== inputRef.current) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, Math.min(index + 1, Math.min(results.length, 50) - 1)));
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      choose(results[activeIndex]);
    }
  }

  const visible = results.slice(0, 50);
  const projectsSet = projects;
  const categoriesSet = categories;
  const tagsSet = tags;

  return (
    <div className="global-search-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="global-search-dialog" role="dialog" aria-modal="true" aria-labelledby="global-search-title" onKeyDown={handleKeyDown}>
        <h2 className="visually-hidden" id="global-search-title">Tìm kiếm Vault</h2>
        <div className="global-search-input-row">
          <Search size={19} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Tìm trong Vault..."
            aria-label="Tìm kiếm trong Vault"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={true}
            aria-controls="vault-search-results"
            aria-activedescendant={results[activeIndex] ? `vault-search-option-${activeIndex}` : undefined}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          {query && <button type="button" className="icon-button" aria-label="Xóa từ khóa" onClick={() => updateQuery("")}><X size={17} /></button>}
          <button type="button" className="secondary-button global-search-cancel" onClick={onClose}>Hủy</button>
        </div>
        <div className="global-search-filters" aria-label="Bộ lọc tìm kiếm">
          <select aria-label="Loại dữ liệu" value={filters.type ?? "all"} onChange={(event) => updateFilters((current) => ({ ...current, type: event.target.value as VaultItemType | "all" }))}>
            {TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
          </select>
          <select aria-label="Lọc theo project" value={filters.project ?? ""} onChange={(event) => updateFilters((current) => ({ ...current, project: event.target.value || undefined }))}>
            <option value="">Mọi project</option>{projectsSet.map((project) => <option key={project} value={project}>{project}</option>)}
          </select>
          <select aria-label="Lọc theo category" value={filters.category ?? ""} onChange={(event) => updateFilters((current) => ({ ...current, category: event.target.value || undefined }))}>
            <option value="">Mọi danh mục</option>{categoriesSet.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          <select aria-label="Lọc theo tag" value={filters.tags?.[0] ?? ""} onChange={(event) => updateFilters((current) => ({ ...current, tags: event.target.value ? [event.target.value] : [] }))}>
            <option value="">Mọi nhãn</option>{tagsSet.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
          </select>
          <label className="global-search-favorite"><input type="checkbox" checked={Boolean(filters.favoritesOnly)} onChange={(event) => updateFilters((current) => ({ ...current, favoritesOnly: event.target.checked }))} />Yêu thích</label>
        </div>
        <div className="global-search-count" role="status">{results.length} kết quả</div>
        <div id="vault-search-results" className="global-search-results" role="listbox" aria-label="Kết quả tìm kiếm">
          {visible.length === 0 ? <p className="global-search-empty">{query ? "Không tìm thấy mục phù hợp." : "Nhập từ khóa để tìm trong metadata Vault."}</p> : visible.map((result, index) => <button
            type="button"
            role="option"
            id={`vault-search-option-${index}`}
            aria-selected={index === activeIndex}
            className={index === activeIndex ? "global-search-result active" : "global-search-result"}
            key={`${result.type}:${result.id}`}
            onMouseEnter={() => setActiveIndex(index)}
            onClick={() => choose(result)}
          >
            <span className="search-result-icon" aria-hidden="true">{iconFor(result.type)}</span>
            <span className="search-result-info"><strong>{result.title}</strong><small>{TYPE_LABEL[result.type]}{result.metadata ? ` · ${result.metadata}` : ""}</small></span>
            {result.favorite && <Star size={15} fill="currentColor" aria-label="Yêu thích" />}
          </button>)}
          {results.length > visible.length && <p className="global-search-empty">Hiển thị 50 trong {results.length} kết quả.</p>}
        </div>
        <p className="global-search-hint">↑↓ di chuyển · Enter mở · Esc đóng</p>
      </section>
    </div>
  );
}

export function itemDisplayMetadata(item: VaultItem): string {
  switch (item.type) {
    case "totp": return item.category || item.project || "";
    case "password": return [item.serviceName, item.username, item.project].filter(Boolean).join(" · ");
    case "api_key": return [item.provider, item.project, item.environment].filter(Boolean).join(" · ");
    case "ssh": return [item.provider, item.region, item.project].filter(Boolean).join(" · ");
    case "environment": return [item.projectName || item.project, item.serviceName, item.environment, item.filename].filter(Boolean).join(" · ");
    case "secure_note": return [item.category, item.project].filter(Boolean).join(" · ");
    case "recovery_codes": return [item.provider || item.service, item.account, item.project].filter(Boolean).join(" · ");
    case "custom": return [item.category, item.project].filter(Boolean).join(" · ");
  }
}

export function itemTypeLabel(type: VaultItemType): string { return TYPE_LABEL[type]; }

function iconFor(type: VaultItemType): string {
  switch (type) {
    case "totp": return "◉";
    case "password": return "⌑";
    case "api_key": return "⌘";
    case "ssh": return "▤";
    case "environment": return "{}";
    case "secure_note": return "▧";
    case "recovery_codes": return "◇";
    case "custom": return "□";
  }
}
