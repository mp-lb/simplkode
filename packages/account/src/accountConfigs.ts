import { type AccountConfig, mapLabIssuers } from "@mp-lb/maplab-accounts";

/**
 * simplkode's public OAuth clients on MAP Lab accounts, one per issuer.
 * Dev builds and local relays use the development one.
 */
export const accountConfigs = {
  production: {
    issuer: mapLabIssuers.production,
    clientId: "yntdHX49mVNRoiKY",
  },
  development: {
    issuer: mapLabIssuers.development,
    clientId: "zygSF6J6AX385ZVu",
  },
} as const satisfies Record<string, AccountConfig>;
