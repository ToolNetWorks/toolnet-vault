export type EnvLineKind =
  | "assignment"
  | "comment"
  | "blank"
  | "unsupported";

export type EnvQuote = "none" | "'" | '"';

export interface EnvAssignment {
  occurrence: number;
  exportPrefix: string;
  keyRaw: string;
  eqRaw: string;
  valueRaw: string;
  inlineCommentRaw: string;
  quote: EnvQuote;
  value: string;
  multiline: boolean;
  keyValid: boolean;
}

export interface EnvLine {
  raw: string;
  eol: "" | "\n" | "\r\n" | "\r";
  kind: EnvLineKind;
  index: number;
  assignment?: EnvAssignment;
  warning?: string;
}

export interface EnvVariable {
  occurrence: number;
  lineIndex: number;
  key: string;
  value: string;
  keyValid: boolean;
  empty: boolean;
  multiline: boolean;
}

export interface ParsedEnv {
  raw: string;
  hasBom: boolean;
  eol: "\n" | "\r\n" | "\r";
  lines: EnvLine[];
  variables: EnvVariable[];
}

const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

function splitLines(
  body: string,
): { text: string; eol: EnvLine["eol"] }[] {
  const result: {
    text: string;
    eol: EnvLine["eol"];
  }[] = [];

  let position = 0;
  while (position < body.length) {
    let newline = position;
    while (
      newline < body.length &&
      body[newline] !== "\n" &&
      body[newline] !== "\r"
    ) {
      newline += 1;
    }

    const text = body.slice(position, newline);
    if (newline >= body.length) {
      result.push({ text, eol: "" });
      break;
    }

    if (
      body[newline] === "\r" &&
      body[newline + 1] === "\n"
    ) {
      result.push({ text, eol: "\r\n" });
      position = newline + 2;
    } else {
      result.push({
        text,
        eol: body[newline] === "\r" ? "\r" : "\n",
      });
      position = newline + 1;
    }
  }

  if (!body.length) {
    result.push({ text: "", eol: "" });
  }

  return result;
}

function closingQuote(
  text: string,
  quote: "\"" | "'",
): number {
  for (let index = 1; index < text.length; index += 1) {
    const character = text[index];
    if (
      quote === "\"" &&
      character === "\\"
    ) {
      index += 1;
      continue;
    }
    if (character === quote) return index;
  }
  return -1;
}

function decodeValue(
  valueRaw: string,
  quote: EnvQuote,
): string {
  if (quote === "'") {
    return valueRaw.slice(1, -1);
  }
  if (quote === "\"") {
    return valueRaw
      .slice(1, -1)
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, "\r")
      .replace(/\\t/g, "\t")
      .replace(/\\"/g, "\"")
      .replace(/\\\\/g, "\\");
  }
  return valueRaw;
}

export function encodeEnvValue(
  value: string,
  quote: EnvQuote = "none",
): string {
  if (quote === "'" && !value.includes("'")) {
    return `'${value}'`;
  }
  if (
    quote === "none" &&
    !/[\s#\\"']/.test(value) &&
    !value.includes("=")
  ) {
    return value;
  }
  return `"${value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, "\\\"")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r")
    .replace(/\t/g, "\\t")}"`;
}

function detectEol(
  lines: { eol: EnvLine["eol"] }[],
): ParsedEnv["eol"] {
  for (const line of lines) {
    if (line.eol === "\r\n") return "\r\n";
    if (line.eol === "\r") return "\r";
    if (line.eol === "\n") return "\n";
  }
  return "\n";
}

export function parseEnv(content: string): ParsedEnv {
  const hasBom = content.startsWith("\uFEFF");
  const body = hasBom ? content.slice(1) : content;
  const pieces = splitLines(body);
  const eol = detectEol(pieces);

  const lines: EnvLine[] = [];
  const variables: EnvVariable[] = [];
  let cursor = 0;

  while (cursor < pieces.length) {
    const piece = pieces[cursor];
    const index = lines.length;

    if (!piece.text.trim()) {
      lines.push({
        raw: piece.text + piece.eol,
        eol: piece.eol,
        kind: "blank",
        index,
      });
      cursor += 1;
      continue;
    }

    if (/^\s*#/.test(piece.text)) {
      lines.push({
        raw: piece.text + piece.eol,
        eol: piece.eol,
        kind: "comment",
        index,
      });
      cursor += 1;
      continue;
    }

    const header = /^([ \t]*)(export[ \t]+)?([^\s=]+)([ \t]*)(=(?:[ \t]*)?)?([\s\S]*)$/.exec(
      piece.text,
    );

    if (!header || !header[5]?.startsWith("=")) {
      lines.push({
        raw: piece.text + piece.eol,
        eol: piece.eol,
        kind: "unsupported",
        index,
        warning:
          "Dòng không phải phép gán KEY=value; giữ nguyên dạng văn bản.",
      });
      cursor += 1;
      continue;
    }

    const exportPrefix = (header[1] ?? "") + (header[2] ?? "");
    const keyRaw = header[3];
    const eqRaw = header[4] + header[5];
    const remainder = header[6] ?? "";
    const quote: EnvQuote =
      remainder.startsWith("\"") ||
      remainder.startsWith("'")
        ? (remainder[0] as "\"" | "'")
        : "none";

    let valueRaw = remainder;
    let inlineCommentRaw = "";
    let multiline = false;
    let raw = piece.text + piece.eol;
    let consumed = 1;

    if (quote !== "none") {
      let end = closingQuote(valueRaw, quote);
      if (end < 0) {
        valueRaw += piece.eol;
        while (
          end < 0 &&
          cursor + consumed < pieces.length
        ) {
          const next = pieces[cursor + consumed];
          valueRaw += next.text + next.eol;
          raw += next.text + next.eol;
          consumed += 1;
          end = closingQuote(valueRaw, quote);
        }
      }
      if (end < 0) {
        lines.push({
          raw,
          eol: piece.eol,
          kind: "unsupported",
          index,
          warning:
            "Giá trị đặt trong dấu ngoặc kép chưa được đóng; giữ nguyên dạng văn bản.",
        });
        cursor += consumed;
        continue;
      }
      inlineCommentRaw = valueRaw.slice(end + 1);
      valueRaw = valueRaw.slice(0, end + 1);
      multiline = consumed > 1;
    } else {
      const commentMatch = /(\s+#[\s\S]*)$/.exec(remainder);
      if (commentMatch) {
        valueRaw = remainder.slice(
          0,
          remainder.length - commentMatch[0].length,
        );
        inlineCommentRaw = commentMatch[0];
      }
    }

    const assignment: EnvAssignment = {
      occurrence: variables.length,
      exportPrefix,
      keyRaw,
      eqRaw,
      valueRaw,
      inlineCommentRaw,
      quote,
      value: decodeValue(valueRaw, quote),
      multiline,
      keyValid: KEY_PATTERN.test(keyRaw),
    };
    const variable: EnvVariable = {
      occurrence: assignment.occurrence,
      lineIndex: index,
      key: keyRaw,
      value: assignment.value,
      keyValid: assignment.keyValid,
      empty: assignment.value.length === 0,
      multiline,
    };

    lines.push({
      raw,
      eol: piece.eol,
      kind: "assignment",
      index,
      assignment,
    });
    variables.push(variable);
    cursor += consumed;
  }

  return {
    raw: content,
    hasBom,
    eol,
    lines,
    variables,
  };
}

export function serializeEnv(
  parsed: ParsedEnv,
): string {
  return (
    (parsed.hasBom ? "\uFEFF" : "") +
    parsed.lines.map((line) => line.raw).join("")
  );
}

function rebuildLine(
  line: EnvLine,
  assignment: EnvAssignment,
): EnvLine {
  const raw =
    assignment.exportPrefix +
    assignment.keyRaw +
    assignment.eqRaw +
    assignment.valueRaw +
    assignment.inlineCommentRaw +
    line.eol;
  return { ...line, raw, assignment };
}

function findAssignmentLine(
  parsed: ParsedEnv,
  occurrence: number,
): EnvLine | undefined {
  return parsed.lines.find(
    (line) =>
      line.assignment?.occurrence === occurrence,
  );
}

function ensureEol(
  lines: EnvLine[],
  position: number,
  eol: string,
): EnvLine[] {
  if (position <= 0) return lines;
  const previous = lines[position - 1];
  if (previous.eol) return lines;

  const next = [...lines];
  next[position - 1] = {
    ...previous,
    raw: previous.raw + eol,
    eol: eol as EnvLine["eol"],
  };
  return next;
}

function reparse(lines: EnvLine[], hasBom: boolean): ParsedEnv {
  return parseEnv(
    (hasBom ? "\uFEFF" : "") +
      lines.map((line) => line.raw).join(""),
  );
}

export function setVariableValue(
  parsed: ParsedEnv,
  occurrence: number,
  value: string,
): ParsedEnv {
  const line = findAssignmentLine(parsed, occurrence);
  if (
    !line?.assignment ||
    line.assignment.multiline
  ) {
    return parsed;
  }

  const next = [...parsed.lines];
  next[line.index] = rebuildLine(line, {
    ...line.assignment,
    valueRaw: encodeEnvValue(
      value,
      line.assignment.quote,
    ),
  });
  return reparse(next, parsed.hasBom);
}

export function setVariableKey(
  parsed: ParsedEnv,
  occurrence: number,
  key: string,
): ParsedEnv {
  const line = findAssignmentLine(parsed, occurrence);
  if (
    !line?.assignment ||
    line.assignment.multiline ||
    !KEY_PATTERN.test(key)
  ) {
    return parsed;
  }

  const next = [...parsed.lines];
  next[line.index] = rebuildLine(line, {
    ...line.assignment,
    keyRaw: key,
  });
  return reparse(next, parsed.hasBom);
}

export function addVariable(
  parsed: ParsedEnv,
  key: string,
  value: string,
  beforeOccurrence?: number,
): ParsedEnv {
  if (!KEY_PATTERN.test(key)) return parsed;

  const target = findAssignmentLine(
    parsed,
    beforeOccurrence ?? -1,
  );
  const position = target
    ? target.index
    : parsed.lines.length;
  const lines = ensureEol(
    parsed.lines,
    position,
    parsed.eol,
  );
  const entry: EnvLine = {
    raw: `${key}=${encodeEnvValue(value)}${parsed.eol}`,
    eol: parsed.eol,
    kind: "assignment",
    index: position,
  };
  lines.splice(position, 0, entry);
  return reparse(lines, parsed.hasBom);
}

export function removeVariable(
  parsed: ParsedEnv,
  occurrence: number,
): ParsedEnv {
  const line = findAssignmentLine(parsed, occurrence);
  if (!line?.assignment) return parsed;

  const lines = parsed.lines.filter(
    (entry) => entry.index !== line.index,
  );
  return reparse(lines, parsed.hasBom);
}

export function duplicateVariable(
  parsed: ParsedEnv,
  occurrence: number,
): ParsedEnv {
  const line = findAssignmentLine(parsed, occurrence);
  if (!line?.assignment) return parsed;

  const copy: EnvLine = {
    ...line,
    index: line.index + 1,
    assignment: {
      ...line.assignment,
      occurrence: -1,
    },
  };
  const lines = ensureEol(
    parsed.lines,
    copy.index,
    parsed.eol,
  );
  lines.splice(copy.index, 0, copy);
  return reparse(lines, parsed.hasBom);
}

export function moveVariable(
  parsed: ParsedEnv,
  occurrence: number,
  direction: -1 | 1,
): ParsedEnv {
  const line = findAssignmentLine(parsed, occurrence);
  if (!line?.assignment) return parsed;

  const target = line.index + direction;
  if (target < 0 || target >= parsed.lines.length) {
    return parsed;
  }
  const lines = [...parsed.lines];
  const [moved] = lines.splice(line.index, 1);
  lines.splice(target, 0, moved);
  return reparse(lines, parsed.hasBom);
}

export function addComment(
  parsed: ParsedEnv,
  comment: string,
  beforeOccurrence?: number,
): ParsedEnv {
  if (!comment || /[\r\n\u0000]/.test(comment)) {
    return parsed;
  }

  const target = findAssignmentLine(
    parsed,
    beforeOccurrence ?? -1,
  );
  const position = target
    ? target.index
    : parsed.lines.length;
  const lines = ensureEol(
    parsed.lines,
    position,
    parsed.eol,
  );
  lines.splice(position, 0, {
    raw: `# ${comment}${parsed.eol}`,
    eol: parsed.eol,
    kind: "comment",
    index: position,
  });
  return reparse(lines, parsed.hasBom);
}

export function replaceRaw(
  parsed: ParsedEnv,
  content: string,
): ParsedEnv {
  return parseEnv(content);
}
