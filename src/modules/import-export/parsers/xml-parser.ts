import {
  MAX_IMPORT_DEPTH,
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_NODES,
  assertImportSize,
} from "../utils/import-limits";

export interface XmlNode {
  name: string;
  attributes: Record<string, string>;
  text: string;
  children: XmlNode[];
}

export interface SafeXmlOptions {
  maxBytes?: number;
  maxDepth?: number;
  maxNodes?: number;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeEntities(value: string): string {
  // Only the five predefined XML entities and bounded numeric references are
  // expanded. A bare '&' is inert text; an unknown named reference is fatal.
  return value.replace(/&([A-Za-z][A-Za-z0-9]*|#\d{1,7}|#x[0-9a-fA-F]{1,6});/g, (_all, token: string) => {
    if (token in ENTITIES) return ENTITIES[token];
    if (token.startsWith("#")) {
      const numeric =
        token[1] === "x" || token[1] === "X"
          ? Number.parseInt(token.slice(2), 16)
          : Number.parseInt(token.slice(1), 10);
      if (!Number.isSafeInteger(numeric) || numeric < 0 || numeric > 0x10ffff) {
        throw new Error("XML chứa thực thể số không hợp lệ.");
      }
      // Block control characters and surrogate code points.
      if (numeric < 0x20 || (numeric >= 0xd800 && numeric <= 0xdfff)) {
        throw new Error("XML chứa thực thể số không an toàn.");
      }
      return String.fromCodePoint(numeric);
    }
    throw new Error("XML chứa thực thể không được hỗ trợ.");
  });
}

/**
 * Minimal, non-validating XML reader for KeePass exports only.
 *
 * It is intentionally restrictive: DOCTYPE, ENTITY declarations, CDATA,
 * processing instructions, comments and external references are rejected, so
 * there is no entity expansion, no network access and no executable content.
 * Attachments and binary objects are never processed.
 */
export function parseSafeXml(
  text: string,
  options: SafeXmlOptions = {},
): XmlNode {
  const maxDepth = options.maxDepth ?? MAX_IMPORT_DEPTH;
  const maxNodes = options.maxNodes ?? MAX_IMPORT_NODES;

  assertImportSize(text, options.maxBytes ?? MAX_IMPORT_FILE_BYTES);
  if (/<!|\?>/i.test(text)) {
    throw new Error("XML chứa khai báo hoặc thực thể không được hỗ trợ.");
  }

  const source = text.startsWith("\uFEFF") ? text.slice(1) : text;
  const root: XmlNode = { name: "#document", attributes: {}, text: "", children: [] };
  const stack: XmlNode[] = [root];
  let nodes = 0;
  let cursor = 0;

  const appendText = (raw: string): void => {
    if (!raw) return;
    const decoded = decodeEntities(raw);
    const parent = stack[stack.length - 1];
    parent.text += decoded;
  };

  while (cursor < source.length) {
    const next = source.indexOf("<", cursor);
    if (next === -1) {
      appendText(source.slice(cursor));
      break;
    }
    appendText(source.slice(cursor, next));

    const end = source.indexOf(">", next + 1);
    if (end === -1) {
      throw new Error("XML có thẻ chưa đóng.");
    }
    const token = source.slice(next + 1, end);
    cursor = end + 1;

    if (token.startsWith("/")) {
      const name = token.slice(1).trim();
      const current = stack.pop();
      if (!current || current.name !== name) {
        throw new Error("XML có thẻ đóng không khớp.");
      }
      continue;
    }

    const selfClosing = token.endsWith("/");
    const body = (selfClosing ? token.slice(0, -1) : token).trim();
    const match = /^([A-Za-z_][\w.:-]*)([\s\S]*)$/.exec(body);
    if (!match) {
      throw new Error("XML có tên thẻ không hợp lệ.");
    }
    const name = match[1];
    const attributes: Record<string, string> = {};
    const attrPattern = /([A-Za-z_][\w.:-]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
    let attrMatch: RegExpExecArray | null;
    let consumed = 0;
    while ((attrMatch = attrPattern.exec(match[2])) !== null) {
      consumed += attrMatch[0].length;
      const value = decodeEntities(attrMatch[3] ?? attrMatch[4] ?? "");
      attributes[attrMatch[1]] = value;
    }
    if (match[2].slice(consumed).trim()) {
      throw new Error("XML có thuộc tính không hợp lệ.");
    }

    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("XML có quá nhiều phần tử.");
    }
    const node: XmlNode = { name, attributes, text: "", children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) {
      if (stack.length >= maxDepth) {
        throw new Error("XML có cấu trúc quá sâu.");
      }
      stack.push(node);
    }
  }

  if (stack.length !== 1) {
    throw new Error("XML có thẻ chưa đóng.");
  }
  if (root.children.length !== 1) {
    throw new Error("XML phải có đúng một phần tử gốc.");
  }
  return root.children[0];
}

export function xmlText(node: XmlNode, childName: string): string {
  const child = node.children.find((entry) => entry.name === childName);
  return child ? child.text.trim() : "";
}

export function xmlChildren(node: XmlNode, name: string): XmlNode[] {
  return node.children.filter((entry) => entry.name === name);
}
