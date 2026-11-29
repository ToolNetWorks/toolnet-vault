import type {
  ParsedEnv,
} from "./env-parser";

export type ComparisonStatus =
  | "common"
  | "only-a"
  | "only-b"
  | "changed"
  | "duplicate-a"
  | "duplicate-b";

export interface ComparisonRow {
  key: string;
  status: ComparisonStatus;
  emptyInA: boolean;
  emptyInB: boolean;
}

export interface EnvComparison {
  rows: ComparisonRow[];
  common: string[];
  onlyA: string[];
  onlyB: string[];
  changed: string[];
  duplicatesA: string[];
  duplicatesB: string[];
  emptyA: string[];
  emptyB: string[];
}

interface Index {
  values: Map<string, string>;
  counts: Map<string, number>;
  empties: Set<string>;
}

function indexOf(parsed: ParsedEnv): Index {
  const values = new Map<string, string>();
  const counts = new Map<string, number>();
  const empties = new Set<string>();

  for (const variable of parsed.variables) {
    if (!values.has(variable.key)) {
      values.set(variable.key, variable.value);
    }
    counts.set(
      variable.key,
      (counts.get(variable.key) ?? 0) + 1,
    );
    if (variable.empty) {
      empties.add(variable.key);
    }
  }

  return { values, counts, empties };
}

export function compareEnv(
  a: ParsedEnv,
  b: ParsedEnv,
): EnvComparison {
  const left = indexOf(a);
  const right = indexOf(b);
  const keys = Array.from(
    new Set([
      ...left.values.keys(),
      ...right.values.keys(),
    ]),
  ).sort((x, y) => x.localeCompare(y));

  const result: EnvComparison = {
    rows: [],
    common: [],
    onlyA: [],
    onlyB: [],
    changed: [],
    duplicatesA: [],
    duplicatesB: [],
    emptyA: [],
    emptyB: [],
  };

  for (const key of keys) {
    const inA = left.values.has(key);
    const inB = right.values.has(key);
    const emptyInA = left.empties.has(key);
    const emptyInB = right.empties.has(key);
    let status: ComparisonStatus;

    if ((left.counts.get(key) ?? 0) > 1) {
      status = "duplicate-a";
      result.duplicatesA.push(key);
    } else if ((right.counts.get(key) ?? 0) > 1) {
      status = "duplicate-b";
      result.duplicatesB.push(key);
    } else if (inA && inB) {
      if (left.values.get(key) !== right.values.get(key)) {
        status = "changed";
        result.changed.push(key);
      } else {
        status = "common";
        result.common.push(key);
      }
    } else if (inA) {
      status = "only-a";
      result.onlyA.push(key);
    } else {
      status = "only-b";
      result.onlyB.push(key);
    }

    if (emptyInA) result.emptyA.push(key);
    if (emptyInB) result.emptyB.push(key);

    result.rows.push({
      key,
      status,
      emptyInA,
      emptyInB,
    });
  }

  return result;
}

export function revealValue(
  parsed: ParsedEnv,
  key: string,
): string | null {
  for (const variable of parsed.variables) {
    if (variable.key === key) return variable.value;
  }
  return null;
}

export function missingKeysText(
  source: ParsedEnv,
  target: ParsedEnv,
): string {
  const targetKeys = new Set(
    target.variables.map((variable) => variable.key),
  );
  const seen = new Set<string>();
  const lines: string[] = [];

  for (const variable of source.variables) {
    if (
      !targetKeys.has(variable.key) &&
      !seen.has(variable.key)
    ) {
      seen.add(variable.key);
      lines.push(`${variable.key}=`);
    }
  }

  return lines.join(source.eol);
}

export function statusLabel(
  status: ComparisonStatus,
): string {
  switch (status) {
    case "common":
      return "Giống nhau";
    case "only-a":
      return "Chỉ có trong A";
    case "only-b":
      return "Chỉ có trong B";
    case "changed":
      return "Khác giá trị";
    case "duplicate-a":
      return "Trùng trong A";
    case "duplicate-b":
      return "Trùng trong B";
  }
}
