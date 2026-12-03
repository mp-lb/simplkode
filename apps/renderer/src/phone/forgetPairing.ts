import { pairingStorageKey } from "./pairingStorageKey"

/** Forgets the computer this phone was paired with. */
export const forgetPairing = () => localStorage.removeItem(pairingStorageKey)
