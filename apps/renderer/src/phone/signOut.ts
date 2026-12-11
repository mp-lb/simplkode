import type { PhoneRemote } from "./PhoneRemote"
import { storedPairing } from "./storedPairing"
import { phoneAccount } from "./phoneAccount"

/** Signs the phone out of MAP Lab, forgets its pairing, and starts over. */
export const signOut = (remote: PhoneRemote) => {
  remote.close()
  phoneAccount.signOut()
  storedPairing.write(null)
  location.reload()
}
