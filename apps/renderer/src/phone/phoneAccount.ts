import {
  createBrowserAccount,
  localTokenStore,
} from "@mp-lb/maplab-accounts/browser"
import { accountConfigs } from "@mp-lb/simplkode-account"

/**
 * The phone page's MAP Lab account: development accounts in development.
 * Signing in comes back to the front page, its registered redirect URI.
 */
export const phoneAccount = createBrowserAccount({
  config: accountConfigs[import.meta.env.DEV ? "development" : "production"],
  redirectUri: `${location.origin}/`,
  store: localTokenStore("simplkode-account"),
})
