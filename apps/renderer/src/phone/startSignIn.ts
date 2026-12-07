import { authorizeUrl, newPkce, newState } from "@mp-lb/simplcode-account"
import { pendingSignInKey } from "./pendingSignInKey"
import { phoneAccountConfig } from "./phoneAccountConfig"
import { phoneRedirectUri } from "./phoneRedirectUri"

/** Goes to MAP Lab's sign-in page, which comes back here with a code. */
export const startSignIn = () => {
  const { verifier, challenge } = newPkce()
  const state = newState()
  sessionStorage.setItem(pendingSignInKey, JSON.stringify({ verifier, state }))
  location.assign(
    authorizeUrl(phoneAccountConfig, {
      redirectUri: phoneRedirectUri(),
      challenge,
      state,
    })
  )
}
