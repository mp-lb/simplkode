import type { AccountConfig } from "./AccountConfig.ts";

/**
 * MAP Lab accounts: Clerk's MAP Lab application, which Forum signs in with
 * too. simplkode is a public OAuth client on each instance (sign-in with
 * PKCE, no secret). Dev builds and local relays use the development one.
 */
export const accountConfigs = {
  production: {
    issuer: "https://clerk.forumlabs.net",
    clientId: "yntdHX49mVNRoiKY",
  },
  development: {
    issuer: "https://closing-peacock-72.clerk.accounts.dev",
    clientId: "zygSF6J6AX385ZVu",
  },
} as const satisfies Record<string, AccountConfig>;
