import { type AccountTokens, exchangeCode } from "@mp-lb/simplcode-account"
import { pendingSignInKey } from "./pendingSignInKey"
import { phoneAccountConfig } from "./phoneAccountConfig"
import { phoneRedirectUri } from "./phoneRedirectUri"
import { storedTokens } from "./storedTokens"

/**
 * If the sign-in page just came back here, swaps its code for tokens and
 * keeps them, and drops the code from the address bar and history. Returns
 * the tokens, or null if this isn't a sign-in coming back (or it failed).
 */
export const finishSignIn = async (): Promise<AccountTokens | null> => {
  const params = new URLSearchParams(location.search)
  const code = params.get("code")
  if (!code) return null
  history.replaceState(null, "", location.pathname)

  const pending = JSON.parse(
    sessionStorage.getItem(pendingSignInKey) ?? "null"
  ) as { verifier: string; state: string } | null

  sessionStorage.removeItem(pendingSignInKey)
  if (!pending || params.get("state") !== pending.state) return null

  try {
    const tokens = await exchangeCode(phoneAccountConfig, {
      code,
      verifier: pending.verifier,
      redirectUri: phoneRedirectUri(),
    })

    storedTokens.write(tokens)
    return tokens
  } catch {
    return null
  }
}
