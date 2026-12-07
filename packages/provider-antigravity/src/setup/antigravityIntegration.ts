import type { IntegrationDriver } from "@mp-lb/simplkode-integration-core";
import * as Effect from "effect/Effect";
import type { AntigravityInstallation } from "../server/AntigravityInstallation.ts";
import { installAntigravity } from "./installAntigravity.ts";

/**
 * Antigravity's integration. simplkode installs the CLI itself, and signs in
 * with the engine's own Google sign-in: it opens Google's page, and the user
 * pastes back the code the page shows. simplkode then uses it only as a
 * coding agent (see the provider's doc).
 */
export const antigravityIntegration: IntegrationDriver<AntigravityInstallation> = {
  id: "antigravity",
  kind: "agent",
  name: "Antigravity",
  description: "Google's coding agent, for Gemini models. Sign in with your Google account.",
  install: {
    platforms: ["macos", "linux", "windows"],
    run: installAntigravity,
  },
  signIn: {
    platforms: ["macos", "linux", "windows"],
    run: (context) => Effect.as(context.provider.signIn, "Signed in to Antigravity."),
  },
  signOut: {
    platforms: ["macos", "linux", "windows"],
    run: (context) => Effect.as(context.provider.signOut, "Signed out of Antigravity."),
  },
};
