import type { IntegrationId } from "@mp-lb/simplcode-app";
import type { IntegrationStep } from "./IntegrationStep.ts";

/**
 * One integration: something outside Simplcode it helps you install and
 * connect, such as an agent provider's CLI. A driver is self-contained: it
 * knows, for each platform, how to install it and how to sign in and out.
 * How it stands and testing it come from the engine, so drivers leave them
 * out. Each lives in its own package (a provider's in that provider's
 * `setup` entry) and never imports the server, which registers every driver
 * (see `apps/server/src/app/integrations/integrationDrivers.ts`).
 *
 * `R` is what its steps need from the server beyond running commands.
 */
export interface IntegrationDriver<R = never> {
  readonly id: IntegrationId;
  /** A coding agent, or a quick chat provider (a model API used with the user's own key). */
  readonly kind: "agent" | "quick_chat";
  readonly name: string;
  /** A sentence on what it is, for the user. */
  readonly description: string;
  readonly install?: IntegrationStep<R>;
  readonly signIn?: IntegrationStep<R>;
  readonly signOut?: IntegrationStep<R>;
}
