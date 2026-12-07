/**
 * What a phone and the computer send each other through the relay. The
 * relay reads only `t` (and the bridge's `phone`); binary fields are
 * base64. Pairing (once per phone, with the PIN, through CPace):
 * `pair` → `paired` → `pairProof`. Each connection: `start` → `accept` →
 * `confirm`, then only `sealed` messages, which carry envelopes encrypted.
 */
export type SecureMessage =
  /** Phone: pair this new phone, with its CPace share for the PIN. */
  | {
      readonly t: "pair";
      readonly device: string;
      readonly name: string;
      readonly sid: string;
      readonly share: string;
    }
  /** Computer: its CPace share, and proof it used the same PIN. */
  | { readonly t: "paired"; readonly share: string; readonly proof: string }
  /** Phone: proof it used the same PIN, which completes pairing. */
  | { readonly t: "pairProof"; readonly proof: string }
  /** Phone: start a connection as `device`, with a fresh key. */
  | {
      readonly t: "start";
      readonly device: string;
      readonly key: string;
      readonly nonce: string;
    }
  /** Computer: its fresh key, and proof it knows the pairing secret. */
  | {
      readonly t: "accept";
      readonly key: string;
      readonly nonce: string;
      readonly proof: string;
    }
  /** Phone: proof it knows the pairing secret; then it may send sealed. */
  | { readonly t: "confirm"; readonly proof: string }
  /** Computer: no, and why. */
  | { readonly t: "refuse"; readonly reason: RefuseReason }
  /** Either: an envelope, encrypted. */
  | { readonly t: "sealed"; readonly box: string };

/**
 * Why the computer refused: it doesn't know this phone, the PIN was wrong,
 * or there were too many wrong PINs (until a new PIN is made).
 */
export type RefuseReason = "unknownPhone" | "wrongPin" | "locked";

/** A message between the relay and the bridge: which phone it's to or from. */
export type PhoneMessage = SecureMessage & { readonly phone: number };

const fields: Record<SecureMessage["t"], ReadonlyArray<string>> = {
  pair: ["device", "name", "sid", "share"],
  paired: ["share", "proof"],
  pairProof: ["proof"],
  start: ["device", "key", "nonce"],
  accept: ["key", "nonce", "proof"],
  confirm: ["proof"],
  refuse: ["reason"],
  sealed: ["box"],
};

const reasons: ReadonlyArray<string> = ["unknownPhone", "wrongPin", "locked"];

/**
 * The secure message in a value, or null if it isn't one; with its
 * `phone` if it names one (only messages between relay and bridge do).
 */
export const parseSecureMessage = (
  value: unknown,
): SecureMessage | PhoneMessage | null => {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;

  const names =
    typeof record.t === "string"
      ? fields[record.t as SecureMessage["t"]]
      : undefined;

  if (!names) return null;
  const message: Record<string, unknown> = { t: record.t };

  for (const name of names) {
    if (typeof record[name] !== "string") return null;
    message[name] = record[name];
  }

  if (message.t === "refuse" && !reasons.includes(message.reason as string))
    return null;

  if (Number.isSafeInteger(record.phone) && (record.phone as number) >= 0)
    message.phone = record.phone;

  return message as SecureMessage | PhoneMessage;
};
