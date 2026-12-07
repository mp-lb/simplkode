import { accountConfigs } from "@mp-lb/simplkode-account"

/** The phone page signs in to development MAP Lab accounts in development. */
export const phoneAccountConfig =
  accountConfigs[import.meta.env.DEV ? "development" : "production"]
