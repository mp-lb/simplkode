import { app, safeStorage } from "electron";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * Moves a MAP Lab sign-in from before the server owned the account
 * (`account/account.json`, encrypted with the keychain) into the server's
 * secrets folder, so updating doesn't sign anyone out, and drops remote
 * control's old pairing (phones join with the account now). Once done,
 * there's nothing left to move.
 */
export const moveAccountToServer = async (serverHome: string) => {
  const userData = app.getPath("userData");
  const old = join(userData, "account", "account.json");
  const secrets = join(serverHome, "userdata", "secrets");
  const moved = join(secrets, "fleet-account.bin");

  if (existsSync(old) && !existsSync(moved)) {
    try {
      const tokens = safeStorage.decryptString(await readFile(old));
      await mkdir(secrets, { recursive: true, mode: 0o700 });
      await writeFile(moved, tokens, { mode: 0o600 });
    } catch {
      // Unreadable: the person signs in again.
    }
  }

  await rm(join(userData, "account"), { recursive: true, force: true });
  await rm(join(userData, "remote"), { recursive: true, force: true });
};
