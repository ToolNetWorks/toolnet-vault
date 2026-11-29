export interface VaultEnvelope {
  version: 1;
  algorithm: "AES-256-GCM";

  kdf: {
    algorithm: "argon2id";
    salt: string;
    memory: 65536;
    iterations: 3;
    parallelism: 1;
  };

  iv: string;
  ciphertext: string;
}

export interface UnlockedVault {
  key: CryptoKey;
  salt: string;
  data: unknown;
}
