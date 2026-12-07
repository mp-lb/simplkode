import type * as Effect from "effect/Effect";
import type { EnvironmentId, ProviderInstanceId, ThreadId } from "@mp-lb/simplkode-contracts";

// simplkode: the tool server serves only delegation, so a session config carries no tool
// exposure modes, browser or device tools.
export interface McpProviderSessionConfig {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly providerSessionId: string;
  readonly providerInstanceId: ProviderInstanceId;
  readonly endpoint: string;
  readonly authorizationHeader: string;
  readonly capabilities?: ReadonlySet<string>;
  /** Whether work simplkode runs for this thread will wake it, such as a delegated task's result. */
  readonly hasPendingWake?: Effect.Effect<boolean>;
}
