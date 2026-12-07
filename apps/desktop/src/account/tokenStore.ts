import type { AccountTokens } from "@mp-lb/simplkode-account";
import { safeStorage } from "electron";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

/**
 * Keeps the account's tokens in `file`, encrypted with the system's
 * keychain (safeStorage) and readable only by this user.
 */
export const tokenStore = (file: string) => ({
  read: async (): Promise<AccountTokens | null> => {
    try {
      return JSON.parse(
        safeStorage.decryptString(await readFile(file)),
      ) as AccountTokens;
    } catch {
      return null;
    }
  },
  write: async (tokens: AccountTokens | null) => {
    if (!tokens) return rm(file, { force: true });
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    await writeFile(file, safeStorage.encryptString(JSON.stringify(tokens)), {
      mode: 0o600,
    });
  },
});
