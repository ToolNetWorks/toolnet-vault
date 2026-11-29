import { csvRecords, parseCsv } from "../parsers/csv-parser";
import type { ImportFormat } from "../parsers/detect-format";
import { parseSafeJson } from "../parsers/json-parser";
import { parseSafeXml } from "../parsers/xml-parser";
import { assertImportSize } from "../utils/import-limits";

import { applePasswords } from "./apple-passwords";
import { authenticator } from "./authenticator";
import { bitwarden } from "./bitwarden";
import { chrome } from "./chrome";
import { customCsv, customJson } from "./custom";
import { edge } from "./edge";
import { firefox } from "./firefox";
import { googlePasswordManager } from "./google-password-manager";
import { keepass } from "./keepass";
import { lastpass } from "./lastpass";
import { onePassword } from "./onepassword";
import { parseToolNetBackup, parseToolNetExportJson } from "./toolnet-vault";
import type { AdapterContext, AdapterOptions, AdapterResult } from "./types";

export type { AdapterOptions, AdapterResult, AdapterContext } from "./types";
export type { CustomColumnMapping } from "./types";

export interface RunAdapterInput {
  format: ImportFormat;
  sourceType: string;
  filename: string;
  text: string;
  options?: AdapterOptions;
}

export async function runAdapter(input: RunAdapterInput): Promise<AdapterResult> {
  assertImportSize(input.text);
  const options = input.options ?? {};
  const context: AdapterContext = {
    sourceType: input.sourceType,
    filename: input.filename,
    text: input.text,
    format: input.format,
    options,
  };

  if (input.format === "toolnet-backup") {
    if (!options.backupPassword) {
      throw new Error("Cần Master Password của backup để giải mã trước khi nhập.");
    }
    return parseToolNetBackup(input.text, options.backupPassword);
  }

  if (input.format === "otpauth-uri" || input.format === "google-migration-uri") {
    return authenticator(context);
  }

  if (input.format === "keepass-xml") {
    context.xml = parseSafeXml(input.text);
    return keepass(context);
  }

  if (input.format.endsWith("-csv")) {
    const csv = parseCsv(input.text);
    context.csv = csv;
    context.records = csvRecords(csv);
    switch (input.format) {
      case "apple-csv":
        return applePasswords(context);
      case "google-csv":
        return googlePasswordManager(context);
      case "chrome-csv":
        return chrome(context);
      case "edge-csv":
        return edge(context);
      case "firefox-csv":
        return firefox(context);
      case "bitwarden-csv":
        return bitwarden(context);
      case "onepassword-csv":
        return onePassword(context);
      case "lastpass-csv":
        return lastpass(context);
      case "keepass-csv":
        return keepass(context);
      case "generic-csv":
        return customCsv(context);
      default:
        throw new Error("Định dạng CSV chưa được hỗ trợ.");
    }
  }

  const json = parseSafeJson(input.text);
  context.json = json.value;
  if (input.format === "toolnet-json") {
    return parseToolNetExportJson(json.value);
  }
  if (input.format === "bitwarden-json") {
    return bitwarden(context);
  }
  if (input.format === "generic-json") {
    return customJson(context);
  }
  throw new Error("Định dạng file chưa được hỗ trợ.");
}
