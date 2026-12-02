import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { RemotePairing } from "@mp-lb/simplcode-remote-protocol";

/** Where the bridge keeps its pairing: only this user can read it, as it holds the key. */
export const defaultPairingFile = () =>
  process.env.SIMPLCODE_REMOTE_PAIRING ??
  join(homedir(), ".config", "Simplcode", "remote", "pairing.json");

export const savePairing = async (file: string, pairing: RemotePairing) => {
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  await writeFile(file, `${JSON.stringify(pairing, null, 2)}\n`, {
    mode: 0o600,
  });

  await chmod(file, 0o600);
};

/** The saved pairing, or null if there's none. */
export const loadPairing = async (
  file: string,
): Promise<RemotePairing | null> => {
  try {
    const value = JSON.parse(
      await readFile(file, "utf8"),
    ) as Partial<RemotePairing>;

    return typeof value.relayUrl === "string" && typeof value.key === "string"
      ? { relayUrl: value.relayUrl, key: value.key }
      : null;
  } catch {
    return null;
  }
};

export const removePairing = (file: string) => rm(file, { force: true });
