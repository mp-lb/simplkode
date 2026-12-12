import type { AccountTokens } from "@mp-lb/maplab-accounts";
import type { ServerSecretStore } from "../auth/ServerSecretStore.ts";
import { secretJson } from "./secretJson.ts";

const isTokens = (value: unknown): value is AccountTokens => {
  const tokens = value as Partial<AccountTokens> | null;
  return (
    typeof tokens?.accessToken === "string" &&
    typeof tokens.refreshToken === "string" &&
    typeof tokens.expiresAt === "number" &&
    typeof tokens.user?.id === "string"
  );
};

/** The MAP Lab account's tokens (`fleet-account` in the secrets folder). */
export const accountTokens = (secrets: ServerSecretStore["Service"]) =>
  secretJson(secrets, "fleet-account", isTokens);
