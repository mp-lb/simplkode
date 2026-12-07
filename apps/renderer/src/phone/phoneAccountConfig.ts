import { accountConfigs } from "@mp-lb/simplcode-account"

/** The phone page signs in to development MAP Lab accounts in development. */
export const phoneAccountConfig =
  accountConfigs[import.meta.env.DEV ? "development" : "production"]
