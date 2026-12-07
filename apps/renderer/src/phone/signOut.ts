import type { PhoneRemote } from "./PhoneRemote"
import { storedPairing } from "./storedPairing"
import { storedTokens } from "./storedTokens"

/** Signs the phone out of MAP Lab, forgets its pairing, and starts over. */
export const signOut = (remote: PhoneRemote) => {
  remote.close()
  storedTokens.write(null)
  storedPairing.write(null)
  location.reload()
}
