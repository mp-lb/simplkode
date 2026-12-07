import { type AccountConfig, accountConfigs } from "@mp-lb/simplkode-account";
import type { BuildInfo } from "@mp-lb/simplkode-core";

/** Releases sign in to production MAP Lab accounts; dev builds to development ones. */
export const accountConfig = (build: BuildInfo): AccountConfig =>
  accountConfigs[build.kind === "dev" ? "development" : "production"];
