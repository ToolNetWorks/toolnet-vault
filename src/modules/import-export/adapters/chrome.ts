import { readBrowserCsv } from "./browser-shared";
import type { AdapterContext, AdapterResult } from "./types";

export function chrome(context: AdapterContext): AdapterResult {
  return readBrowserCsv(
    context,
    {
      title: ["name", "title"],
      url: ["url", "website"],
      username: ["username", "email"],
      password: ["password"],
      notes: ["note", "notes"],
    },
    "Chrome CSV được đối chiếu theo cột name/url/username/password; URL không hợp lệ vẫn giữ nguyên mật khẩu.",
  );
}
