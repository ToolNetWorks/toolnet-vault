"use client";

import { useState } from "react";
import { Copy, Dices, RefreshCw } from "lucide-react";
import { useCloseOnBackground } from "@/components/vault/private-item-ui";
import {
  generatePassword,
  generatePassphrase,
  generatePin,
  generateToken,
  generateUuid,
} from "../generators";

type GeneratorMode = "password" | "passphrase" | "pin" | "token" | "uuid";

export function PasswordGeneratorPanel({ onUse }: { onUse?: (value: string) => void }) {
  const [mode, setMode] = useState<GeneratorMode>("password");
  const [length, setLength] = useState(20);
  const [pinLength, setPinLength] = useState(6);
  const [tokenBytes, setTokenBytes] = useState(32);
  const [words, setWords] = useState(6);
  const [output, setOutput] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [options, setOptions] = useState({ lowercase: true, uppercase: true, numbers: true, symbols: true });
  useCloseOnBackground(() => { setOutput(""); setCopied(false); setError(""); });

  function generate(): void {
    try {
      const value = mode === "password"
        ? generatePassword({ length, ...options })
        : mode === "passphrase"
          ? generatePassphrase({ words, capitalize: true, includeNumber: true })
          : mode === "pin"
            ? generatePin({ length: pinLength })
            : mode === "token"
              ? generateToken({ bytes: tokenBytes, encoding: "base64url" })
              : generateUuid();
      setOutput(value);
      setCopied(false);
      setError("");
    } catch (cause) {
      setOutput("");
      setCopied(false);
      setError(cause instanceof Error ? cause.message : "Không thể sinh giá trị.");
    }
  }

  async function copy(): Promise<void> {
    if (!output || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
    } catch {
      setError("Không thể sao chép giá trị trên thiết bị này.");
    }
  }

  return <section className="generator-panel" aria-label="Trình tạo giá trị bảo mật">
    <div className="generator-heading"><strong><Dices size={16} />Trình tạo bảo mật</strong><button type="button" className="secondary-button" onClick={generate}><RefreshCw size={15} />Sinh</button></div>
    <div className="generator-controls">
      <label>Loại<select value={mode} onChange={(event) => { setMode(event.target.value as GeneratorMode); setOutput(""); }}>
        <option value="password">Mật khẩu</option><option value="passphrase">Passphrase</option><option value="pin">PIN</option><option value="token">Token / API secret</option><option value="uuid">UUID</option>
      </select></label>
      {mode !== "uuid" && <label>{mode === "passphrase" ? "Số từ" : mode === "token" ? "Ngẫu nhiên (byte)" : mode === "pin" ? "Độ dài PIN" : "Độ dài"}<input type="number" min={mode === "passphrase" ? 4 : mode === "token" ? 8 : mode === "pin" ? 4 : 8} max={mode === "passphrase" ? 12 : mode === "pin" ? 32 : 128} value={mode === "passphrase" ? words : mode === "token" ? tokenBytes : mode === "pin" ? pinLength : length} onChange={(event) => { const value = Number(event.target.value); if (mode === "passphrase") setWords(value); else if (mode === "token") setTokenBytes(value); else if (mode === "pin") setPinLength(value); else setLength(value); }} /></label>}
    </div>
    {mode === "password" && <div className="generator-checks">
      {(["lowercase", "uppercase", "numbers", "symbols"] as const).map((key) => <label key={key}><input type="checkbox" checked={options[key]} onChange={(event) => setOptions({ ...options, [key]: event.target.checked })} />{key === "lowercase" ? "a–z" : key === "uppercase" ? "A–Z" : key === "numbers" ? "0–9" : "Ký hiệu"}</label>)}
    </div>}
    {output && <div className="generator-output"><code>{output}</code><button type="button" className="icon-button" aria-label="Sao chép giá trị đã sinh" onClick={() => void copy()}><Copy size={16} /></button>{onUse && <button type="button" className="secondary-button" onClick={() => onUse(output)}>Dùng giá trị</button>}</div>}
    {copied && <p className="form-help">Đã sao chép vào clipboard.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}
