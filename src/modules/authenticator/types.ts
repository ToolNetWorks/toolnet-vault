export type TotpAlgorithm =
  | "SHA-1"
  | "SHA-256"
  | "SHA-512";

export interface TotpOptions {
  secret: string;
  algorithm: TotpAlgorithm;
  digits: 6 | 8;
  period: number;
}

export interface AuthenticatorAccount
  extends TotpOptions {
  id: string;
  type: "totp";
  issuer: string;
  account: string;
  category: string;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TotpResult {
  code: string;
  remaining: number;
  period: number;
}
