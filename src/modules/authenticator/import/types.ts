import type {
  TotpOptions,
} from "../types";

export interface ImportAccount extends TotpOptions {
  issuer: string;
  account: string;
}

export interface ImportResult {
  accounts: ImportAccount[];
  skipped: number;

  batch?: {
    size: number;
    index: number;
  };
}
