import type { PairedPhone } from "@mp-lb/simplkode-core";
import {
  MAX_PIN_TRIES,
  type PairingStore,
} from "@mp-lb/simplkode-remote-protocol";
import { safeStorage } from "electron";
import { randomInt } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

type Saved = {
  readonly pin: string;
  readonly tries: number;
  readonly phones: ReadonlyArray<PairedPhone & { readonly secret: string }>;
};

const newPin = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

const read = async (file: string): Promise<Saved | null> => {
  try {
    return JSON.parse(safeStorage.decryptString(await readFile(file))) as Saved;
  } catch {
    return null;
  }
};

/**
 * Pairing on this computer: the PIN, wrong tries, and each paired phone's
 * secret, kept in `file` encrypted with the system's keychain (safeStorage)
 * and readable only by this user. Changes are saved in the background, in
 * order; `onChange` hears about each.
 */
export const openPairingFile = async (file: string, onChange: () => void) => {
  const existing = await read(file);
  let saved: Saved = existing ?? { pin: newPin(), tries: 0, phones: [] };
  let writing = Promise.resolve();

  const save = (next: Saved) => {
    saved = next;
    const contents = safeStorage.encryptString(JSON.stringify(next));

    writing = writing
      .then(async () => {
        await mkdir(dirname(file), { recursive: true, mode: 0o700 });
        await writeFile(file, contents, { mode: 0o600 });
      })
      .catch((error: unknown) =>
        console.error("Couldn't save remote control pairing", error),
      );
  };

  const update = (next: Saved) => {
    save(next);
    onChange();
  };

  const store: PairingStore = {
    pin: () => saved.pin,
    tries: () => saved.tries,
    setTries: (tries) => update({ ...saved, tries }),
    secretOf: (device) => {
      const secret = saved.phones.find((phone) => phone.id === device)?.secret;
      return secret ? Buffer.from(secret, "base64") : null;
    },
    addPhone: ({ device, name, secret }) =>
      update({
        ...saved,
        phones: [
          ...saved.phones.filter((phone) => phone.id !== device),
          {
            id: device,
            name,
            pairedAt: new Date().toISOString(),
            secret: Buffer.from(secret).toString("base64"),
          },
        ],
      }),
  };

  if (!existing) save(saved);

  return {
    store,
    pin: () => saved.pin,
    locked: () => saved.tries >= MAX_PIN_TRIES,
    phones: (): ReadonlyArray<PairedPhone> =>
      saved.phones.map(({ id, name, pairedAt }) => ({ id, name, pairedAt })),
    /** A new PIN, with no wrong tries against it. */
    newPin: () => update({ ...saved, pin: newPin(), tries: 0 }),
    removePhone: (id: string) =>
      update({
        ...saved,
        phones: saved.phones.filter((phone) => phone.id !== id),
      }),
  };
};
