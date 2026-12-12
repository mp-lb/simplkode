import { fleetCache } from "../fleet/fleetCache"
import { forgetComputers } from "../fleet/rememberComputers"
import { phoneAccount } from "./phoneAccount"
import { phoneDevice } from "./phoneDevice"
import type { PhoneRemote } from "./PhoneRemote"

/**
 * Signs the phone out of MAP Lab, which leaves the fleet: it forgets its
 * keys and what it saw of the computers, and starts over.
 */
export const signOut = (remote: PhoneRemote) => {
  remote.close()
  phoneAccount.signOut()
  phoneDevice.forget()
  forgetComputers()
  fleetCache.forget()
  location.reload()
}
