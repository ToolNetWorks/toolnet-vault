// Synthetic, isolated Unlock fixture. Never imported by an application route.
import { createRoot } from "react-dom/client";
import { UnlockScreen } from "../src/components/vault/unlock-screen";
import "../src/app/globals.css";

const query = new URLSearchParams(location.search);
const setup = query.get("setup") === "true";
const quick = query.get("quick") === "true";
const busy = query.get("busy") === "true";
const error = query.get("expired") === "true"
  ? "Phiên đã hết hạn. Hãy mở khóa Vault để tiếp tục."
  : query.get("cancel") === "true"
    ? "Xác thực đã bị hủy. Hãy dùng Master Password hoặc thử lại khi sẵn sàng."
    : query.get("error") === "true"
      ? "Mở khóa nhanh không thành công. Hãy dùng Master Password."
      : "";

createRoot(document.getElementById("root")!).render(
  <main className="content">
    <UnlockScreen
      setup={setup}
      busy={busy}
      error={error}
      quickUnlockReady={quick}
      onUnlock={async () => undefined}
      onQuickUnlock={async () => undefined}
    />
  </main>,
);
