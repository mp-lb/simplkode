import type { AccountTokens } from "@mp-lb/simplcode-account"

const key = "simplcode-account"

/** The phone's MAP Lab tokens, kept so it stays signed in. */
export const storedTokens = {
  read: (): AccountTokens | null => {
    try {
      const value = JSON.parse(
        localStorage.getItem(key) ?? "null"
      ) as AccountTokens | null

      return value && typeof value.refreshToken === "string" ? value : null
    } catch {
      return null
    }
  },
  write: (tokens: AccountTokens | null) => {
    if (tokens) localStorage.setItem(key, JSON.stringify(tokens))
    else localStorage.removeItem(key)
  },
}
