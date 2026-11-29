import { readBrowserCsv } from "./browser-shared";
import type { AdapterContext, AdapterResult } from "./types";

export function firefox(context: AdapterContext): AdapterResult {
  if (context.format === "generic-json") {
    const warnings: string[] = [
      "Firefox JSON không phải định dạng export chính thức được hỗ trợ; hãy dùng CSV từ Firefox.",
    ];
    return { raw: [], warnings, unsupportedFields: ["json"] };
  }

  const result = readBrowserCsv(
    context,
    {
      title: ["title", "name"],
      url: ["url", "website"],
      username: ["username", "email"],
      password: ["password"],
      notes: ["notes", "note"],
      unsupported: ["httpRealm", "formActionOrigin", "timeCreated", "timeLastUsed", "timePasswordChanged"],
    },
    "Firefox CSV: metadata httpRealm/formActionOrigin/timestamp không được lưu và được liệt kê trong báo cáo.",
  );

  for (const record of context.records ?? []) {
    for (const key of ["timeCreated", "timeLastUsed", "timePasswordChanged"]) {
      const value = record.get(key);
      if (value && !/^\d{1,16}$/.test(value.trim())) {
        result.warnings.push(`Dòng ${record.row}: ${key} không phải timestamp hợp lệ, đã bỏ qua.`);
      }
    }
  }

  return result;
}
