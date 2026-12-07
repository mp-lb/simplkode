import type { PhoneRemote } from "./PhoneRemote"
import { storedTokens } from "./storedTokens"

/** Signs the phone out of MAP Lab and starts the page over. */
export const signOut = (remote: PhoneRemote) => {
  remote.close()
  storedTokens.write(null)
  location.reload()
}
