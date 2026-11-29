import { readBrowserCsv } from "./browser-shared";
import type { AdapterContext, AdapterResult } from "./types";

export function edge(context: AdapterContext): AdapterResult {
  return readBrowserCsv(
    context,
    {
      title: ["title", "name"],
      url: ["website", "url"],
      username: ["username", "email"],
      password: ["password"],
      notes: ["notes", "note"],
    },
    "Edge CSV được đối chiếu theo cột Website/Username/Password; không truy cập browser profile.",
  );
}
