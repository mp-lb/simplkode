import type { Platform } from "@mp-lb/simplcode-system";
import type * as Effect from "effect/Effect";
import type { IntegrationContext } from "./IntegrationContext.ts";
import type { IntegrationFailed } from "./IntegrationFailed.ts";
import type { ProviderState } from "./ProviderState.ts";

/**
 * One thing an integration can do, such as install itself, on the platforms
 * it knows how to. On others it isn't offered.
 */
export interface IntegrationStep<R = never> {
  readonly platforms: ReadonlyArray<Platform>;
  /** Its button's text, when the action's usual one (such as "Sign in") doesn't fit. */
  readonly label?: string;
  /**
   * When to offer it, when the usual rule doesn't fit: install when it isn't
   * installed, sign in when it's installed but not signed in, and sign out
   * when it's signed in.
   */
  readonly offeredWhen?: (state: ProviderState) => boolean;
  /** Does it, and says how it went for the user. */
  readonly run: (
    context: IntegrationContext,
  ) => Effect.Effect<string, IntegrationFailed, R>;
}
