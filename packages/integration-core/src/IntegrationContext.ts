import type * as Effect from "effect/Effect";
import type { IntegrationFailed } from "./IntegrationFailed.ts";
import type { IntegrationNote } from "./IntegrationNote.ts";
import type { ProviderState } from "./ProviderState.ts";

/** What the server gives a running action. */
export interface IntegrationContext {
  /** Tells the user what's happening. */
  readonly report: (note: IntegrationNote) => Effect.Effect<void>;
  /** Asks the user to type something in, such as a code, and waits for it. */
  readonly ask: (prompt: {
    readonly label: string;
    readonly secret: boolean;
  }) => Effect.Effect<string>;
  /** The engine's side of the integration's agent provider. */
  readonly provider: {
    /** Checks the provider again and gives how it stands. */
    readonly check: Effect.Effect<ProviderState>;
    /**
     * Checks the provider every few seconds until `until` holds, such as
     * while the user signs in in a terminal. Fails after ten minutes, saying
     * it was waiting for `what`.
     */
    readonly waitFor: (
      until: (state: ProviderState) => boolean,
      what: string,
    ) => Effect.Effect<ProviderState, IntegrationFailed>;
    /** Runs the engine's own sign-in, for a provider that has one (Antigravity). */
    readonly signIn: Effect.Effect<void, IntegrationFailed>;
    /** Runs the engine's own sign-out, for a provider that has one. */
    readonly signOut: Effect.Effect<void, IntegrationFailed>;
  };
}
