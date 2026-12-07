import type { StoredPairing } from "@mp-lb/simplkode-remote-protocol"

const key = "simplkode-remote-pairing"

/** This phone's pairing with the computer, kept so the PIN is needed once. */
export const storedPairing = {
  read: (): StoredPairing | null => {
    try {
      const value = JSON.parse(
        localStorage.getItem(key) ?? "null"
      ) as StoredPairing | null

      return value &&
        typeof value.device === "string" &&
        typeof value.secret === "string"
        ? value
        : null
    } catch {
      return null
    }
  },
  write: (pairing: StoredPairing | null) => {
    if (pairing) localStorage.setItem(key, JSON.stringify(pairing))
    else localStorage.removeItem(key)
  },
}
