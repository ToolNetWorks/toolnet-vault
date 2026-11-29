import { readBrowserCsv } from "./browser-shared";
import type { AdapterContext, AdapterResult } from "./types";

export function googlePasswordManager(context: AdapterContext): AdapterResult {
  return readBrowserCsv(
    context,
    {
      title: ["name", "title"],
      url: ["url", "website"],
      username: ["username", "email"],
      password: ["password"],
      notes: ["note", "notes"],
    },
    "Chỉ đọc file CSV do người dùng cung cấp; không truy cập profile Chrome hay credential store.",
  );
}
