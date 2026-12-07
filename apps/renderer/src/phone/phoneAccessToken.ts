import { AccountRejectedError, freshTokens } from "@mp-lb/simplcode-account"
import { phoneAccountConfig } from "./phoneAccountConfig"
import { storedTokens } from "./storedTokens"

let refreshing: Promise<string> | null = null

/**
 * A current access token for the relay, refreshed (and kept) as needed,
 * one refresh at a time. If MAP Lab refuses the refresh, the phone signs
 * out and starts over.
 */
export const phoneAccessToken = (): Promise<string> =>
  (refreshing ??= (async () => {
    const tokens = storedTokens.read()
    if (!tokens) throw new Error("Not signed in")

    try {
      const next = await freshTokens(phoneAccountConfig, tokens)
      if (next !== tokens) storedTokens.write(next)
      return next.accessToken
    } catch (failure) {
      if (failure instanceof AccountRejectedError) {
        storedTokens.write(null)
        location.reload()
      }

      throw failure
    }
  })().finally(() => {
    refreshing = null
  }))
