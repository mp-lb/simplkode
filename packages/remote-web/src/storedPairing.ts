import {
  readPairingLink,
  type RemotePairing,
} from "@mp-lb/simplcode-remote-protocol";

// The phone keeps its pairing so it reconnects without the link again.
const STORAGE_KEY = "simplcode-remote-pairing";

const saved = (): RemotePairing | null => {
  try {
    const value = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "null",
    ) as RemotePairing | null;

    return value &&
      typeof value.relayUrl === "string" &&
      typeof value.key === "string"
      ? value
      : null;
  } catch {
    return null;
  }
};

/**
 * The pairing to use: from a pairing link just opened (kept, then dropped
 * from the address bar and history, as it holds the key), or the one kept
 * from before. A link opened while the page is open starts it over.
 */
export const storedPairing = (): RemotePairing | null => {
  const fromLink = readPairingLink(location.hash);

  if (fromLink) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fromLink));
    history.replaceState(null, "", location.pathname + location.search);
  }

  window.addEventListener("hashchange", () => {
    if (readPairingLink(location.hash)) location.reload();
  });

  return fromLink ?? saved();
};

export const forgetPairing = () => localStorage.removeItem(STORAGE_KEY);
